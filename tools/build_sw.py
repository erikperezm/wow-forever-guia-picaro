"""Regenera sw.js con la lista de archivos y una versión nueva.
Ejecutar antes de cada subida:  python tools/build_sw.py
"""
import hashlib, json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
files = ["./", "index.html", "manifest.webmanifest"]
for d in ["css", "js", "assets"]:
    files += sorted(p.relative_to(root).as_posix() for p in (root / d).rglob("*") if p.is_file())
h = hashlib.sha1()
for f in files[1:]:
    h.update((root / f).read_bytes())
ver = h.hexdigest()[:10]
tpl = (root / "tools" / "sw.template.js").read_text(encoding="utf-8")
out = tpl.replace("__VERSION__", ver).replace("__FILES__", json.dumps(files, ensure_ascii=False, indent=1))
(root / "sw.js").write_text(out, encoding="utf-8")
print(f"sw.js: versión {ver}, {len(files)} archivos")
