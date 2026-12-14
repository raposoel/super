#!/usr/bin/env python3
"""Compara o lang/en.json do sistema Invincible com o lang/pt-BR.json deste módulo.

Uso:
  python tools/comparar.py --fetch                 # baixa o en.json mais recente do GitHub (branch main)
  python tools/comparar.py --en caminho/en.json    # usa um en.json local (ex.: pasta do sistema instalado)
  python tools/comparar.py --fetch --pendentes     # também grava lang/_pendentes.json com as chaves novas (em inglês)

Mostra:
  - chaves NOVAS no inglês que ainda não existem em pt-BR;
  - chaves OBSOLETAS (existem em pt-BR, mas sumiram do inglês);
  - textos cujo inglês mudou desde a última sincronização (se existir lang/_en-base.json);
  - placeholders {assim} ou tags <html> que não batem entre inglês e português.
Com --atualizar-base, guarda o en.json atual em lang/_en-base.json para detectar mudanças de texto na próxima vez.
"""
import argparse, json, re, sys, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
URL_EN = "https://raw.githubusercontent.com/hodpub/invincible/main/lang/en.json"
PADRAO = re.compile(r"\{[^}]+\}|</?\w+[^>]*>")

def achatar(obj, prefixo=""):
    for k, v in obj.items():
        if isinstance(v, dict):
            yield from achatar(v, f"{prefixo}{k}.")
        else:
            yield f"{prefixo}{k}", v

def aninhar(plano):
    raiz = {}
    for chave, valor in plano.items():
        partes = chave.split(".")
        no = raiz
        for p in partes[:-1]:
            no = no.setdefault(p, {})
        no[partes[-1]] = valor
    return raiz

def carregar(caminho):
    return json.loads(Path(caminho).read_text(encoding="utf-8"))

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--en", help="caminho de um en.json local")
    ap.add_argument("--fetch", action="store_true", help="baixa o en.json do GitHub")
    ap.add_argument("--pt", default=str(RAIZ / "lang" / "pt-BR.json"))
    ap.add_argument("--pendentes", action="store_true", help="grava lang/_pendentes.json com as chaves novas")
    ap.add_argument("--atualizar-base", action="store_true", help="grava lang/_en-base.json com o en.json atual")
    a = ap.parse_args()

    if a.fetch:
        with urllib.request.urlopen(URL_EN, timeout=30) as r:
            en = json.loads(r.read().decode("utf-8"))
    elif a.en:
        en = carregar(a.en)
    else:
        ap.error("informe --fetch ou --en CAMINHO")
    pt = carregar(a.pt)
    E, P = dict(achatar(en)), dict(achatar(pt))

    novas = [k for k in E if k not in P]
    obsoletas = [k for k in P if k not in E]
    ph = [k for k in E if k in P and sorted(PADRAO.findall(E[k])) != sorted(PADRAO.findall(P[k]))]

    mudou = []
    base_path = RAIZ / "lang" / "_en-base.json"
    if base_path.exists():
        B = dict(achatar(carregar(base_path)))
        mudou = [k for k in E if k in B and B[k] != E[k] and k in P]

    print(f"Chaves no inglês: {len(E)} | em pt-BR: {len(P)}")
    print(f"\nNOVAS (traduzir): {len(novas)}")
    for k in novas: print(f"  {k} = {E[k]!r}")
    print(f"\nOBSOLETAS (podem ser removidas): {len(obsoletas)}")
    for k in obsoletas: print(f"  {k}")
    print(f"\nTEXTO MUDOU NO INGLÊS (revisar tradução): {len(mudou)}")
    for k in mudou: print(f"  {k}\n    antes : {B[k]!r}\n    agora : {E[k]!r}\n    pt-BR : {P[k]!r}")
    print(f"\nPLACEHOLDERS/TAGS DIVERGENTES: {len(ph)}")
    for k in ph: print(f"  {k}\n    en   : {E[k]!r}\n    pt-BR: {P[k]!r}")

    if a.pendentes:
        saida = RAIZ / "lang" / "_pendentes.json"
        saida.write_text(json.dumps(aninhar({k: E[k] for k in novas}), ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"\nGravado: {saida} ({len(novas)} chaves). Traduza e cole em lang/pt-BR.json.")
    if a.atualizar_base:
        base_path.write_text(json.dumps(en, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"Gravado: {base_path}")
    sys.exit(1 if (novas or ph) else 0)

if __name__ == "__main__":
    main()
