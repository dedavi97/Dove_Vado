"""L'unico punto del codice Python che legge e scrive il file dei treni.

Una meta e' un elenco corto, per tenere il file leggero:
    [citta' d'arrivo, durata piu' veloce, durata piu' frequente, km, [aziende], [fonti], giorni con treno su 28]
Nei traghetti c'e' una voce in piu': 1 se la linea esiste solo d'estate, altrimenti 0.
Le aziende e le fonti sono posizioni negli elenchi in cima al file. Durate e km possono essere vuoti, mai zero.
"""
import json
import os

TIPO = "dove_volo_treni"
TIPO_AUTOBUS = "dove_volo_autobus"  # stesso formato, ma i giorni possono mancare
TIPO_TRAGHETTI = "dove_volo_traghetti"  # come gli autobus, con un'ottava voce: 1 se la linea c'e' solo d'estate
VERSIONE_FORMATO = 1
COPERTURE = {"buona", "parziale", "assente", "senza ferrovie"}


def valida(dati, tipo=TIPO):
    if dati.get("tipo") != tipo:
        raise ValueError(f"Non e' un file {tipo}: tipo {dati.get('tipo')!r}")
    if dati.get("versione_formato") != VERSIONE_FORMATO:
        raise ValueError(f"Versione del formato non gestita: {dati.get('versione_formato')!r}")
    for sezione in ("aggiornato", "periodo", "fonti", "aziende", "copertura", "citta", "mete"):
        if sezione not in dati:
            raise ValueError(f"Manca la sezione {sezione}")
    if set(dati["copertura"].values()) - COPERTURE:
        raise ValueError("Copertura non valida")
    citta, aziende, fonti = dati["citta"], len(dati["aziende"]), len(dati["fonti"])
    for da, mete in dati["mete"].items():
        for a, veloce, frequente, km, di_chi, da_dove, giorni, *resto in mete:
            nome = f"{da}>{a}"
            if da not in citta or a not in citta or da == a:
                raise ValueError(f"Treno {nome}: citta' non valida")
            if any(v is not None and v < 1 for v in (veloce, frequente, km)):
                raise ValueError(f"Treno {nome}: durata e km devono essere vuoti, mai zero")
            if not da_dove or max(da_dove) >= fonti or any(i >= aziende for i in di_chi):
                raise ValueError(f"Treno {nome}: azienda o fonte non valida")
            if resto and (tipo != TIPO_TRAGHETTI or resto not in ([0], [1]) or resto == [1] and giorni is not None):
                raise ValueError(f"Treno {nome}: stagione non valida")
            if giorni is None and tipo in (TIPO_AUTOBUS, TIPO_TRAGHETTI):
                continue  # chi pubblica una settimana sola non dice ogni quanto passa
            if not giorni or not 1 <= giorni <= 28:
                raise ValueError(f"Treno {nome}: giorni {giorni!r}")


def leggi(percorso, tipo=TIPO):
    """Legge il file dei treni, o degli autobus. Restituisce None se non esiste."""
    if not percorso.exists():
        return None
    dati = json.loads(percorso.read_text(encoding="utf-8"))
    valida(dati, tipo)
    return dati


def _riga(valore):
    return json.dumps(valore, ensure_ascii=False, separators=(",", ":"))


def in_testo(dati):
    """Una riga per citta': gli aggiornamenti restano leggibili nella cronologia git."""
    testa = {k: v for k, v in dati.items() if k not in ("citta", "mete")}
    blocchi = [f'"{k}":{{\n' + ",\n".join(f"{_riga(c)}:{_riga(v)}" for c, v in dati[k].items()) + "\n}" for k in ("citta", "mete")]
    return f"{_riga(testa)[:-1]},\n" + ",\n".join(blocchi) + "}\n"


def scrivi(dati, percorso, tipo=TIPO):
    """Controlla il contenuto e sostituisce il file in un colpo solo."""
    valida(dati, tipo)
    percorso.parent.mkdir(parents=True, exist_ok=True)
    temporaneo = percorso.with_name(percorso.name + ".tmp")
    temporaneo.write_text(in_testo(dati), encoding="utf-8", newline="\n")
    os.replace(temporaneo, percorso)
