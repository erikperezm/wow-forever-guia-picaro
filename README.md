# Pícaro no-muerto PvP · WoW Forever — guía interactiva

Guía paso a paso (1–60) de un pícaro no-muerto orientado a PvP en *World of Warcraft: Forever*:
checklist con progreso guardado, simulador de talentos, mapa de PNJ con coordenadas, glosario
inglés → español y fichas estilo Wowhead al pasar el ratón.

Web estática (HTML + CSS + JS, sin dependencias ni compilación). Publicada con GitHub Pages.

## Probar en local

```powershell
python -m http.server 8765
```

Luego abre http://localhost:8765.

## Estructura

- `index.html` — esqueleto de la app.
- `css/styles.css` — estilos (tema oscuro/claro).
- `js/data.js` — habilidades, talentos, objetos, PNJ (con coordenadas), misiones y lugares. Nombres en español oficiales según Wowhead Classic (es).
- `js/content.js` — los capítulos de la guía, la build de leveo y la build PvP. `{clave}` inserta una ficha de `data.js`.
- `js/tooltips.js` — fichas de Wowhead (es) para los tooltips, generadas automáticamente.
- `js/app.js` — navegación, checklist (localStorage), simulador de talentos, atlas de PNJ, glosario y tooltips.
- `assets/icons`, `assets/maps` — iconos y mapas de Wowhead copiados en local (funciona sin conexión).

Los nombres marcados con `*` son exclusivos de Forever y no tienen traducción oficial confirmada.
Datos de juego: Wowhead (WoW Classic). Los valores de Forever pueden cambiar por hotfix.
