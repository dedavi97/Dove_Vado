"""Pubblica su GitHub i soli file dati."""
import subprocess


def _git(cartella, *argomenti):
    return subprocess.run(["git", *argomenti], cwd=cartella, capture_output=True, text=True, encoding="utf-8")


def _relativi(cartella, percorsi):
    return [p.relative_to(cartella).as_posix() for p in percorsi]


def motivo_blocco(cartella, percorsi):
    """Controlla che pubblicare non trascini altro. Restituisce il problema o None."""
    if _git(cartella, "fetch", "--quiet").returncode != 0:
        return "Non riesco a contattare GitHub: controlla la connessione."
    conta = _git(cartella, "rev-list", "--left-right", "--count", "@{u}...HEAD")
    if conta.returncode != 0:
        return "Il ramo non e' collegato a GitHub."
    indietro, avanti = map(int, conta.stdout.split())
    if indietro and not avanti:
        # L'aggiornamento automatico pubblica dati ogni settimana: se di nuovo ci sono solo quelli, si prendono da soli.
        nuovi = _git(cartella, "diff", "--name-only", "HEAD", "@{u}").stdout.split()
        if set(nuovi) <= set(_relativi(cartella, percorsi)) and _git(cartella, "merge", "--ff-only", "--quiet", "@{u}").returncode == 0:
            indietro = 0
    if indietro:
        return "Su GitHub ci sono modifiche che qui mancano: scaricale prima con 'git pull'."
    if avanti:
        return "Ci sono commit non ancora pubblicati: il push trascinerebbe anche quelli. Pubblicali prima."
    for relativo in _relativi(cartella, percorsi):
        if _git(cartella, "status", "--porcelain", "--", relativo).stdout.strip():
            return f"{relativo} ha modifiche non pubblicate fatte a mano o da una prova: riportalo com'era."
    return None


def pubblica(cartella, percorsi, data):
    """Commit e push dei soli file dati indicati. Restituisce (riuscito, messaggio)."""
    relativi = _relativi(cartella, percorsi)
    if _git(cartella, "add", "--", *relativi).returncode != 0:
        return False, "git add non riuscito."
    if not _git(cartella, "diff", "--cached", "--name-only", "--", *relativi).stdout.strip():
        return True, "Nessuna differenza da pubblicare."
    commit = _git(cartella, "commit", "--quiet", "-m", f"Dati aggiornati al {data}", "--", *relativi)
    if commit.returncode != 0:
        return False, f"Commit non riuscito: {commit.stderr.strip()}"
    push = _git(cartella, "push", "--quiet")
    if push.returncode != 0:
        return False, f"Commit fatto ma push non riuscito: {push.stderr.strip()}"
    return True, "Pubblicato."
