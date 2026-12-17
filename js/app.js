/* =========================================================================
   App: guía interactiva Pícaro no-muerto PvP · WoW Forever
   ========================================================================= */
(() => {
  // Iconos y mapas de Wowhead copiados en assets/ (funciona sin conexión y dentro del artifact).
  const ICON = (name) => `assets/icons/${name}.jpg`;
  const MAP = (area) => `assets/maps/${area}.jpg`;
  const TYPE_LABEL = { spell: "Habilidad", talent: "Talento", item: "Objeto", npc: "PNJ", quest: "Misión", zone: "Lugar" };

  const store = {
    get(k, d) { try { const v = localStorage.getItem("wfr:" + k); return v === null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem("wfr:" + k, JSON.stringify(v)); if (["done", "level", "own", "gold", "goals", "eq"].includes(k)) markSaved(); } catch { markSaved(true); } },
  };
  // Pide al navegador que no borre estos datos por falta de espacio.
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch {}
  function markSaved(fail) {
    const el = document.getElementById("save-state"); if (!el) return;
    const t = new Date(); store.setRaw("savedAt", t.toISOString());
    el.textContent = fail ? "⚠️ No se pudo guardar (¿modo privado?)" : `💾 Guardado · ${t.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;
    el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
  }
  store.setRaw = (k, v) => { try { localStorage.setItem("wfr:" + k, JSON.stringify(v)); } catch {} };

  const state = {
    done: store.get("done", {}),
    level: store.get("level", 1),
    current: store.get("current", "c01"),
    own: store.get("own", {}),
    gold: store.get("gold", null),
    goals: store.get("goals", null),
    view: "guide",
  };
  const DEFAULT_GOALS = [
    { id: "g1", name: "🐴 Montura: equitación + caballo esquelético", lvl: 40, cost: 100, note: "Estimado: 100 g base (unos 90 g con reputación Honorable en Entrañas). Confírmalo con Velma Warnam en Rémol." },
    { id: "g2", name: "🔀 Doble especialización", lvl: 40, cost: null, note: "La guía aconseja reservar oro para ella. Precio por confirmar en el juego." },
    { id: "g3", name: "📘 Rangos nuevos en el instructor", lvl: null, cost: null, note: "Cada nivel par aparecen rangos nuevos: guarda un colchón." },
  ];
  if (!Array.isArray(state.goals)) state.goals = DEFAULT_GOALS.map((g) => ({ ...g }));

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function whUrl(en) {
    if (!en.id) return `https://www.wowhead.com/classic/es/search?q=${encodeURIComponent(en.en)}`;
    const kind = { spell: "spell", talent: "spell", item: "item", npc: "npc", quest: "quest" }[en.t];
    const base = en.env === "retail" ? "https://www.wowhead.com/es" : en.env === "tbc" ? "https://www.wowhead.com/tbc/es" : "https://www.wowhead.com/classic/es";
    return `${base}/${kind}=${en.id}`;
  }

  /* ---------- Fichas (chips) ---------- */
  function chip(key) {
    const en = E[key];
    if (!en) return `<span class="chip chip-missing">${esc(key)}</span>`;
    const img = en.i ? `<img src="${ICON(en.i, "small")}" alt="" loading="lazy" onerror="this.remove()">` : "";
    const pin = en.t === "npc" ? '<span class="chip-pin" aria-hidden="true">📍</span>' : "";
    const warn = en.u ? '<sup class="chip-u" title="Nombre sin traducción oficial confirmada">*</sup>' : "";
    return `<button type="button" class="chip chip-${en.t}" data-k="${key}" title="${esc(en.en)}"><span class="chip-e">${en.e || ""}</span>${img}<span class="chip-t">${esc(en.es)}</span>${warn}${pin}</button>`;
  }
  const rich = (txt) => String(txt).replace(/\{([a-z0-9_]+)\}/g, (_, k) => chip(k));

  /* ---------- Render de bloques ---------- */
  const R = {};
  R.h = (b) => `<h3 class="bh">${rich(b.text)}</h3>`;
  R.p = (b) => `<p class="bp">${rich(b.text)}</p>`;
  R.tip = (b) => `<aside class="tip"><strong>💡 ${esc(b.title)}</strong><p>${rich(b.text)}</p></aside>`;
  R.callout = (b) => `<blockquote class="callout">📣 ${rich(b.text)}</blockquote>`;
  R.tasks = (b, ch, bi) => `<ul class="tasks">${b.items.map((t, i) => {
    const id = `${ch.id}-${bi}-${i}`; const on = !!state.done[id];
    return `<li class="${on ? "is-done" : ""}"><label><input type="checkbox" data-task="${id}" ${on ? "checked" : ""}><span class="tick" aria-hidden="true"></span><span class="tt">${rich(t)}</span></label></li>`;
  }).join("")}</ul>`;
  R.table = (b) => `<div class="tbl-wrap"><table class="tbl"><thead><tr>${b.head.map((h) => `<th>${esc(h)}</th>`).join("")}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${rich(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  R.macro = (b) => `<div class="macro"><div class="macro-head"><span>🧾 Macro</span><button type="button" class="copy" data-copy="${esc(b.code)}">Copiar</button></div><pre>${esc(b.code)}</pre><p>${rich(b.text)}</p></div>`;

  R.abilities = (b) => `<div class="lvl-grid">${b.rows.map(([lv, keys, note]) => {
    const [a, z] = lv.split("–").map(Number); const hit = state.level >= a && state.level <= (z || a);
    return `<div class="lvl-row ${hit ? "is-now" : ""} ${state.level > (z || a) ? "is-past" : ""}"><div class="lvl-badge">Nv ${lv}</div><div class="lvl-body"><div class="chips">${keys.map(chip).join("")}</div><p>${rich(note)}</p></div></div>`;
  }).join("")}</div>`;

  R.route = (b) => `<ol class="route">${b.rows.map(([lv, zone, txt]) => {
    const [a, z] = lv.split("–").map(Number); const hit = state.level >= a && state.level < z + 1;
    return `<li class="${hit ? "is-now" : ""}"><div class="route-lv">${lv}</div><div><div class="route-z">${rich(zone)}</div><p>${rich(txt)}</p></div></li>`;
  }).join("")}</ol>`;

  R.steps = (b) => `<ol class="steps">${b.items.map(([k, t]) => `<li><span class="step-k">${esc(k)}</span><span>${rich(t)}</span></li>`).join("")}</ol>`;
  R.checkpoints = (b) => `<div class="cps">${b.items.map(([k, t]) => `<div class="cp"><div class="cp-k">${esc(k)}</div><div class="cp-t">${rich(t)}</div></div>`).join("")}</div>`;

  const ownBtn = (k) => `<button type="button" class="own-t ${state.own[k] ? "on" : ""}" data-own="${k}" aria-pressed="${!!state.own[k]}" title="${state.own[k] ? "Ya lo tienes (pulsa para desmarcar)" : "Marcar como conseguido"}">${state.own[k] ? "✓ Lo tengo" : "＋ Lo tengo"}</button>`;
  const ownChip = (k) => `<span class="own-wrap ${state.own[k] ? "is-own" : ""}">${chip(k)}${ownBtn(k)}</span>`;
  R.gear = (b) => `<div class="gear">${b.rows.map(([k, keys, t]) => `<div class="gear-row"><div class="gear-k">${esc(k)}</div><div class="gear-b">${keys.length ? `<div class="chips">${keys.map(ownChip).join("")}</div>` : ""}<p>${rich(t)}</p></div></div>`).join("")}</div>`;

  R.inventory = (b) => `<div class="inv">${b.keys.map((k) => { const en = E[k];
    return `<button type="button" class="inv-slot" data-k="${k}" title="${esc(en.es)} (${esc(en.en)})">${en.i ? `<img src="${ICON(en.i, "large")}" alt="" loading="lazy">` : ""}<span class="inv-e">${en.e}</span><span class="inv-n">${esc(en.es)}</span></button>`; }).join("")}</div>`;

  R.npcs = (b) => `<div class="npcs"><div class="npcs-title">📍 PNJ de este paso — pulsa para ver el mapa</div><div class="npc-cards">${b.keys.map((k) => {
    const n = E[k]; const z = ZONES[n.loc.z];
    return `<button type="button" class="npc-card" data-k="${k}"><span class="npc-mini" style="background-image:url('${MAP(z[2])}')"><i style="left:${n.loc.x}%;top:${n.loc.y}%"></i></span><span class="npc-info"><b>${n.e} ${esc(n.es)}</b><small>${esc(n.role || "")}</small><small class="npc-coord">${esc(z[0])} · ${n.loc.x}, ${n.loc.y}</small></span></button>`;
  }).join("")}</div></div>`;

  R.bgmap = (b) => { const z = ZONES[b.z];
    return `<figure class="bgmap"><img src="${MAP(z[2])}" alt="Mapa de ${esc(z[0])}" loading="lazy" onerror="this.closest('figure').classList.add('noimg')"><figcaption>🗺️ ${esc(z[0])} <span>(${esc(z[1])})</span></figcaption></figure>`; };

  R.schema = () => `<figure class="schema"><svg viewBox="0 0 600 220" role="img" aria-label="Esquema lógico de Islas Lanza Negra">
    <g class="sc-lines"><line x1="130" y1="50" x2="300" y2="110"/><line x1="130" y1="170" x2="300" y2="110"/><line x1="470" y1="50" x2="300" y2="110"/><line x1="470" y1="170" x2="300" y2="110"/><line x1="130" y1="50" x2="130" y2="170"/><line x1="470" y1="50" x2="470" y2="170"/></g>
    ${[["A", 130, 50], ["B", 130, 170], ["C", 470, 50], ["D", 470, 170]].map(([l, x, y]) => `<g class="sc-node"><rect x="${x - 70}" y="${y - 20}" width="140" height="40" rx="8"/><text x="${x}" y="${y + 5}">🏯 Base ${l}</text></g>`).join("")}
    <g class="sc-node sc-flag"><rect x="230" y="90" width="140" height="40" rx="8"/><text x="300" y="115">🚩 Bandera</text></g>
  </svg><figcaption>Esquema lógico · no a escala · usa los nombres del minimapa de tu cliente</figcaption></figure>`;

  R.keybinds = () => {
    const keys = [["Q", "ss", "Generador"], ["E", "bs", "Generador"], ["R", "kick", ""], ["F", "kidney", ""], ["T", "blind", ""], ["⇧Q", "vanish", ""], ["⇧E", "sprint", ""], ["🖱️4", "wotf", "Racial"], ["🖱️5", "greaterins", "Insignia"]];
    return `<div class="keys">${keys.map(([k, e]) => `<button type="button" class="key" data-k="${e}"><kbd>${k}</kbd><img src="${ICON(E[e].i)}" alt="" loading="lazy"><span>${esc(E[e].es)}</span></button>`).join("")}</div><p class="bp">Patada, Golpe a los riñones, Ceguera, Esfumar, racial e insignia en teclas distintas accesibles sin soltar el movimiento.</p>`;
  };

  R.timeline = (b) => `<figure class="tline"><figcaption>${rich(b.title)}</figcaption><ol>${b.rows.map(([t, keys, en, cp, txt]) => `<li><div class="tl-t">${esc(t)}</div><div class="tl-i">${keys.map((k) => E[k] && E[k].i ? `<img src="${ICON(E[k].i)}" alt="${esc(E[k].es)}" title="${esc(E[k].es)}">` : "").join("")}</div><div class="tl-b"><p>${rich(txt)}</p><div class="tl-m"><span class="tl-en" title="Energía aproximada después de este paso"><i style="width:${Math.min(100, Math.round((en / 110) * 100))}%"></i><b>${en} ⚡</b></span><span class="tl-cp" title="Puntos de combo">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= cp ? "on" : ""}"></i>`).join("")}</span></div></div></li>`).join("")}</ol>${b.note ? `<p class="tl-note">${rich(b.note)}</p>` : ""}</figure>`;
  /* ---------- Ranura y fuente de cada objeto ---------- */
  const SLOT_RX = [["Mano principal", "Armas"], ["Mano secundaria", "Armas"], ["Una mano", "Armas"], ["Dos manos", "Armas"], ["A distancia", "A distancia"], ["Arrojadiza", "A distancia"],
    ["Cabeza", "Cabeza"], ["Cuello", "Cuello"], ["Hombro", "Hombros"], ["Espalda", "Espalda"], ["Pecho", "Pecho"], ["Muñeca", "Muñecas"], ["Manos", "Manos"], ["Cintura", "Cintura"], ["Piernas", "Piernas"], ["Pies", "Pies"], ["Dedo", "Anillos"], ["Alhaja", "Abalorios"]];
  const SLOT_ORDER = ["Armas", "A distancia", "Cabeza", "Cuello", "Hombros", "Espalda", "Pecho", "Muñecas", "Manos", "Cintura", "Piernas", "Pies", "Anillos", "Abalorios", "Otros"];
  const SLOT_E = { Armas: "⚔️", "A distancia": "🏹", Cabeza: "⛑️", Cuello: "📿", Hombros: "💪", Espalda: "🧣", Pecho: "🧥", "Muñecas": "🦾", Manos: "🧤", Cintura: "🥋", Piernas: "👖", Pies: "🥾", Anillos: "💍", Abalorios: "🔮", Otros: "📦" };
  const slotCache = {};
  function slotOf(k) {
    if (k in slotCache) return slotCache[k];
    const tt = typeof TT !== "undefined" && TT[k] ? " " + TT[k].h.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") + " " : "";
    const hit = SLOT_RX.find(([w]) => tt.includes(" " + w + " "));
    return (slotCache[k] = hit ? hit[1] : (k.startsWith("set_") ? "Otros" : "Otros"));
  }
  const SRC = { q: ["📜", "Misión"], d: ["🏰", "Mazmorra"], c: ["🧵", "Fabricado por ti"], p: ["🚩", "Honor / reputación"], b: ["🐉", "Banda"], v: ["🪙", "Vendedor"], con: ["🧪", "Consumible"], g: ["📖", "Guía"], w: ["🌍", "Botín en el mundo"] };
  const srcTag = (s) => `<span class="src src-${s}">${SRC[s][0]} ${SRC[s][1]}</span>`;
  R.items = (b) => `<div class="items">${b.rows.map(([k, lv, src, where]) => { const en = E[k]; if (!en) return chip(k); const sl = src === "con" ? "Consumible" : slotOf(k);
    return `<div class="it ${state.own[k] ? "is-own" : ""}"><button type="button" class="it-main" data-k="${k}">${en.i ? `<img src="${ICON(en.i)}" alt="" loading="lazy">` : `<span class="gcard-e">${en.e}</span>`}<span><b>${esc(en.es)}${en.u ? '<sup class="chip-u">*</sup>' : ""}</b><small>${esc(en.en)}</small></span></button>
      <div class="it-meta"><span class="it-slot">${SLOT_E[sl] || "🧪"} ${esc(sl)}</span><span class="it-lv">Nv ${esc(lv)}</span>${srcTag(src)}</div><div class="it-where">${rich(where)}</div>${(() => { const lk = locKeyOf(where); return lk ? `<button type="button" class="it-map" data-k="${k}" title="Ver en el mapa">📍 Mapa</button>` : ""; })()}${src === "con" ? "" : ownBtn(k)}</div>`; }).join("")}</div>`;
  const CMP_W = { pve: { agi: 1.7, str: 1, ap: 1, sta: 0.1, crit: 20, hit: 16, dps: 14 }, pvp: { agi: 1.9, str: 1, ap: 1, sta: 1.5, crit: 18, hit: 10, dps: 14 } };
  const CMP_F = [["agi", "Agilidad"], ["str", "Fuerza"], ["ap", "Poder de ataque"], ["sta", "Aguante"], ["crit", "% crítico"], ["hit", "% golpe"], ["min", "Daño mín. (arma)"], ["max", "Daño máx. (arma)"], ["spd", "Velocidad (arma)"]];
  R.compare = () => `<div class="cmp" id="cmp"><div class="cmp-top"><span>Perfil:</span><div class="seg" role="group" aria-label="Perfil">${[["pve", "PvE (mazmorras)"], ["pvp", "PvP"]].map(([v, l], i) => `<button type="button" data-cmp-prof="${v}" class="${i === 0 ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="cmp-grid"><div></div><b>Pieza A</b><b>Pieza B</b>${CMP_F.map(([f, l]) => `<label for="cmp-a-${f}">${l}</label><input id="cmp-a-${f}" data-cmp="a" data-f="${f}" type="number" step="any" min="0" inputmode="decimal" placeholder="0"><input data-cmp="b" data-f="${f}" type="number" step="any" min="0" inputmode="decimal" placeholder="0" aria-label="${l} (pieza B)">`).join("")}</div>
    <div class="cmp-res" id="cmp-res" aria-live="polite">Escribe las estadísticas de las dos piezas.</div></div>`;
  function runCompare() {
    const box = $("#cmp"); if (!box) return;
    const prof = ($("[data-cmp-prof].on", box) || {}).dataset?.cmpProf || "pve"; const W = CMP_W[prof];
    const val = (side, f) => +($(`[data-cmp="${side}"][data-f="${f}"]`, box).value || 0);
    const calc = (side) => { const dps = val(side, "spd") > 0 ? (val(side, "min") + val(side, "max")) / 2 / val(side, "spd") : 0;
      const sc = val(side, "agi") * W.agi + val(side, "str") * W.str + val(side, "ap") * W.ap + val(side, "sta") * W.sta + val(side, "crit") * W.crit + val(side, "hit") * W.hit + dps * W.dps;
      return { sc, dps }; };
    const a = calc("a"), b = calc("b");
    if (!a.sc && !b.sc) { $("#cmp-res").innerHTML = "Escribe las estadísticas de las dos piezas."; return; }
    const diff = a.sc - b.sc; const best = Math.abs(diff) < 1 ? null : diff > 0 ? "A" : "B";
    const pct = Math.min(a.sc, b.sc) > 0 ? Math.round(100 * Math.abs(diff) / Math.min(a.sc, b.sc)) : null;
    $("#cmp-res").innerHTML = `<div class="cmp-sc"><span>A: <b>${a.sc.toFixed(0)}</b> pts${a.dps ? ` · ${a.dps.toFixed(1)} DPS` : ""}</span><span>B: <b>${b.sc.toFixed(0)}</b> pts${b.dps ? ` · ${b.dps.toFixed(1)} DPS` : ""}</span></div>
      <p class="cmp-v">${best ? `🏆 <b>Mejor: pieza ${best}</b> (${Math.abs(diff).toFixed(0)} pts${pct !== null ? `, un ${pct}% más` : ""}) para ${prof === "pvp" ? "PvP" : "PvE"}.` : "⚖️ Prácticamente iguales: elige por bonificaciones o efectos."}</p>`;
  }
  const PP_RANKS = { instant: [20, 28, 36, 44, 52, 60], deadly: [30, 38, 46, 54, 60], crippling: [20, 50], mindnumb: [24, 38, 52], wound: [32, 40, 48, 56] };
  const ROMAN = ["I", "II", "III", "IV", "V", "VI"];
  const PP = {
    sit: [
      ["lvl", "🌱 Leveo", "instant", "instant", "Daño inmediato en las dos manos: los enemigos mueren antes de que un DoT acumule."],
      ["pve", "🏰 Mazmorra / banda", "instant", "deadly", "Peleas largas: el {deadly} (+35% en Forever) llega a 5 acumulaciones. En limpieza rápida, {instant} en las dos."],
      ["bg", "🚩 Campo de batalla", "instant", "crippling", "La secundaria rápida mantiene la ralentización casi siempre."],
      ["heal", "💚 Contra sanadores", "wound", "crippling", "{wound} reduce cada cura recibida; la ralentización evita que se aleje."],
      ["fc", "🏃 Perseguir portador", "wound", "crippling", "Lo frenas y le cortas las curas de su grupo."],
      ["mut", "✂️ Build de Mutilar", "instant", "deadly", "{mutilate} hace +50% contra objetivos envenenados: el {deadly} se queda puesto."],
    ],
    cls: [
      ["war", "⚔️ Guerrero", "instant", "crippling", "No puede limpiar venenos; ralentizado no te alcanza."],
      ["rog", "🗡️ Pícaro", "instant", "crippling", "Daño rápido y control de distancia si usa Esprintar."],
      ["mag", "🔥 Mago", "instant", "mindnumb", "Retrasa Polimorfia y Descarga de Escarcha."],
      ["pri", "✝️ Sacerdote", "wound", "mindnumb", "Corta sus curas y retrasa Miedo. No puede limpiar venenos."],
      ["dru", "🐻 Druida", "wound", "instant", "Cambiar de forma quita la ralentización; puede limpiar venenos."],
      ["sha", "⚡ Chamán", "wound", "mindnumb", "Retrasa sus curas. Rompe el Tótem de limpieza de venenos."],
      ["pal", "🛡️ Paladín", "wound", "crippling", "Limpia venenos y tiene Libertad: el {instant} o {wound} ya han hecho su trabajo."],
      ["hun", "🏹 Cazador", "instant", "crippling", "Quédate pegado: lejos es donde gana."],
      ["wlk", "👿 Brujo", "instant", "mindnumb", "Retrasa Miedo y Descarga de las Sombras. Nada de DoT si vas a usar {blind}."],
    ],
  };
  function ppRank(k) { let n = -1; PP_RANKS[k].forEach((lv, i) => { if (state.level >= lv) n = i; }); return n; }
  function ppHand(label, k) { const en = E[k]; const n = ppRank(k);
    return `<div class="pp-hand"><small>${label}</small>${en && en.i ? `<img src="${ICON(en.i)}" alt="">` : ""}<div><b>${esc(en ? en.es : k)}${n >= 0 ? " " + ROMAN[n] : ""}</b><span>${n >= 0 ? `Rango ${ROMAN[n]} a tu nivel (${state.level})` : `Disponible desde el nivel ${PP_RANKS[k][0]}`}</span></div></div>`; }
  function ppResult(kind, id) { const row = PP[kind].find((r) => r[0] === id) || PP.sit[0];
    const miss = [row[2], row[3]].filter((k) => k !== "instant" && ppRank(k) < 0);
    return `<div class="pp-hands">${ppHand("Mano principal", row[2])}${ppHand("Mano secundaria", row[3])}</div><p>${rich(row[4])}</p>${miss.length ? `<p class="pp-warn">Aún no tienes ${miss.map((k) => `{${k}}`).join(" ni ")}: usa {instant} mientras tanto.</p>`.replace(/\{([a-z]+)\}/g, (m, k) => chip(k)) : ""}`; }
  R.poisonpick = () => `<div class="pp" id="pp"><div class="pp-row"><span>Situación</span><div class="pp-btns">${PP.sit.map((r, i) => `<button type="button" data-pp="sit:${r[0]}" class="${i === 0 ? "on" : ""}">${r[1]}</button>`).join("")}</div></div>
    <div class="pp-row"><span>Rival en PvP</span><div class="pp-btns">${PP.cls.map((r) => `<button type="button" data-pp="cls:${r[0]}">${r[1]}</button>`).join("")}</div></div>
    <div class="pp-res" id="pp-res" aria-live="polite">${ppResult("sit", "lvl")}</div></div>`;
  R.decision = (b) => `<div class="decision">${b.items.map(([e, title, keys, txt], i) => `<details class="dec" ${i === 0 ? "open" : ""}><summary><span class="dec-e">${e}</span><span class="dec-t">${esc(title)}</span><span class="dec-seq">${keys.map((k) => E[k] && E[k].i ? `<img src="${ICON(E[k].i, "small")}" alt="${esc(E[k].es)}" title="${esc(E[k].es)}">` : "").join('<span class="arr">›</span>')}</span></summary><p>${rich(txt)}</p></details>`).join("")}</div>`;

  R.duel = (b) => `<div class="duel"><div class="duel-tabs" role="tablist">${b.classes.map((c, i) => `<button type="button" role="tab" class="duel-tab ${i === 0 ? "on" : ""}" data-duel="${i}" style="--cc:${c.color}">${c.e} ${esc(c.cls)}</button>`).join("")}</div>${b.classes.map((c, i) => `<div class="duel-card ${i === 0 ? "on" : ""}" data-duel-card="${i}" style="--cc:${c.color}"><div class="duel-specs">${esc(c.specs)}</div><div class="duel-threat"><b>⚠️ Amenazas:</b> ${rich(c.threats)}</div><ul>${c.tips.map((t) => `<li>${rich(t)}</li>`).join("")}</ul><div class="duel-win">🏆 <b>Victoria:</b> ${rich(c.win)}</div></div>`).join("")}</div>`;

  R.slots = (b) => `<div class="slots">${b.rows.map(([e, en, es, prio, stats, cost]) => `<div class="slot prio-${prio.split("/")[0].toLowerCase()}"><div class="slot-e">${e}</div><div class="slot-b"><b>${esc(es)}</b> <small>${esc(en)}</small><p>${rich(stats)}</p><div class="slot-meta"><span class="prio">Prioridad ${esc(prio)}</span><span>🎟️ ${esc(cost)}</span>${ownBtn("set_" + en.toLowerCase().replace(/[^a-z]+/g, "_"))}</div></div></div>`).join("")}</div>`;

  /* Talentos de leveo con deslizador */
  R["talents-leveling"] = () => `<div class="tl" id="tl"><div class="tl-ctl"><label for="tl-range">Simular nivel <b id="tl-lv"></b></label><input type="range" id="tl-range" min="10" max="60" value="${Math.max(10, state.level)}"><div class="tl-sum" id="tl-sum"></div></div><ol class="tl-list" id="tl-list"></ol></div>`;
  function updateTalentSim(lv) {
    const list = $("#tl-list"); if (!list) return;
    $("#tl-lv").textContent = lv;
    let pts = { A: 0, C: 0 };
    list.innerHTML = LEVEL_TALENTS.map(([a, z, k, r, max, tree]) => {
      const n = z - a + 1; const got = Math.max(0, Math.min(n, lv - a + 1));
      pts[tree] += got;
      const cls = got === n ? "done" : got > 0 ? "now" : "todo";
      const startRank = r - n;
      return `<li class="tl-${cls}"><span class="tl-lv">${a === z ? a : a + "–" + z}</span>${chip(k)}<span class="tl-rank">${startRank + got}/${max}</span><span class="tl-tree tree-${tree}">${tree === "A" ? "Asesinato" : "Combate"}</span></li>`;
    }).join("");
    $("#tl-sum").innerHTML = `<span class="tree-A">Asesinato ${pts.A}</span> / <span class="tree-C">Combate ${pts.C}</span> / <span class="tree-S">Sutileza 0</span> · ${pts.A + pts.C} de 51 puntos`;
  }

  R["talents-pvp"] = () => `<div class="pvp-build">${Object.entries(PVP_BUILD).map(([t, tree]) => `<section class="tree tree-${t}"><header><b>${tree.name}</b><span>${tree.pts}</span></header><ul>${tree.list.map(([k, r, max]) => `<li>${chip(k)}<span class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < r ? "on" : ""}"></i>`).join("")}</span><span class="rk">${r}/${max}</span></li>`).join("")}</ul></section>`).join("")}</div><p class="legend">* Talento nuevo de Forever: el nombre en español no está confirmado en el cliente.</p>`;

  /* ---------- Capítulos ---------- */
  function chapterTasks(ch) { const ids = []; ch.blocks.forEach((b, bi) => { if (b.type === "tasks") b.items.forEach((_, i) => ids.push(`${ch.id}-${bi}-${i}`)); }); return ids; }
  function chapterPct(ch) { const ids = chapterTasks(ch); if (!ids.length) return null; return Math.round(100 * ids.filter((i) => state.done[i]).length / ids.length); }

  function renderNav() {
    const parts = { 1: "Parte I · Base común", 2: "Parte II · Especialización PvP" };
    let html = "";
    [1, 2].forEach((p) => {
      html += `<div class="nav-part">${parts[p]}</div>`;
      CHAPTERS.filter((c) => c.part === p).forEach((c) => {
        const pct = chapterPct(c); const now = state.level >= c.lvl[0] && state.level <= c.lvl[1] && c.lvl[1] - c.lvl[0] < 59;
        html += `<a href="#${c.id}" class="nav-item ${c.id === state.current && state.view === "guide" ? "on" : ""} ${pct === 100 ? "complete" : ""}" data-ch="${c.id}"><span class="nav-e">${c.emoji}</span><span class="nav-t"><small>${c.num}</small> ${esc(c.title)}</span>${now ? '<span class="nav-now" title="Recomendado para tu nivel">●</span>' : ""}${pct !== null ? `<span class="nav-pct" style="--p:${pct}">${pct === 100 ? "✓" : pct + "%"}</span>` : ""}</a>`;
      });
    });
    $("#nav").innerHTML = html;
    const all = CHAPTERS.flatMap(chapterTasks); const d = all.filter((i) => state.done[i]).length;
    $("#global-bar").style.width = (100 * d / all.length) + "%";
    $("#global-txt").textContent = `${d}/${all.length} tareas`;
  }

  function renderChapter(id) {
    const idx = CHAPTERS.findIndex((c) => c.id === id); const ch = CHAPTERS[Math.max(0, idx)];
    state.current = ch.id; state.view = "guide"; store.set("current", ch.id);
    const prev = CHAPTERS[idx - 1], next = CHAPTERS[idx + 1];
    const pct = chapterPct(ch);
    $("#main").innerHTML = `<article class="chapter">
      <header class="ch-head"><div class="ch-kicker">${ch.part === 1 ? "Fundamentos" : "PvP"} · Capítulo ${ch.num} · Nivel ${ch.lvl[0] === ch.lvl[1] ? ch.lvl[0] : ch.lvl[0] + "–" + ch.lvl[1]}</div>
      <h2><span class="ch-e">${ch.emoji}</span>${rich(ch.title)}</h2><p class="ch-sub">${esc(ch.sub)}</p>
      ${pct !== null ? `<div class="ch-prog"><div style="width:${pct}%"></div></div>` : ""}</header>
      ${ch.blocks.map((b, bi) => (R[b.type] ? R[b.type](b, ch, bi) : "")).join("")}
      <nav class="pager">${prev ? `<a href="#${prev.id}" class="pg prev">← ${prev.emoji} ${esc(prev.title)}</a>` : "<span></span>"}${next ? `<a href="#${next.id}" class="pg next">${next.emoji} ${esc(next.title)} →</a>` : "<span></span>"}</nav>
    </article>`;
    if ($("#tl-range")) updateTalentSim(+$("#tl-range").value);
    renderNav();
    $("#main").scrollTop = 0; window.scrollTo({ top: 0 });
    document.body.classList.remove("nav-open");
    refreshWowhead();
  }

  /* ---------- Glosario ---------- */
  function renderGlossary(filter = "") {
    state.view = "glossary";
    const f = filter.trim().toLowerCase();
    const order = ["spell", "talent", "item", "npc", "quest", "zone"];
    const groups = {};
    Object.entries(E).forEach(([k, en]) => {
      if (f && !(en.es.toLowerCase().includes(f) || en.en.toLowerCase().includes(f))) return;
      (groups[en.t] = groups[en.t] || []).push([k, en]);
    });
    const total = Object.values(groups).reduce((a, g) => a + g.length, 0);
    $("#main").innerHTML = `<article class="chapter glossary"><header class="ch-head"><div class="ch-kicker">Glosario</div><h2><span class="ch-e">📚</span>Inglés → Español</h2><p class="ch-sub">Nombres oficiales del cliente en español (Wowhead Classic es). Pulsa cualquier ficha para ver detalles y mapa.</p>
      <input type="search" id="gl-q" class="gl-q" placeholder="Busca en inglés o español… (p. ej. Vanish, Ceguera, Fizzule)" value="${esc(filter)}"><p class="gl-count">${total} resultados</p></header>
      ${order.filter((t) => groups[t]).map((t) => `<section class="gl-sec"><h3 class="bh">${TYPE_LABEL[t]}s</h3><div class="tbl-wrap"><table class="tbl gl"><thead><tr><th>Inglés</th><th>Español</th></tr></thead><tbody>${groups[t].sort((a, b) => a[1].en.localeCompare(b[1].en)).map(([k, en]) => `<tr><td>${esc(en.en)}</td><td>${chip(k)}</td></tr>`).join("")}</tbody></table></div></section>`).join("")}
    </article>`;
    renderNav();
    const q = $("#gl-q"); q.focus(); q.setSelectionRange(q.value.length, q.value.length);
    q.addEventListener("input", debounce(() => renderGlossary(q.value), 180));
    refreshWowhead();
  }

  /* ---------- Mapa de PNJ ---------- */
  function renderMapView() {
    state.view = "map";
    const byZone = {}; const spots = {};
    Object.entries(E).filter(([, e]) => e.t === "npc").forEach(([k, n]) => { (byZone[n.loc.z] = byZone[n.loc.z] || []).push(k); });
    Object.values(gi().info).forEach((r) => { if (!E[r.k] || E[r.k].t !== "item") return; const lk = locKeyOf(r.txt); if (!lk) return; const L = E[lk]; const zk = L.t === "npc" ? L.loc.z : L.loc && L.loc.z; if (!zk || !ZONES[zk]) return;
      const g = ((spots[zk] = spots[zk] || {})[lk] = spots[zk][lk] || []); if (!g.includes(r.k)) g.push(r.k); byZone[zk] = byZone[zk] || []; });
    const zones = Object.keys(byZone);
    const cur = store.get("mapzone", zones[0]);
    const z = ZONES[byZone[cur] ? cur : zones[0]]; const zk = byZone[cur] ? cur : zones[0];
    $("#main").innerHTML = `<article class="chapter"><header class="ch-head"><div class="ch-kicker">Atlas</div><h2><span class="ch-e">🧭</span>Mapa de PNJ y equipo</h2><p class="ch-sub">Coordenadas de Wowhead. Los pines rojos son PNJ; los dorados 🎒, mazmorras y lugares donde sale equipo de la guía (entrada aproximada). Pulsa para ver la ficha y copia el <code>/way</code> para TomTom.</p></header>
      <div class="zone-tabs">${zones.map((k) => `<button type="button" class="zt ${k === zk ? "on" : ""}" data-zone="${k}">${esc(ZONES[k][0])} <small>${byZone[k].length ? byZone[k].length : ""}${spots[k] ? `${byZone[k].length ? " · " : ""}🎒${Object.values(spots[k]).reduce((s, l) => s + l.length, 0)}` : ""}</small></button>`).join("")}</div>
      <div class="atlas"><div class="atlas-map"><img src="${MAP(z[2])}" alt="Mapa de ${esc(z[0])}">${byZone[zk].map((k) => { const n = E[k]; return `<button type="button" class="pin" data-k="${k}" style="left:${n.loc.x}%;top:${n.loc.y}%"><span>${n.e}</span><em>${esc(n.es)}</em></button>`; }).join("")}${Object.entries(spots[zk] || {}).filter(([lk]) => E[lk].t !== "npc").map(([lk, items]) => { const L = E[lk]; return `<button type="button" class="pin pin-gear" data-k="${lk}" style="left:${L.loc.x}%;top:${L.loc.y}%"><span>🎒<b>${items.length}</b></span><em>${esc(L.es)}: ${items.length} piezas</em></button>`; }).join("")}</div>
      <ul class="atlas-list">${byZone[zk].map((k) => { const n = E[k]; return `<li><button type="button" class="al" data-k="${k}"><b>${n.e} ${esc(n.es)}</b><small>${esc(n.role || "")}</small></button><code class="way" data-copy="/way ${n.loc.x} ${n.loc.y} ${n.es}" title="Copiar">${n.loc.x}, ${n.loc.y}</code></li>`; }).join("")}
        ${Object.entries(spots[zk] || {}).map(([lk, items]) => { const L = E[lk]; const P = L.t === "npc" ? L.loc : L.loc; const mine = items.filter((k) => state.own[k]).length;
          return `<li class="al-gear"><div><button type="button" class="al" data-k="${lk}"><b>🎒 ${esc(L.es)}</b><small>${items.length} piezas de equipo${mine ? ` · ${mine} ya las tienes` : ""}</small></button><code class="way" data-copy="/way ${P.x} ${P.y} ${L.es}" title="Copiar">${P.x}, ${P.y}</code></div><div class="al-items">${items.map((k) => `<button type="button" class="al-it ${state.own[k] ? "is-own" : ""}" data-k="${k}" title="${esc(E[k].es)}"><img src="${ICON(E[k].i)}" alt="${esc(E[k].es)}" loading="lazy"></button>`).join("")}</div></li>`; }).join("")}</ul></div></article>`;
    renderNav();
  }

  /* ---------- Dónde sale cada objeto ---------- */
  function locKeyOf(txt) { const ks = [...String(txt || "").matchAll(/\{([a-z0-9_]+)\}/g)].map((m) => m[1]); return ks.find((k) => E[k] && E[k].t === "npc") || ks.find((k) => E[k] && E[k].loc) || null; }
  function itemInfo(k) { try { return gi().info[k] || null; } catch { return null; } }
  function itemLocKey(k) { const r = itemInfo(k); return r ? locKeyOf(r.txt) : null; }

  /* ---------- Panel de detalle ---------- */
  function openEntity(k) {
    const en = E[k]; if (!en) return;
    const info = en.t === "item" ? itemInfo(k) : null; const lk = info ? locKeyOf(info.txt) : null;
    const L = lk ? E[lk] : en;
    const zoneKey = L.t === "npc" ? L.loc.z : L.z;
    const z = zoneKey && ZONES[zoneKey];
    let map = info ? `<p class="ent-where">📍 <b>Dónde:</b> ${rich(info.txt)}</p>` : "";
    if (z) {
      const pins = L.t === "npc" ? [L.loc, L.alt].filter((p) => p && p.z === zoneKey) : L.loc ? [L.loc] : [];
      const P = pins[0];
      map += `<div class="ent-map"><img src="${MAP(z[2])}" alt="Mapa de ${esc(z[0])}">${pins.map((p) => `<i class="ent-pin" style="left:${p.x}%;top:${p.y}%"></i>`).join("")}</div>
        <div class="ent-loc">🗺️ ${lk ? `<b>${esc(L.es)}</b> · ` : ""}${esc(z[0])} <small>(${esc(z[1])})</small>${P ? ` · <b>${P.x}, ${P.y}</b>${L.t !== "npc" ? " <small>(entrada aprox.)</small>" : ""} <button type="button" class="copy" data-copy="/way ${P.x} ${P.y} ${esc(L.es)}">Copiar /way</button>` : ""}</div>`;
      if (L.alt) { const az = ZONES[L.alt.z]; map += `<p class="ent-alt">También patrulla por ${esc(az[0])} (${L.alt.x}, ${L.alt.y}).</p>`; }
    }
    $("#dlg-body").innerHTML = `<div class="ent-head">${en.i ? `<img src="${ICON(en.i, "large")}" alt="">` : `<span class="ent-big">${en.e}</span>`}<div><div class="ent-type">${en.e} ${TYPE_LABEL[en.t]}${en.role ? " · " + esc(en.role) : ""}</div><h3>${esc(en.es)}</h3><div class="ent-en">EN: <b>${esc(en.en)}</b></div></div></div>
      ${en.u ? `<p class="ent-warn">⚠️ Nombre exclusivo de Forever o sin traducción oficial confirmada.</p>` : ""}
      ${en.note ? `<p class="ent-note">${esc(en.note)}</p>` : ""}
      ${typeof TT !== "undefined" && TT[k] ? `<div class="wtt wtt-inline"><div class="tt-box">${TT[k].h}</div></div>` : ""}
      ${map}
      ${en.t !== "zone" ? `<a class="ent-wh" href="${whUrl(en)}" target="_blank" rel="noopener">Ver en Wowhead (español) ↗</a>` : ""}`;
    tip.hidden = true; tipKey = null;
    const d = $("#dlg"); if (!d.open) d.showModal();
  }

  /* ---------- Tooltip estilo WoW (ficha de Wowhead en español) ---------- */
  function ttHtml(k) {
    const en = E[k]; if (!en) return "";
    const tt = typeof TT !== "undefined" && TT[k];
    let body;
    if (tt) body = tt.h;
    else {
      const extra = en.t === "npc" ? `<div>${esc(en.role || "")}</div><div class="q">${esc(ZONES[en.loc.z][0])} (${en.loc.x}, ${en.loc.y})</div>`
        : en.t === "zone" ? `<div class="q">Lugar</div>` : `<div class="q0">${TYPE_LABEL[en.t]} de Forever: sin ficha en la base de datos de Classic.</div>`;
      body = `<b class="q1">${esc(en.es)}</b>${extra}`;
    }
    const note = en.note ? `<div class="tt-note">${esc(en.note)}</div>` : "";
    return `${en.i ? `<img class="tt-icon" src="${ICON(en.i)}" alt="">` : ""}<div class="tt-box">${body}${note}<div class="tt-en">EN: ${esc(en.en)}</div></div>`;
  }
  const tip = document.createElement("div");
  tip.className = "wtt"; tip.setAttribute("role", "tooltip"); tip.hidden = true;
  document.body.appendChild(tip);
  let tipKey = null;
  function placeTip(x, y) {
    const pad = 14, r = tip.getBoundingClientRect();
    let left = x + pad, top = y + pad;
    if (left + r.width > innerWidth - 8) left = Math.max(8, x - r.width - pad);
    if (top + r.height > innerHeight - 8) top = Math.max(8, innerHeight - r.height - 8);
    tip.style.left = left + "px"; tip.style.top = top + "px";
  }
  const canHover = matchMedia("(hover: hover)").matches;
  if (canHover) {
    document.addEventListener("mouseover", (ev) => {
      const el = ev.target.closest("[data-k]");
      if (!el) { if (tipKey) { tip.hidden = true; tipKey = null; } return; }
      if (el.dataset.k !== tipKey) { tipKey = el.dataset.k; tip.innerHTML = ttHtml(tipKey); tip.hidden = false; }
      placeTip(ev.clientX, ev.clientY);
    });
    document.addEventListener("mousemove", (ev) => { if (tipKey) placeTip(ev.clientX, ev.clientY); });
    document.addEventListener("focusin", (ev) => {
      const el = ev.target.closest("[data-k]"); if (!el) return;
      tipKey = el.dataset.k; tip.innerHTML = ttHtml(tipKey); tip.hidden = false;
      const r = el.getBoundingClientRect(); placeTip(r.left, r.bottom);
    });
    document.addEventListener("focusout", () => { tip.hidden = true; tipKey = null; });
    window.addEventListener("scroll", () => { tip.hidden = true; tipKey = null; }, { passive: true });
  }

  /* ---------- Copia de seguridad del progreso ---------- */
  const SAVE_VER = 1;
  function snapshot() { return { v: SAVE_VER, app: "wfr-picaro", at: new Date().toISOString(), done: state.done, level: state.level, current: state.current, own: state.own, gold: state.gold, goals: state.goals, eq: state.eq, eqprof: state.eqprof }; }
  const b64enc = (o) => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const b64dec = (s) => JSON.parse(decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/")))));
  function validSave(o) { return o && typeof o === "object" && o.done && typeof o.done === "object"; }
  function applySave(o) {
    state.done = Object.fromEntries(Object.entries(o.done).filter(([k]) => /^c\d\d-\d+-\d+$/.test(k)).map(([k]) => [k, 1]));
    store.set("done", state.done);
    if (o.level) { state.level = Math.min(60, Math.max(1, +o.level || 1)); store.set("level", state.level); $("#my-level").value = state.level; }
    if (o.current && CHAPTERS.some((c) => c.id === o.current)) { state.current = o.current; store.set("current", o.current); }
    if (o.own && typeof o.own === "object") { state.own = Object.fromEntries(Object.keys(o.own).map((k) => [k, 1])); store.set("own", state.own); }
    if (o.eq && typeof o.eq === "object") { state.eq = Object.fromEntries(Object.entries(o.eq).filter(([k, v]) => +k >= 1 && +k <= 19 && +v > 0).map(([k, v]) => [k, +v])); store.set("eq", state.eq); }
    if (o.eqprof === "pve" || o.eqprof === "pvp") { state.eqprof = o.eqprof; store.set("eqprof", o.eqprof); }
    if ("gold" in o) { state.gold = o.gold === null ? null : Math.max(0, +o.gold || 0); store.set("gold", state.gold); }
    if (Array.isArray(o.goals)) { state.goals = o.goals.filter((g) => g && g.id && g.name).map((g) => ({ id: String(g.id), name: String(g.name).slice(0, 80), lvl: g.lvl ? +g.lvl : null, cost: g.cost === null || g.cost === undefined ? null : +g.cost, note: g.note ? String(g.note).slice(0, 200) : "", done: !!g.done })); store.set("goals", state.goals); }
  }
  function countDone(o) { return Object.keys(o.done || {}).length; }
  function openBackup() {
    const all = CHAPTERS.flatMap(chapterTasks).length, d = countDone(state);
    const at = store.get("savedAt", null);
    $("#dlg-body").innerHTML = `<div class="bk"><h3>💾 Tu progreso</h3>
      <p>Cada casilla que marcas se guarda sola en este navegador: si cierras y vuelves a entrar desde el mismo ordenador y navegador, sigue ahí.</p>
      <div class="bk-stats"><span>✅ <b>${d}</b> de ${all} tareas</span><span>🎚️ Nivel <b>${state.level}</b></span>${at ? `<span>🕒 Último guardado: <b>${new Date(at).toLocaleString("es-ES")}</b></span>` : ""}</div>
      <div class="bk-opt"><h4>📱 Pasar el progreso a otro dispositivo</h4><p>Copia este enlace y ábrelo en el móvil u otro PC: cargará tus casillas marcadas.</p>
        <div class="bk-btns"><button type="button" class="primary" data-bk="link">Copiar enlace con mi progreso</button></div></div>
      <div class="bk-opt"><h4>📦 Copia de seguridad en archivo</h4><p>Descarga un archivo pequeño con tu progreso y cárgalo cuando quieras (por ejemplo, si borras el historial del navegador).</p>
        <div class="bk-btns"><button type="button" data-bk="download">Descargar copia</button><button type="button" data-bk="import">Cargar copia…</button></div></div>
      <p class="bk-warn">Si borras los datos de navegación o usas una ventana privada/incógnito, el navegador no conserva el progreso. Haz una copia de vez en cuando.</p></div>`;
    tip.hidden = true; const dl = $("#dlg"); if (!dl.open) dl.showModal();
  }
  function copyText(txt, ok) {
    const fallback = () => { window.prompt("Copia este texto:", txt); };
    try { navigator.clipboard.writeText(txt).then(() => toast(ok), fallback); } catch { fallback(); }
  }
  function showRestoreBar(o) {
    const main = $("#main"); const old = $(".restore-bar"); if (old) old.remove();
    const bar = document.createElement("div"); bar.className = "restore-bar";
    bar.innerHTML = `<span>📥 Este enlace trae un progreso guardado: <b>${countDone(o)}</b> tareas marcadas, nivel <b>${o.level || "?"}</b>. ¿Cargarlo? Sustituirá el progreso de este navegador (${countDone(state)} tareas).</span><button type="button" class="small-btn" data-restore="yes">Cargar progreso</button><button type="button" class="link-btn" data-restore="no">No, gracias</button>`;
    main.prepend(bar);
    bar.addEventListener("click", (ev) => {
      const b = ev.target.closest("[data-restore]"); if (!b) return;
      if (b.dataset.restore === "yes") { applySave(o); toast("✅ Progreso cargado"); }
      bar.remove(); history.replaceState(null, "", location.pathname + "#" + state.current); route();
    });
  }
  function checkIncoming() {
    const m = location.hash.match(/^#p=([A-Za-z0-9_-]+)$/); if (!m) return false;
    try { const o = b64dec(m[1]); if (!validSave(o)) throw 0; renderChapter(state.current); showRestoreBar(o); }
    catch { toast("El enlace de progreso no es válido"); history.replaceState(null, "", location.pathname); return false; }
    return true;
  }
  $("#import-file").addEventListener("change", (ev) => {
    const f = ev.target.files[0]; ev.target.value = ""; if (!f) return;
    f.text().then((t) => { const o = JSON.parse(t); if (!validSave(o)) throw 0; applySave(o); $("#dlg").close(); route(); toast(`✅ Copia cargada: ${countDone(o)} tareas`); })
      .catch(() => toast("⚠️ Ese archivo no es una copia válida de la guía"));
  });

  /* ---------- Nivel ---------- */
  function setLevel(lv, fromInput) {
    lv = Math.min(60, Math.max(1, Math.round(lv))); state.level = lv; store.set("level", lv);
    if (!fromInput) $("#my-level").value = lv;
    refreshView();
  }
  function refreshView() {
    const y = window.scrollY;
    if (state.view === "home") renderHome();
    else if (state.view === "gear") renderGear();
    else if (state.view === "guide") renderChapter(state.current);
    else renderNav();
    window.scrollTo({ top: y });
  }
  const parseLv = (lv) => { const [a, z] = String(lv).split("–").map(Number); return [a, z || a]; };
  const plain = (txt) => String(txt).replace(/\{([a-z0-9_]+)\}/g, (_, k) => (E[k] ? E[k].es : k)).replace(/<[^>]+>/g, "");

  /* ---------- Equipo: «lo tengo» ---------- */
  function toggleOwn(k) {
    if (state.own[k]) delete state.own[k]; else state.own[k] = 1;
    store.set("own", state.own);
    toast(state.own[k] ? "🎒 Marcado como conseguido" : "Desmarcado");
    if (state.view === "home" || state.view === "gear") { refreshView(); return; }
    $$(`[data-own="${k}"]`).forEach((b) => { const on = !!state.own[k]; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.textContent = on ? "✓ Lo tengo" : "＋ Lo tengo"; const w = b.closest(".own-wrap"); if (w) w.classList.toggle("is-own", on); });
  }
  function gearRows() {
    const rows = [];
    CHAPTERS.forEach((ch) => ch.blocks.forEach((b) => {
      if (b.type === "gear") b.rows.forEach(([lv, keys, txt]) => keys.length && rows.push({ ch, lv, range: parseLv(lv), keys, txt, src: "g" }));
      if (b.type === "items") b.rows.forEach(([k, lv, src, where]) => src !== "con" && E[k] && rows.push({ ch, lv, range: parseLv(lv), keys: [k], txt: where, src }));
    }));
    return rows;
  }
  function setRows() {
    const out = [];
    CHAPTERS.forEach((ch) => ch.blocks.forEach((b) => { if (b.type === "slots") b.rows.forEach(([e, en, es, prio, stats, cost]) => out.push({ ch, k: "set_" + en.toLowerCase().replace(/[^a-z]+/g, "_"), e, en, es, prio, cost })); }));
    return out;
  }
  let gearFilter = "all";
  function gearCard(k, row) {
    const en = E[k]; const on = !!state.own[k];
    return `<div class="gcard ${on ? "is-own" : ""}"><button type="button" class="gcard-main" data-k="${k}">${en.i ? `<img src="${ICON(en.i)}" alt="" loading="lazy">` : `<span class="gcard-e">${en.e}</span>`}<span><b>${esc(en.es)}</b><small>${esc(slotOf(k))}${row ? " · Nv " + esc(row.lv) : ""} · ${esc(en.en)}</small></span></button>${ownBtn(k)}</div>`;
  }
  let gearView = "slot", gearSrc = "all";
  function gearIndex() {
    const rows = gearRows(); const info = {};
    rows.forEach((r) => r.keys.forEach((k) => { const cur = info[k]; if (!cur || r.src !== "g") info[k] = { k, ch: r.ch, lv: r.lv, range: r.range, src: r.src, txt: r.txt }; }));
    return { rows, info };
  }
  function slotPlan(info) {
    const by = {};
    Object.values(info).forEach((it) => { const sl = slotOf(it.k); (by[sl] = by[sl] || []).push(it); });
    Object.values(by).forEach((l) => l.sort((a, b) => a.range[0] - b.range[0]));
    const plan = {};
    for (const [sl, l] of Object.entries(by)) {
      const owned = l.filter((it) => state.own[it.k] && it.range[0] <= state.level + 1);
      const wear = owned.length ? owned[owned.length - 1] : null;
      const cands = l.filter((it) => !state.own[it.k] && it.range[0] <= state.level + 2 && it.range[1] >= state.level - 2 && (!wear || it.range[0] > wear.range[0])); const next = cands.length ? cands[cands.length - 1] : null;
      plan[sl] = { list: l, wear, next };
    }
    return plan;
  }
  /* ---------- Ficha de personaje (equipo puesto) ---------- */
  const DOLL = [
    [1, "Cabeza", "⛑️", "L"], [2, "Cuello", "📿", "L"], [3, "Hombros", "💪", "L"], [15, "Espalda", "🧣", "L"], [5, "Pecho", "🧥", "L"], [4, "Camisa", "👕", "L"], [19, "Tabardo", "🏳️", "L"], [9, "Muñecas", "🦾", "L"],
    [10, "Manos", "🧤", "R"], [6, "Cintura", "🥋", "R"], [7, "Piernas", "👖", "R"], [8, "Pies", "🥾", "R"], [11, "Anillos", "💍", "R"], [12, "Anillos", "💍", "R"], [13, "Abalorios", "🔮", "R"], [14, "Abalorios", "🔮", "R"],
    [16, "Armas", "🗡️", "B"], [17, "Armas", "🔪", "B"], [18, "A distancia", "🏹", "B"],
  ];
  const DOLL_NAME = { 1: "Cabeza", 2: "Cuello", 3: "Hombros", 4: "Camisa", 5: "Pecho", 6: "Cintura", 7: "Piernas", 8: "Pies", 9: "Muñecas", 10: "Manos", 11: "Anillo 1", 12: "Anillo 2", 13: "Abalorio 1", 14: "Abalorio 2", 15: "Espalda", 16: "Mano principal", 17: "Mano secundaria", 18: "A distancia", 19: "Tabardo" };
  state.eq = store.get("eq", {}); state.eqc = store.get("eqc", {}); state.eqprof = store.get("eqprof", "pve");
  const ID2K = {}; Object.keys(E).forEach((k) => { if (E[k].t === "item" && E[k].id && typeof TT !== "undefined" && TT[k]) ID2K[E[k].id] = k; });
  function ttText(h) { return " " + String(h).replace(/<!--[\s\S]*?-->/g, "").replace(/<br\s*\/?>/g, " · ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ") + " "; }
  function parseItem(h) {
    let t = ttText(h); const cut = t.search(/\(\d\) Conjunto/); if (cut > 0) t = t.slice(0, cut);
    const n = (re) => { let s = 0; for (const m of t.matchAll(re)) s += +m[1]; return s; };
    const st = { agi: n(/\+(\d+) agilidad/gi), str: n(/\+(\d+) fuerza/gi), sta: n(/\+(\d+) aguante/gi), ap: n(/\+(\d+) p\. de poder de ataque(?! a distancia)/gi),
      crit: n(/golpe cr[ií]tico en (?:un )?(\d+)\s?%/gi), hit: n(/(?:golpear|alcanzar el objetivo) en (?:un )?(\d+)\s?%/gi) };
    const dm = t.match(/(\d+) - (\d+) Da[ñn]o/); const sp = t.match(/Velocidad (\d+[.,]\d+)/);
    if (dm && sp) { st.min = +dm[1]; st.max = +dm[2]; st.spd = parseFloat(sp[1].replace(",", ".")); }
    const sl = SLOT_RX.find(([w]) => t.includes(" " + w + " "));
    const rl = (t.match(/Necesitas ser de nivel (\d+)/) || [])[1];
    const arm = (t.match(/ (Tela|Cuero|Malla|Placas) /) || [])[1] || ""; const il = +((t.match(/Nivel de objeto (\d+)/) || [])[1] || 0);
    return { st, sl: sl ? sl[0] : "", cat: sl ? sl[1] : "Otros", rl: rl ? +rl : 0, il, arm };
  }
  function itemScore(it, prof) {
    const W = CMP_W[prof || state.eqprof] || CMP_W.pve; const s = (it && it.st) || {}; const dps = s.spd ? (s.min + s.max) / 2 / s.spd : 0;
    return (s.agi || 0) * W.agi + (s.str || 0) * W.str + (s.ap || 0) * W.ap + (s.sta || 0) * W.sta + (s.crit || 0) * W.crit + (s.hit || 0) * W.hit + dps * W.dps;
  }
  const guideCache = {};
  function guideItem(k) { if (guideCache[k]) return guideCache[k]; const en = E[k]; return (guideCache[k] = { k, id: en.id, n: en.es, i: en.i, q: TT[k] ? TT[k].q : 1, local: true, ...parseItem(TT[k] ? TT[k].h : "") }); }
  function eqItem(slot) {
    const id = state.eq[slot]; if (!id) return null; const k = ID2K[id]; if (k) return guideItem(k);
    const c = state.eqc[id]; return c ? { id, ...c } : { id, n: "Cargando… (#" + id + ")", pending: true, st: {}, cat: "", rl: 1 };
  }
  const iconSrc = (it) => (it.local ? ICON(it.i) : it.i ? `https://wow.zamimg.com/images/wow/icons/large/${it.i}.jpg` : "");
  const fetching = {}; const tried = new Set();
  function fetchItem(id) {
    if (ID2K[id] || state.eqc[id]) return Promise.resolve(true);
    if (fetching[id]) return fetching[id]; tried.add(id);
    return (fetching[id] = fetch(`https://nether.wowhead.com/tooltip/item/${id}?dataEnv=4&locale=6`).then((r) => r.json()).then((j) => {
      if (!j || !j.tooltip) { state.eqc[id] = { n: "Objeto #" + id + " (no está en Wowhead Classic)", unk: true, st: {}, cat: "", rl: 1 }; store.set("eqc", state.eqc); return false; }
      state.eqc[id] = { n: j.name, i: j.icon, q: j.quality, ...parseItem(j.tooltip) }; store.set("eqc", state.eqc); return true;
    }).catch(() => false).finally(() => { delete fetching[id]; }));
  }
  let GI = null; const gi = () => GI || (GI = gearIndex());
  function slotCands(slot) {
    const d = DOLL.find((x) => x[0] === slot); if (!d || slot === 4 || slot === 19) return [];
    const other = { 11: 12, 12: 11, 13: 14, 14: 13 }[slot];
    return Object.values(gi().info).filter((r) => E[r.k].id && TT[r.k] && slotOf(r.k) === d[1]).map((r) => { const g = guideItem(r.k); return { ...g, rl: g.rl || (r.range[0] > 1 ? r.range[0] : 0) || Math.min(60, Math.max(1, (g.il || 6) - 5)), row: r }; }).filter((it) => {
      if (slot === 16 && it.sl === "Mano secundaria") return false;
      if (slot === 17 && (it.sl === "Mano principal" || it.sl === "Dos manos")) return false;
      if (other && state.eq[other] === it.id) return false;
      return true;
    });
  }
  function slotAdvice(slot) {
    const cur = eqItem(slot); const wrong = !!cur && (cur.arm === "Malla" || cur.arm === "Placas" || cur.rl > state.level); const curSc = cur && !cur.pending && !wrong ? itemScore(cur) : 0;
    const all = slotCands(slot).filter((it) => !cur || it.id !== cur.id).map((it) => ({ it, sc: itemScore(it) })).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc);
    const better = (x) => x.sc > curSc * 1.05 + 0.5;
    const best = all.find((x) => x.it.rl <= state.level && better(x)) || null;
    const soon = all.find((x) => x.it.rl > state.level && x.it.rl <= state.level + 3 && better(x) && (!best || x.sc > best.sc)) || null;
    const gain = best ? (curSc > 0 ? Math.round((100 * (best.sc - curSc)) / curSc) : null) : 0;
    const lv = slot === 4 || slot === 19 ? "none" : wrong ? "bad" : !cur ? (best ? "bad" : "none") : !best ? "ok" : gain === null || gain > 30 ? "bad" : gain > 8 ? "mid" : "ok";
    return { cur, curSc, best, soon, gain, lv, wrong };
  }
  function dollSlot(d) {
    const [slot, , emo] = d; const a = slotAdvice(slot); const it = a.cur;
    const img = it && it.i ? `<img src="${iconSrc(it)}" alt="" loading="lazy" onerror="this.remove()">` : `<span class="ds-e">${emo}</span>`;
    const badge = a.wrong ? "⚠️" : a.best ? (a.gain === null ? "⬆" : "+" + a.gain + "%") : it && a.lv === "ok" ? "✓" : "";
    return `<button type="button" class="dslot lv-${a.lv}" data-dslot="${slot}"><span class="ds-i q${(it && it.q) || 0}">${img}</span><span class="ds-t"><small>${esc(DOLL_NAME[slot])}</small><b class="q${(it && it.q) || 0}">${it ? esc(it.n) : "Vacío"}</b>${a.best ? `<em>⬆ ${esc(a.best.it.n)}</em>` : a.soon ? `<em class="soon">⏳ ${esc(a.soon.it.n)} (nv ${a.soon.it.rl})</em>` : ""}</span>${badge ? `<i class="ds-b">${badge}</i>` : ""}</button>`;
  }
  function dollTop(n) {
    return DOLL.map((d) => ({ d, a: slotAdvice(d[0]) })).filter((x) => x.a.best)
      .sort((x, y) => (y.a.gain === null ? 999 : y.a.gain) - (x.a.gain === null ? 999 : x.a.gain)).slice(0, n);
  }
  const topList = (top) => `<ol class="doll-top-l">${top.map(({ d, a }) => `<li><button type="button" data-dslot="${d[0]}"><img src="${ICON(a.best.it.i)}" alt=""><span><small>${esc(DOLL_NAME[d[0]])}</small><b>${esc(a.best.it.n)}</b></span><em>${a.gain === null ? "vacía" : "+" + a.gain + "%"}</em></button></li>`).join("")}</ol>`;
  function renderDoll() {
    const n = Object.values(state.eq).filter(Boolean).length; const top = dollTop(3);
    const total = DOLL.reduce((s, d) => { const it = eqItem(d[0]); return s + (it && !it.pending ? itemScore(it) : 0); }, 0);
    const col = (side) => DOLL.filter((d) => d[3] === side).map(dollSlot).join("");
    return `<section class="doll-wrap"><h3 class="bh">🧍 Mi personaje <small class="slot-sum">Nivel ${state.level} · ${n} piezas puestas · pulsa una ranura para cambiarla</small></h3>
      <div class="doll"><div class="doll-col L">${col("L")}</div>
      <div class="doll-mid">
        <div class="seg" role="group" aria-label="Perfil">${[["pve", "PvE"], ["pvp", "PvP"]].map(([v, l]) => `<button type="button" data-eqprof="${v}" class="${state.eqprof === v ? "on" : ""}">${l}</button>`).join("")}</div>
        <div class="doll-score"><small>Puntuación del equipo (${state.eqprof === "pvp" ? "PvP" : "PvE"})</small><b>${Math.round(total)}</b></div>
        <div class="doll-top"><h4>🎯 Mejoras más urgentes</h4>${top.length ? topList(top) : `<p class="empty">${n ? `✓ Nada urgente con las piezas de la guía para el nivel ${state.level}.` : "Importa tu equipo del juego o pulsa una ranura."}</p>`}</div>
        <div class="doll-act"><button type="button" class="primary" data-doll="import">📥 Importar desde el juego</button>${n ? `<button type="button" data-doll="clear" class="link-btn">vaciar ficha</button>` : ""}</div>
        <p class="doll-leg"><span><i class="lv-ok"></i>bien</span><span><i class="lv-mid"></i>mejorable</span><span><i class="lv-bad"></i>urgente</span></p>
      </div>
      <div class="doll-col R">${col("R")}</div>
      <div class="doll-bot">${col("B")}</div></div>
      <p class="doll-note">Las mejoras salen de las piezas de esta guía y se puntúan con los pesos del comparador (agilidad, poder de ataque, crítico, golpe y DPS del arma). Efectos especiales y bonus de conjunto no cuentan: si dudas, mira la ficha.</p></section>`;
  }
  function itemStats(it) {
    const s = it.st || {}; const p = [];
    if (s.min) p.push(`${s.min}–${s.max} daño · vel. ${s.spd.toFixed(2)} · ${((s.min + s.max) / 2 / s.spd).toFixed(1)} DPS`);
    [["agi", "agilidad"], ["str", "fuerza"], ["sta", "aguante"], ["ap", "p. de ataque"]].forEach(([k, l]) => s[k] && p.push(`+${s[k]} ${l}`));
    if (s.crit) p.push(`+${s.crit}% crítico`); if (s.hit) p.push(`+${s.hit}% golpe`);
    return p.join(" · ") || "Sin estadísticas útiles para pícaro";
  }
  function openSlot(slot) {
    const a = slotAdvice(slot); const it = a.cur;
    const list = slotCands(slot).map((c) => ({ c, sc: itemScore(c) })).sort((x, y) => x.c.rl - y.c.rl || y.sc - x.sc);
    const bad = it && (it.arm === "Malla" || it.arm === "Placas");
    $("#dlg-body").innerHTML = `<div class="dsl"><h3>${esc(DOLL_NAME[slot])}</h3>
      ${it ? `<div class="dsl-cur">${it.i ? `<img src="${iconSrc(it)}" alt="">` : ""}<div><b class="q${it.q || 0}">${esc(it.n)}</b><small>${esc(itemStats(it))}${it.rl > 1 ? ` · nivel ${it.rl}` : ""} · ${Math.round(a.curSc)} pts</small>${bad ? `<small class="warn">⚠️ Un pícaro no puede llevar ${it.arm.toLowerCase()}.</small>` : ""}${it.rl > state.level ? `<small class="warn">⚠️ Necesitas nivel ${it.rl} para llevarla.</small>` : ""}
        <div class="dsl-btns">${it.id ? `<a href="https://www.wowhead.com/classic/es/item=${it.id}" target="_blank" rel="noopener">Ver en Wowhead ↗</a>` : ""}<button type="button" class="link-btn" data-unequip="${slot}">Quitar de la ficha</button></div></div></div>` : `<p class="empty">Ranura vacía.</p>`}
      ${a.best ? `<div class="dsl-next">⬆ <b>Siguiente mejora:</b> ${chip(a.best.it.k)}${a.gain === null ? "" : ` <b>+${a.gain}%</b>`}<div>${rich(a.best.it.row.txt || "")}${itemLocKey(a.best.it.k) ? ` <button type="button" class="it-map" data-k="${a.best.it.k}">📍 Ver en el mapa</button>` : ""}</div></div>` : it && slot !== 4 && slot !== 19 ? `<div class="dsl-next ok">✓ No hay nada mejor en la guía para el nivel ${state.level}.</div>` : ""}
      ${a.soon ? `<div class="dsl-next soon">⏳ <b>Pronto (nivel ${a.soon.it.rl}):</b> ${chip(a.soon.it.k)}<div>${rich(a.soon.it.row.txt || "")}</div></div>` : ""}
      <label class="dsl-in">Pega un enlace o el número de Wowhead<span><input id="dsl-id" placeholder="wowhead.com/classic/item=13340 o 13340" autocomplete="off"><button type="button" class="small-btn" data-eqid="${slot}">Poner</button></span></label>
      ${list.length ? `<h4>Piezas de la guía para esta ranura</h4><ul class="dsl-list">${list.map(({ c, sc }) => `<li class="${c.rl > state.level ? "later" : ""} ${it && it.id === c.id ? "on" : ""}"><button type="button" data-eqput="${slot}:${c.id}"><img src="${ICON(c.i)}" alt=""><span><b>${esc(c.n)}</b><small>Nv ${c.rl} · ${Math.round(sc)} pts · ${SRC[c.row.src][0]} ${SRC[c.row.src][1]}</small></span></button></li>`).join("")}</ul>` : ""}
    </div>`;
    const d = $("#dlg"); if (!d.open) d.showModal();
  }
  const EQ_MACRO = `/run local t={}for i=1,18 do t[i]=GetInventoryItemID("player",i)or 0 end local e=CreateFrame("EditBox",nil,UIParent,"InputBoxTemplate")e:SetSize(420,30)e:SetPoint("CENTER")e:SetText("WFR:"..table.concat(t,","))e:SetScript("OnEscapePressed",e.Hide)`;
  function openImport() {
    $("#dlg-body").innerHTML = `<div class="bk"><h3>📥 Importar tu equipo del juego</h3>
      <p>1. En el juego escribe <b>/macro</b>, pulsa «Nueva», ponle un nombre y pega esto:</p>
      ${R.macro({ code: EQ_MACRO, text: "2. Arrastra la macro a la barra y púlsala. Aparece un cuadro en el centro con un texto que empieza por <b>WFR:</b>. Pulsa dentro, <b>Ctrl+A</b> y <b>Ctrl+C</b>. Escape lo cierra." })}
      <p>3. Pega aquí el texto:</p><textarea id="imp-eq" rows="3" placeholder="WFR:12345,0,6789,…"></textarea>
      <div class="bk-btns"><button type="button" class="primary" data-doll="doimport">Importar</button></div>
      <p class="doll-note">Los datos de cada pieza se piden a Wowhead (necesita internet). Si alguna es exclusiva de Forever y no aparece, cámbiala a mano en su ranura.</p></div>`;
    const d = $("#dlg"); if (!d.open) d.showModal();
  }
  async function doImport(txt) {
    const nums = (String(txt).replace(/^[\s\S]*?WFR:/i, "").match(/\d+/g) || []).map(Number).slice(0, 19);
    if (nums.length < 10) { toast("⚠️ No lo reconozco: debe empezar por WFR: y llevar 18 números"); return; }
    const eq = {}; nums.forEach((id, i) => { if (id > 0) eq[i + 1] = id; });
    state.eq = eq; store.set("eq", eq); $("#dlg").close(); toast("⏳ Cargando tus piezas desde Wowhead…");
    if (state.view !== "gear") location.hash = "equipo"; else refreshView();
    const ok = await Promise.all(Object.values(eq).map(fetchItem)); refreshView();
    const bad = ok.filter((x) => !x).length; toast(bad ? `⚠️ ${bad} piezas sin datos de Wowhead` : `✅ Equipo importado: ${Object.keys(eq).length} piezas`);
  }
  async function putItem(slot, id) {
    state.eq[slot] = id; store.set("eq", state.eq);
    const k = ID2K[id]; if (k && !state.own[k]) { state.own[k] = 1; store.set("own", state.own); }
    const ok = await fetchItem(id); if (!ok && !ID2K[id] && !state.eqc[id]) toast("⚠️ Sin conexión con Wowhead: se cargará más tarde");
    refreshView(); if ($("#dlg").open) openSlot(slot);
  }
  function fetchMissingEq() {
    const miss = Object.values(state.eq).filter((id) => id && !ID2K[id] && !state.eqc[id] && !tried.has(id));
    if (miss.length) Promise.all(miss.map(fetchItem)).then(() => { if (state.view === "gear" || state.view === "home") refreshView(); });
  }
  function renderGear() {
    state.view = "gear";
    const { rows, info } = gearIndex(); const sets = setRows();
    const keys = Object.keys(info).concat(sets.map((s) => s.k));
    const have = keys.filter((k) => state.own[k]).length;
    const show = (k) => (gearFilter === "all" || (gearFilter === "own" ? state.own[k] : !state.own[k])) && (gearSrc === "all" || (info[k] && info[k].src === gearSrc) || (gearSrc === "p" && k.startsWith("set_")));
    const card = (it, tag) => `<div class="gcard ${state.own[it.k] ? "is-own" : ""} ${tag ? "tag-" + tag : ""}">${tag === "wear" ? '<em class="gtag">✓ Lo mejor que tienes</em>' : tag === "next" ? '<em class="gtag">⬆ Siguiente mejora</em>' : ""}<button type="button" class="gcard-main" data-k="${it.k}">${E[it.k].i ? `<img src="${ICON(E[it.k].i)}" alt="" loading="lazy">` : `<span class="gcard-e">${E[it.k].e}</span>`}<span><b>${esc(E[it.k].es)}</b><small>Nv ${esc(it.lv)} · ${SRC[it.src][0]} ${SRC[it.src][1]}</small></span></button>${ownBtn(it.k)}${it.txt ? `<div class="gcard-src">${rich(it.txt)}</div>` : ""}</div>`;
    let body = "";
    if (gearView === "slot") {
      const plan = slotPlan(info);
      body = SLOT_ORDER.filter((sl) => plan[sl]).map((sl) => { const p = plan[sl]; const list = p.list.filter((it) => show(it.k)); if (!list.length) return "";
        return `<section class="gsec slot-sec"><h3 class="bh">${SLOT_E[sl]} ${sl} <small class="slot-sum">${p.wear ? `Llevas: <b>${esc(E[p.wear.k].es)}</b>` : "Sin pieza marcada"}${p.next ? ` · Siguiente: <b>${esc(E[p.next.k].es)}</b> (nv ${esc(p.next.lv)})` : ""}</small></h3>
          <div class="gcards">${list.map((it) => card(it, p.wear === it ? "wear" : p.next === it ? "next" : "")).join("")}</div></section>`; }).join("");
    } else {
      const byCh = {};
      rows.forEach((r) => { const g = (byCh[r.ch.id] = byCh[r.ch.id] || { ch: r.ch, lv: {} }); (g.lv[r.lv] = g.lv[r.lv] || { lv: r.lv, range: r.range, keys: [] }).keys.push(...r.keys); });
      body = Object.values(byCh).map(({ ch, lv }) => { const inner = Object.values(lv).map((r) => { const ks = [...new Set(r.keys)].filter(show); if (!ks.length) return ""; const now = state.level >= r.range[0] && state.level <= r.range[1];
          return `<div class="glv ${now ? "is-now" : ""}"><div class="glv-k">Nv ${esc(r.lv)}${now ? " <em>tu nivel</em>" : ""}</div><div class="gcards">${ks.map((k) => card(info[k])).join("")}</div></div>`; }).join("");
        return inner ? `<section class="gsec"><h3 class="bh">${ch.emoji} ${esc(ch.title)} <a class="gsec-link" href="#${ch.id}">ver capítulo →</a></h3>${inner}</section>` : ""; }).join("");
    }
    const setList = sets.filter((s) => show(s.k));
    $("#main").innerHTML = `<article class="chapter"><header class="ch-head"><div class="ch-kicker">Seguimiento</div><h2><span class="ch-e">🎒</span>Mi equipo</h2><p class="ch-sub">Marca «Lo tengo» en las piezas que consigas. Por ranura verás lo mejor que llevas y tu siguiente mejora según tu nivel (${state.level}). Pulsa una zona o PNJ para abrir su ficha o el mapa.</p>
      <div class="gear-sum"><div class="ring" style="--p:${keys.length ? Math.round(100 * have / keys.length) : 0}"><span>${have}/${keys.length}</span></div>
        <div class="gear-ctl"><div class="seg" role="group" aria-label="Vista">${[["slot", "Por ranura"], ["ch", "Por capítulo"]].map(([f, l]) => `<button type="button" class="${gearView === f ? "on" : ""}" data-gearv="${f}">${l}</button>`).join("")}</div>
        <div class="seg" role="group" aria-label="Filtro">${[["all", "Todo"], ["miss", "Me falta"], ["own", "Lo tengo"]].map(([f, l]) => `<button type="button" class="${gearFilter === f ? "on" : ""}" data-gearf="${f}">${l}</button>`).join("")}</div>
        <div class="src-f" role="group" aria-label="Fuente">${[["all", "🔎 Todas"], ...["q", "d", "c", "p", "b"].map((x) => [x, SRC[x][0] + " " + SRC[x][1]])].map(([f, l]) => `<button type="button" class="${gearSrc === f ? "on" : ""}" data-gears="${f}">${l}</button>`).join("")}</div></div></div></header>
      ${renderDoll()}
      <h3 class="bh gear-list-h">📋 Todas las piezas de la guía</h3>
      ${body || `<p class="empty">No hay piezas con este filtro.</p>`}
      ${setList.length ? `<section class="gsec"><h3 class="bh">🧥 Conjunto raro de honor (nivel 55+)</h3><div class="gcards">${setList.map((s) => `<div class="gcard ${state.own[s.k] ? "is-own" : ""}"><a class="gcard-main" href="#${s.ch.id}"><span class="gcard-e">${s.e}</span><span><b>${esc(s.es)}</b><small>${esc(s.en)} · ${esc(s.cost)}</small></span></a>${ownBtn(s.k)}</div>`).join("")}</div></section>` : ""}
    </article>`;
    renderNav(); fetchMissingEq();
  }

  /* ---------- Oro ---------- */
  function goldCard() {
    const goals = [...state.goals].sort((a, b) => (a.done - b.done) || ((a.lvl || 99) - (b.lvl || 99)));
    let left = state.gold || 0; const pending = goals.filter((g) => !g.done && g.cost);
    const total = pending.reduce((a, g) => a + g.cost, 0);
    return `<section class="card gold"><h3>💰 Planificador de oro</h3>
      <div class="gold-top"><label>Mi oro ahora <input type="number" id="my-gold" min="0" step="1" inputmode="numeric" value="${state.gold ?? ""}" placeholder="0"> g</label>
      <div class="gold-tot">${total ? (state.gold >= total ? `<b class="ok">✓ Cubres todo (${total} g)</b>` : `Te faltan <b>${Math.max(0, total - (state.gold || 0))} g</b> de ${total} g`) : "Añade el precio de tus objetivos"}</div></div>
      <ul class="goals">${goals.map((g) => { let pct = 0;
        if (!g.done && g.cost) { pct = Math.min(100, Math.round(100 * Math.max(0, left) / g.cost)); left -= g.cost; }
        const soon = g.lvl && !g.done && state.level >= g.lvl - 4;
        return `<li class="${g.done ? "done" : ""} ${soon ? "soon" : ""}"><label class="goal-n"><input type="checkbox" data-goal-done="${g.id}" ${g.done ? "checked" : ""}><span>${esc(g.name)}${g.lvl ? ` <small>· nv ${g.lvl}</small>` : ""}</span></label>
          <span class="goal-c"><input type="number" min="0" step="1" data-goal-cost="${g.id}" value="${g.cost ?? ""}" placeholder="¿?" aria-label="Precio en oro"> g</span>
          <button type="button" class="goal-x" data-goal-del="${g.id}" aria-label="Quitar objetivo">×</button>
          ${!g.done && g.cost ? `<div class="goal-bar"><i style="width:${pct}%"></i></div>` : ""}${g.note ? `<p class="goal-note">${esc(g.note)}</p>` : ""}</li>`; }).join("")}</ul>
      <div class="goal-add"><input id="goal-name" placeholder="Nuevo objetivo (p. ej. Kit de armadura)" maxlength="60"><input id="goal-cost" type="number" min="0" placeholder="g"><input id="goal-lvl" type="number" min="1" max="60" placeholder="nv"><button type="button" id="goal-add" class="small-btn">Añadir</button></div>
      <button type="button" id="goal-reset" class="link-btn">restablecer objetivos sugeridos</button></section>`;
  }
  function addGoal() {
    const n = $("#goal-name").value.trim(); if (!n) { $("#goal-name").focus(); return; }
    const c = $("#goal-cost").value, l = $("#goal-lvl").value;
    state.goals.push({ id: "u" + Date.now().toString(36), name: n.slice(0, 60), cost: c === "" ? null : Math.max(0, +c), lvl: l === "" ? null : Math.min(60, Math.max(1, +l)), note: "" });
    store.set("goals", state.goals); refreshView(); toast("💰 Objetivo añadido");
  }

  /* ---------- Hoy ---------- */
  function nextTasks(n) {
    const fit = CHAPTERS.filter((c) => state.level >= c.lvl[0] && state.level <= c.lvl[1])
      .sort((a, b) => (a.lvl[1] - a.lvl[0]) - (b.lvl[1] - b.lvl[0]) || CHAPTERS.indexOf(a) - CHAPTERS.indexOf(b));
    const out = [];
    for (const ch of fit) ch.blocks.forEach((b, bi) => { if (b.type === "tasks") b.items.forEach((t, i) => { const id = `${ch.id}-${bi}-${i}`; if (!state.done[id]) out.push({ ch, id, t }); }); });
    return out.slice(0, n);
  }
  function renderHome() {
    state.view = "home";
    const all = CHAPTERS.flatMap(chapterTasks); const d = all.filter((i) => state.done[i]).length; const pct = all.length ? Math.round(100 * d / all.length) : 0;
    const tasks = nextTasks(6);
    const fitCh = CHAPTERS.filter((c) => state.level >= c.lvl[0] && state.level <= c.lvl[1] && c.lvl[1] - c.lvl[0] < 59);
    const gi = gearIndex(); const plan = slotPlan(gi.info);
    const nexts = SLOT_ORDER.filter((sl) => plan[sl] && plan[sl].next).map((sl) => ({ sl, it: plan[sl].next }));
    const gearKeys = nexts.map((n) => n.it.k); const missing = gearKeys;
    const last = CHAPTERS.find((c) => c.id === state.current) || CHAPTERS[0];
    $("#main").innerHTML = `<article class="chapter home">
      <header class="home-head">
        <div><div class="ch-kicker">Tu partida</div><h2>Hola, pícaro 🗡️</h2><p class="ch-sub">Lo que toca ahora según tu nivel. Todo se guarda solo.</p></div>
        <div class="home-stats">
          <div class="lv-step"><button type="button" data-lvstep="-1" aria-label="Bajar nivel">−</button><div><small>Nivel</small><b>${state.level}</b></div><button type="button" data-lvstep="1" aria-label="Subir nivel">＋</button></div>
          <div class="ring" style="--p:${pct}"><span>${pct}%</span></div>
        </div>
      </header>
      <div class="home-grid">
        <section class="card next"><h3>🎯 Tu siguiente paso</h3>
          ${tasks.length ? `<ul class="tasks compact">${tasks.map(({ ch, id, t }) => `<li><label><input type="checkbox" data-task="${id}"><span class="tick" aria-hidden="true"></span><span class="tt">${rich(t)}<a class="from" href="#${ch.id}">${ch.emoji} Cap. ${ch.num}</a></span></label></li>`).join("")}</ul>`
            : `<p class="empty">🎉 No quedan tareas para el nivel ${state.level}. Sube de nivel con ＋ o repasa la guía.</p>`}
          <a class="card-link" href="#${last.id}">Continuar en «${esc(last.title)}» →</a></section>
        <section class="card"><h3>🎒 Tus próximas mejoras</h3>
          ${Object.keys(state.eq).length ? (() => { const top = dollTop(3); return top.length ? `<p class="card-sub">Según lo que llevas puesto:</p>${topList(top)}` : `<p class="empty">✓ Tu equipo puesto está bien para el nivel ${state.level}.</p>`; })() : `<p class="card-sub">Importa tu equipo en <a href="#equipo">🎒 Equipo</a> para que la guía sepa lo que llevas.</p>`}
          ${Object.keys(state.eq).length ? "" : nexts.length ? `<div class="gcards mini">${nexts.slice(0, 6).map(({ sl, it }) => gearCard(it.k, it)).join("")}</div>` : `<p class="empty">✓ No te falta ninguna mejora recomendada para el nivel ${state.level}. Marca «Lo tengo» en lo que consigas.</p>`}
          <a class="card-link" href="#equipo">Ver mi personaje →</a></section>
        ${goldCard()}
        <section class="card"><h3>📖 Capítulos para tu nivel</h3>
          <div class="ch-list">${(fitCh.length ? fitCh : CHAPTERS.slice(0, 4)).map((c) => { const p = chapterPct(c); return `<a href="#${c.id}" class="ch-pill"><span>${c.emoji}</span><span>${esc(c.title)}<small>Cap. ${c.num} · nv ${c.lvl[0]}–${c.lvl[1]}</small></span>${p !== null ? `<em class="nav-pct" style="--p:${p}">${p === 100 ? "✓" : p + "%"}</em>` : ""}</a>`; }).join("")}</div>
          <a class="card-link" href="#mapa">🧭 Abrir el mapa de PNJ →</a></section>
      </div></article>`;
    renderNav();
  }

  /* ---------- Buscador ---------- */
  let SIDX = null, sres = [], ssel = 0;
  const norm = (x) => String(x).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  function buildIndex() {
    const idx = [];
    CHAPTERS.forEach((ch) => {
      idx.push({ kind: "cap", label: `${ch.emoji} ${ch.title}`, sub: `Capítulo ${ch.num} · ${ch.sub}`, ch, text: norm(ch.title + " " + ch.sub) });
      ch.blocks.forEach((b, bi) => {
        const add = (t, extra) => { const p = plain(t); if (p.trim()) idx.push({ kind: extra && extra.task ? "task" : "txt", label: p, sub: `${ch.emoji} Cap. ${ch.num} · ${ch.title}`, ch, text: norm(p), ...extra }); };
        if (b.type === "tasks") b.items.forEach((t, i) => add(t, { task: `${ch.id}-${bi}-${i}` }));
        else if (b.type === "h" || b.type === "p" || b.type === "callout") add(b.text);
        else if (b.type === "tip") add(b.title + ": " + b.text);
        else if (b.type === "table") b.rows.forEach((r) => add(r.join(" · ")));
        else if (b.type === "items") b.rows.forEach(([k, lv, src, where]) => E[k] && add(`${E[k].es} · Nv ${lv} · ${where}`));
        else if (b.type === "route" || b.type === "steps" || b.type === "timeline" || b.type === "checkpoints" || b.type === "gear" || b.type === "abilities") (b.rows || b.items).forEach((r) => add(r.filter((x) => typeof x === "string").join(" · ")));
      });
    });
    Object.entries(E).forEach(([k, en]) => idx.push({ kind: "ent", key: k, label: `${en.e || ""} ${en.es}`, sub: `${TYPE_LABEL[en.t] || ""} · ${en.en}${en.role ? " · " + en.role : ""}`, text: norm(en.es + " " + en.en + " " + (en.role || "")) }));
    return idx;
  }
  function runSearch(q) {
    const box = $("#q-res"); const n = norm(q.trim());
    if (n.length < 2) { box.hidden = true; sres = []; return; }
    SIDX = SIDX || buildIndex();
    const words = n.split(/\s+/);
    const scored = [];
    for (const it of SIDX) {
      if (!words.every((w) => it.text.includes(w))) continue;
      let sc = { ent: 0, cap: 1, task: 2, txt: 3 }[it.kind] * 10;
      if (it.text.startsWith(n)) sc -= 8; else if (it.text.includes(" " + n)) sc -= 4;
      scored.push([sc + it.label.length / 200, it]);
    }
    scored.sort((a, b) => a[0] - b[0]);
    sres = scored.slice(0, 14).map((x) => x[1]); ssel = 0;
    const hl = (txt) => { let out = esc(txt.length > 140 ? txt.slice(0, 140) + "…" : txt); words.forEach((w) => { if (w.length < 2) return; const re = new RegExp("(" + w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").split("").map((c) => c + "[\\u0300-\\u036f]?").join("") + ")", "gi"); out = out.replace(re, "<mark>$1</mark>"); }); return out; };
    const tag = { ent: "Ficha", cap: "Capítulo", task: "Tarea", txt: "Texto" };
    box.innerHTML = sres.length ? sres.map((r, i) => `<button type="button" class="sr ${i === 0 ? "sel" : ""}" data-sr="${i}"><span class="sr-tag sr-${r.kind}">${tag[r.kind]}</span><span class="sr-b"><b>${hl(r.label.normalize("NFC"))}</b><small>${esc(r.sub)}</small></span></button>`).join("") : `<p class="sr-none">Sin resultados para «${esc(q)}»</p>`;
    box.hidden = false;
  }
  function searchKeys(e) {
    if (e.key === "Escape") { closeSearch(); e.target.blur(); return; }
    if (!sres.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); ssel = (ssel + (e.key === "ArrowDown" ? 1 : -1) + sres.length) % sres.length; $$(".sr").forEach((b, i) => b.classList.toggle("sel", i === ssel)); $$(".sr")[ssel].scrollIntoView({ block: "nearest" }); }
    if (e.key === "Enter") { e.preventDefault(); pickResult(ssel); }
  }
  function closeSearch() { const b = $("#q-res"); if (b) b.hidden = true; document.body.classList.remove("search-open"); }
  function pickResult(i) {
    const r = sres[i]; if (!r) return;
    closeSearch(); $("#q").value = ""; $("#q").blur();
    if (r.kind === "ent") { openEntity(r.key); return; }
    const go = () => {
      let el = null;
      if (r.task) el = $(`[data-task="${r.task}"]`)?.closest("li");
      else if (r.kind === "txt") { const needle = r.label.slice(0, 40); el = $$("#main p, #main li, #main td, #main h3, #main aside, #main blockquote, #main .gear-row, #main .cp").find((x) => x.textContent.includes(needle)); }
      if (el) { el.scrollIntoView({ behavior: "smooth", block: "center" }); el.classList.add("hit"); setTimeout(() => el.classList.remove("hit"), 2200); }
    };
    if (location.hash === "#" + r.ch.id) { go(); } else { location.hash = r.ch.id; setTimeout(go, 80); }
  }

  /* ---------- App instalable (PWA) ---------- */
  let installEvt = null;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installEvt = e; $("#install-btn").hidden = false; });
  window.addEventListener("appinstalled", () => { $("#install-btn").hidden = true; toast("📲 Guía instalada"); });
  function doInstall() { if (!installEvt) return; installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; $("#install-btn").hidden = true; }); }
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").then((reg) => {
      reg.addEventListener("updatefound", () => { const w = reg.installing; w && w.addEventListener("statechange", () => { if (w.state === "activated" && navigator.serviceWorker.controller) toast("✨ Guía actualizada: recarga para ver lo nuevo"); }); });
    }).catch(() => {});
  }

  /* ---------- Utilidades ---------- */
  function debounce(fn, ms) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 1600); }
  function refreshWowhead() { try { window.$WowheadPower && window.$WowheadPower.refreshLinks(); } catch {} }

  function route() {
    const h = location.hash.slice(1);
    if (h.startsWith("p=")) { checkIncoming(); return; }
    if ($("#dlg").open) $("#dlg").close();
    closeSearch();
    const view = { glosario: "glossary", mapa: "map", hoy: "home", "": "home", equipo: "gear" }[h] || "guide";
    $$(".topnav button").forEach((b) => b.classList.toggle("on", b.dataset.view === view));
    if (view === "glossary") renderGlossary();
    else if (view === "map") renderMapView();
    else if (view === "home") renderHome();
    else if (view === "gear") renderGear();
    else renderChapter(CHAPTERS.some((c) => c.id === h) ? h : state.current);
    $("#main").classList.remove("enter"); void $("#main").offsetWidth; $("#main").classList.add("enter");
  }

  /* ---------- Eventos ---------- */
  document.addEventListener("click", (ev) => {
    const t = ev.target;
    const copy = t.closest("[data-copy]");
    if (copy) {
      const txt = copy.dataset.copy;
      try { navigator.clipboard.writeText(txt).then(() => toast("📋 Copiado: " + txt), () => toast("Copia a mano: " + txt)); }
      catch { toast("Copia a mano: " + txt); }
      return;
    }
    const bk = t.closest("[data-bk]");
    if (bk) {
      const act = bk.dataset.bk;
      if (act === "link") copyText(location.origin + location.pathname + "#p=" + b64enc(snapshot()), "📋 Enlace copiado: ábrelo en tu otro dispositivo");
      if (act === "download") { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(snapshot(), null, 1)], { type: "application/json" })); a.download = `progreso-picaro-${new Date().toISOString().slice(0, 10)}.json`; document.body.appendChild(a); a.click(); a.remove(); toast("📦 Copia descargada"); }
      if (act === "import") $("#import-file").click();
      return;
    }
    if (t.closest("#backup-btn")) { openBackup(); return; }
    const own = t.closest("[data-own]");
    if (own) { toggleOwn(own.dataset.own); return; }
    const lv = t.closest("[data-lvstep]");
    if (lv) { setLevel(state.level + +lv.dataset.lvstep); return; }
    const gf = t.closest("[data-gearf]");
    if (gf) { gearFilter = gf.dataset.gearf; renderGear(); return; }
    const gv = t.closest("[data-gearv]"); if (gv) { gearView = gv.dataset.gearv; renderGear(); return; }
    const gs = t.closest("[data-gears]"); if (gs) { gearSrc = gs.dataset.gears; renderGear(); return; }
    const dsl = t.closest("[data-dslot]"); if (dsl) { openSlot(+dsl.dataset.dslot); return; }
    const eqp = t.closest("[data-eqprof]"); if (eqp) { state.eqprof = eqp.dataset.eqprof; store.set("eqprof", state.eqprof); refreshView(); return; }
    const dl = t.closest("[data-doll]"); if (dl) { const a = dl.dataset.doll;
      if (a === "import") openImport();
      if (a === "doimport") doImport($("#imp-eq").value);
      if (a === "clear" && confirm("¿Vaciar la ficha de personaje? Tus casillas «Lo tengo» se quedan como están.")) { state.eq = {}; store.set("eq", {}); refreshView(); }
      return; }
    const ueq = t.closest("[data-unequip]"); if (ueq) { delete state.eq[ueq.dataset.unequip]; store.set("eq", state.eq); refreshView(); openSlot(+ueq.dataset.unequip); return; }
    const eput = t.closest("[data-eqput]"); if (eput) { const [sl, id] = eput.dataset.eqput.split(":").map(Number); putItem(sl, id); return; }
    const eid = t.closest("[data-eqid]"); if (eid) { const v = $("#dsl-id").value; const m = v.match(/item[=:](\d+)/) || v.trim().match(/^(\d+)$/); if (!m) { toast("⚠️ Pega un enlace de Wowhead o solo el número del objeto"); return; } putItem(+eid.dataset.eqid, +m[1]); return; }
    const ppb = t.closest("[data-pp]"); if (ppb) { $$("[data-pp]", ppb.closest(".pp")).forEach((b) => b.classList.toggle("on", b === ppb)); const [kd, id] = ppb.dataset.pp.split(":"); $("#pp-res").innerHTML = ppResult(kd, id); return; }
    const cp = t.closest("[data-cmp-prof]"); if (cp) { $$("[data-cmp-prof]", cp.parentNode).forEach((b) => b.classList.toggle("on", b === cp)); runCompare(); return; }
    const gd = t.closest("[data-goal-del]");
    if (gd) { state.goals = state.goals.filter((g) => g.id !== gd.dataset.goalDel); store.set("goals", state.goals); refreshView(); return; }
    if (t.closest("#goal-add")) { addGoal(); return; }
    if (t.closest("#goal-reset")) { state.goals = DEFAULT_GOALS.map((g) => ({ ...g })); store.set("goals", state.goals); refreshView(); return; }
    const sr = t.closest("[data-sr]");
    if (sr) { pickResult(+sr.dataset.sr); return; }
    if (t.closest("#search-btn")) { document.body.classList.add("search-open"); $("#q").focus(); return; }
    if (t.closest("#install-btn")) { doInstall(); return; }
    if (!t.closest(".search")) closeSearch();
    const k = t.closest("[data-k]"); if (k) { openEntity(k.dataset.k); return; }
    const duel = t.closest("[data-duel]");
    if (duel) { const box = duel.closest(".duel"); $$(".duel-tab", box).forEach((b) => b.classList.toggle("on", b === duel)); $$(".duel-card", box).forEach((c) => c.classList.toggle("on", c.dataset.duelCard === duel.dataset.duel)); return; }
    const zt = t.closest("[data-zone]"); if (zt) { store.set("mapzone", zt.dataset.zone); renderMapView(); return; }
    const v = t.closest("[data-view]"); if (v) { location.hash = { glossary: "glosario", map: "mapa", home: "hoy", gear: "equipo" }[v.dataset.view] || state.current; return; }
    if (t.closest("#dlg-close") || t === $("#dlg")) $("#dlg").close();
    if (t.closest("#menu-btn")) document.body.classList.toggle("nav-open");
    if (t.closest("#theme-btn")) { const cur = document.documentElement.dataset.theme === "light" ? "dark" : "light"; document.documentElement.dataset.theme = cur; store.set("theme", cur); }
  });
  document.addEventListener("change", (ev) => {
    const cb = ev.target.closest("[data-task]");
    if (cb) { if (cb.checked) state.done[cb.dataset.task] = 1; else delete state.done[cb.dataset.task]; store.set("done", state.done); cb.closest("li").classList.toggle("is-done", cb.checked); renderNav();
      if (state.view === "home") { setTimeout(() => { if (state.view === "home") { const y = window.scrollY; renderHome(); window.scrollTo({ top: y }); } }, 450); return; }
      const ch = CHAPTERS.find((c) => c.id === state.current); const pct = chapterPct(ch); const bar = $(".ch-prog div"); if (bar) bar.style.width = pct + "%"; if (pct === 100 && cb.checked) toast("🎉 ¡Capítulo completado!"); }
    const gc = ev.target.closest("[data-goal-done]");
    if (gc) { const g = state.goals.find((x) => x.id === gc.dataset.goalDone); if (g) { g.done = gc.checked; store.set("goals", state.goals); refreshView(); } }
    const gk = ev.target.closest("[data-goal-cost]");
    if (gk) { const g = state.goals.find((x) => x.id === gk.dataset.goalCost); if (g) { g.cost = gk.value === "" ? null : Math.max(0, +gk.value); store.set("goals", state.goals); refreshView(); } }
    if (ev.target.id === "my-gold") { state.gold = ev.target.value === "" ? null : Math.max(0, +ev.target.value); store.set("gold", state.gold); refreshView(); }
  });
  document.addEventListener("input", (ev) => {
    if (ev.target.id === "tl-range") updateTalentSim(+ev.target.value);
    if (ev.target.id === "my-level") setLevel(+ev.target.value || 1, true);
    if (ev.target.id === "q") runSearch(ev.target.value);
    if (ev.target.closest("[data-cmp]")) runCompare();
  });
  window.addEventListener("hashchange", route);
  document.addEventListener("keydown", (e) => {
    if (e.target.id === "q") { searchKeys(e); return; }
    if ((e.key === "/" || (e.key === "k" && (e.ctrlKey || e.metaKey))) && !e.target.matches("input, textarea")) { e.preventDefault(); document.body.classList.add("search-open"); $("#q").focus(); return; }
    if (e.target.matches("input, textarea")) return;
    if (state.view !== "guide") return;
    const i = CHAPTERS.findIndex((c) => c.id === state.current);
    if (e.key === "ArrowRight" && CHAPTERS[i + 1]) location.hash = CHAPTERS[i + 1].id;
    if (e.key === "ArrowLeft" && CHAPTERS[i - 1]) location.hash = CHAPTERS[i - 1].id;
  });

  // Confirmación en la propia página (confirm() no funciona dentro de un artifact).
  $("#reset-btn").addEventListener("click", (ev) => {
    const b = ev.currentTarget;
    if (b.dataset.armed) { state.done = {}; store.set("done", {}); delete b.dataset.armed; b.textContent = "reiniciar"; route(); toast("Progreso borrado"); return; }
    b.dataset.armed = "1"; b.textContent = "¿seguro? pulsa otra vez";
    setTimeout(() => { delete b.dataset.armed; b.textContent = "reiniciar"; }, 4000);
  });
  $("#jump-btn").addEventListener("click", () => {
    const fit = CHAPTERS.filter((c) => state.level >= c.lvl[0] && state.level <= c.lvl[1] && c.lvl[1] - c.lvl[0] < 59);
    const pick = fit.find((c) => chapterPct(c) !== 100) || fit[0];
    if (pick) location.hash = pick.id; else toast("No hay un paso específico para el nivel " + state.level);
  });

  /* ---------- Inicio ---------- */
  const th = store.get("theme", null); if (th) document.documentElement.dataset.theme = th;
  $("#my-level").value = state.level;
  { const at = store.get("savedAt", null); if (at) $("#save-state").textContent = `💾 Guardado · ${new Date(at).toLocaleDateString("es-ES")}`; }
  $("#q").addEventListener("focus", (e) => { if (e.target.value) runSearch(e.target.value); });
  route();
})();
