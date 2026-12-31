"""Cambia il nome del progetto da "Dove Volo" a "Dove Vado", una volta sola, con la 1.0.

Da solo dice cosa cambierebbe e non tocca nulla. Con --esegui cambia i file; non fa commit e non pubblica.
I passi prima e dopo sono in CAMBIO_NOME.md.
"""
import argparse
import re
import subprocess
import sys
from pathlib import Path

RADICE = Path(__file__).resolve().parent.parent
# La storia resta com'e'. Il nome del vecchio handoff e' in .gitignore: cambiandolo finirebbe nel repo.
SALTA = {"CHANGELOG.md", "BACKLOG.md", "CAMBIO_NOME.md", "tools/cambia_nome.py", "tools/Cambia_Nome.bat"}
VECCHIO = re.compile(r"(?<!HANDOFF_)(dove)([_ -])(volo)", re.IGNORECASE)
NUOVE = {"volo": "vado", "Volo": "Vado", "VOLO": "VADO"}


def git(*argomenti):
    return subprocess.run(["git", "-c", "core.quotepath=off", *argomenti], cwd=RADICE, capture_output=True,
                          text=True, encoding="utf-8", check=True).stdout


def cambia(testo):
    return VECCHIO.subn(lambda m: m[1] + m[2] + NUOVE[m[3]], testo)


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--esegui", action="store_true", help="cambia davvero i file")
    esegui = parser.parse_args().esegui
    if esegui and git("status", "--porcelain").strip():
        print("Mi fermo: ci sono modifiche non ancora salvate in un commit.")
        return 1
    totale = 0
    for nome in git("ls-files").splitlines():
        if nome in SALTA or nome.startswith("sito/vendor/"):
            continue
        percorso = RADICE / nome
        try:
            testo = percorso.read_bytes().decode("utf-8")
        except UnicodeDecodeError:  # immagini e altri file non di testo
            continue
        nuovo, quante = cambia(testo)
        nome_nuovo = cambia(nome)[0]
        if not quante and nome_nuovo == nome:
            continue
        totale += quante
        print(f"  {nome}: {quante}" + (f", diventa {nome_nuovo}" if nome_nuovo != nome else ""))
        if esegui:
            percorso.write_bytes(nuovo.encode("utf-8"))
            if nome_nuovo != nome:
                git("mv", nome, nome_nuovo)
    print(f"\n{totale} punti. " + ("Cambiati: ora servono i test." if esegui else "Non ho toccato nulla."))
    return 0


if __name__ == "__main__":
    sys.exit(main())
