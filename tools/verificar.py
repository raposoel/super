#!/usr/bin/env python3
"""Confere se o módulo está íntegro: tudo que o module.json cita existe, os packs abrem e os UUIDs internos resolvem.
Uso (na pasta do módulo):  pip install plyvel   e depois   python tools/verificar.py"""
import json, os, re, shutil, subprocess, sys, tempfile
try:
    import plyvel
except ImportError:
    sys.exit("Instale o plyvel: pip install plyvel")
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
erros = []
pend_ok = set()
_pf = os.path.join(RAIZ, "pendencias.json")
if os.path.isfile(_pf): pend_ok = {x["uuid"] for x in json.load(open(_pf, encoding="utf-8")) if x.get("uuid")}
def ok(c, msg):
    if not c: erros.append(msg)
m = json.load(open(os.path.join(RAIZ, "module.json"), encoding="utf-8"))
for campo in ("id", "title", "version", "compatibility"): ok(campo in m, f"module.json sem '{campo}'")
for chave in ("esmodules", "scripts", "styles"):
    for f in m.get(chave, []): ok(os.path.isfile(os.path.join(RAIZ, f)), f"{chave}: arquivo não existe: {f}")
for l in m.get("languages", []): ok(os.path.isfile(os.path.join(RAIZ, l["path"])), f"idioma sem arquivo: {l['path']}")
TIPOS = {"Item": "items", "RollTable": "tables", "Macro": "macros", "ActiveEffect": "effects", "Actor": "actors", "JournalEntry": "journal", "Adventure": "adventures", "Scene": "scenes"}
docs = {}
nomes = [p["name"] for p in m.get("packs", [])]
for p in m.get("packs", []):
    d = os.path.join(RAIZ, p["path"])
    ok(os.path.isdir(d), f"pack ausente: {p['path']}")
    if not os.path.isdir(d): continue
    for f in ("CURRENT",): ok(os.path.isfile(os.path.join(d, f)), f"{p['path']} sem {f}")
    tmp = tempfile.mkdtemp(); cp = os.path.join(tmp, "p"); shutil.copytree(d, cp)
    try:
        db = plyvel.DB(cp, create_if_missing=False); conteudo = {k.decode(): json.loads(v) for k, v in db}; db.close()
    except Exception as e:
        erros.append(f"pack não abre: {p['path']} ({e})"); continue
    docs[p["name"]] = conteudo
    for _k, _v in conteudo.items():
        _st = _v.get("_stats") if isinstance(_v, dict) else None
        if isinstance(_st, dict) and (_st.get("createdTime") is None or _st.get("modifiedTime") is None):
            erros.append(f"documento com metadado inválido (createdTime/modifiedTime nulo) em {p['name']}: {_v.get('name', _k)}")
    chave = TIPOS.get(p["type"])
    n = sum(1 for k in conteudo if k.startswith(f"!{chave}!"))
    ok(n > 0, f"pack {p['name']} (tipo {p['type']}) sem documentos")
    print(f"  pack {p['name']:16s} tipo {p['type']:13s} {n} documento(s), {len(conteudo)} registro(s) no total")
for p in m.get("packs", []):
    ok(os.path.isdir(os.path.join(RAIZ, "src", "packs", p["name"])), f"pack sem arquivos-fonte em src/packs: {p['name']}")
for _p in m.get("packs", []):
    _vistos = {}
    for _r, _ds, _fs in os.walk(os.path.join(RAIZ, "src", "packs", _p["name"])):
        for _f in _fs:
            if not _f.endswith(".json"): continue
            try: _k = json.load(open(os.path.join(_r, _f), encoding="utf-8")).get("_key")
            except Exception as _e: erros.append(f"JSON inválido em src/packs/{_p['name']}: {_f}"); continue
            if _k in _vistos: erros.append(f"documento duplicado em src/packs/{_p['name']}: {_k} ({_f} e {_vistos[_k]})")
            _vistos[_k] = _f
for pf in m.get("packFolders", []):
    for n in pf["packs"]: ok(n in nomes, f"packFolders cita pack inexistente: {n}")
# UUIDs internos
alvo = re.compile(r"Compendium\.%s\.([\w-]+)\.(\w+)\.(\w{16})" % re.escape(m["id"]))
tot = 0
pend_usada = set()
for pack, conteudo in docs.items():
    texto = json.dumps(conteudo, ensure_ascii=False)
    for mm in alvo.finditer(texto):
        tot += 1; p2, tipo, did = mm.groups()
        if p2 not in docs and re.sub(r'\\+$','',mm.group(0)) and any(u.startswith(mm.group(0)) for u in pend_ok): pend_usada.add(mm.group(0)); continue
        ok(p2 in docs and any(k.endswith("!" + did) or ("!" + did + ".") in k or k.split("!")[-1] == did for k in docs[p2]), f"UUID sem alvo em {pack}: {mm.group(0)}")
    for mm in re.finditer(r"Compendium\.invincible(?:-core)?\.[\w-]+\.\w+\.\w{16}", texto):
        erros.append(f"UUID aponta para material em inglês em {pack}: {mm.group(0)}")
print(f"  {tot} UUID(s) internos conferidos" + (f" ({len(pend_usada)} pendência(s) registrada(s) em pendencias.json)" if pend_usada else ""))
# idioma: mesmas chaves do inglês de referência
base = os.path.join(RAIZ, "lang", "_en-base.json")
if os.path.isfile(base):
    def achatar(o, p=""):
        for k, v in o.items():
            if isinstance(v, dict): yield from achatar(v, p + k + ".")
            else: yield p + k
    a = set(achatar(json.load(open(base, encoding="utf-8")))); b = set(achatar(json.load(open(os.path.join(RAIZ, "lang", "pt-BR.json"), encoding="utf-8"))))
    extras = set()
    _ef = os.path.join(RAIZ, "lang", "_extras.json")
    if os.path.isfile(_ef): extras = set(achatar(json.load(open(_ef, encoding="utf-8"))))
    ok(a <= b and (b - a) <= extras, f"lang/pt-BR.json difere do inglês de referência: faltam {sorted(a-b)[:5]} sobram sem registro {sorted((b-a)-extras)[:5]}")
    print(f"  idioma: {len(b)} chaves")
# sintaxe dos scripts
for f in m.get("esmodules", []):
    r = subprocess.run(["node", "--check", os.path.join(RAIZ, f)], capture_output=True, text=True) if shutil.which("node") else None
    if r is not None: ok(r.returncode == 0, f"erro de sintaxe em {f}: {r.stderr[:200]}")
if erros:
    print("\nPROBLEMAS:"); [print(" -", e) for e in erros]; sys.exit(1)
print("\nOK: módulo íntegro.")
