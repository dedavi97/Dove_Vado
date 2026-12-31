"""Test della lettura degli orari dei treni e dei treni spezzati al confine. Usa file GTFS finti, creati al momento."""
import json
import tempfile
import unittest
import zipfile
from datetime import date
from pathlib import Path

from scanner.treni import analisi, leggi_gtfs

STAZIONI = {"TO": ("Torino", 45.06, 7.68), "LY": ("Lyon", 45.76, 4.86), "PA": ("Paris", 48.84, 2.37),
            "LO": ("London", 51.53, -0.13), "BX": ("Bruxelles", 50.84, 4.34), "BI": ("Birmingham", 52.48, -1.89)}


def crea(cartella, ident, corse, fuso="Europe/Paris", tipo=2, fermate_id=lambda s: s, prosegue=(), al="20271211", tipi=leggi_gtfs.TRENI):
    """corse: [(id, numero, [(stazione, arriva, parte, sale, scende)])]"""
    stop_times = ["trip_id,arrival_time,departure_time,stop_id,stop_sequence,pickup_type,drop_off_type"]
    trips = ["route_id,service_id,trip_id,trip_short_name"]
    for viaggio, num, passi in corse:
        trips.append(f'r,s,"{viaggio}",{num}')
        for i, (s, a, p, sale, scende) in enumerate(passi):
            stop_times.append(f'"{viaggio}",{a},{p},{fermate_id(s)},{i},{int(not sale)},{int(not scende)}')
    percorso = Path(cartella) / f"{ident}.zip"
    with zipfile.ZipFile(percorso, "w") as z:
        z.writestr("agency.txt", f"agency_id,agency_name,agency_timezone\na,Prova,{fuso}\n")
        z.writestr("routes.txt", f"route_id,agency_id,route_short_name,route_long_name,route_type\nr,a,IC,,{tipo}\n")
        z.writestr("transfers.txt", "from_trip_id,to_trip_id,transfer_type\n" + "".join(f"{a},{b},{t}\n" for a, b, t in prosegue))
        z.writestr("trips.txt", "\n".join(trips))
        z.writestr("stop_times.txt", "\n".join(stop_times))
        z.writestr("calendar.txt", "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\n"
                                   f"s,1,1,1,1,1,1,1,20261213,{al}\n")
        z.writestr("stops.txt", "stop_id,stop_name,stop_lat,stop_lon,parent_station\n" + "\n".join(
            f"{fermate_id(s)},{n},{la},{lo}," for s, (n, la, lo) in STAZIONI.items()))
    uscita = Path(cartella) / f"{ident}.json"
    leggi_gtfs.leggi(ident, percorso, uscita, date(2027, 1, 11), tipi)
    return json.loads(uscita.read_text(encoding="utf-8"))


def pronte(e):
    citta = {(e["id"], s): v[0] for s, v in e["stazioni"].items()}
    return list(analisi.corse_pronte(e, citta, {}))


class Lettura(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)

    def coppie(self, passi, **k):
        return {(a, b): d for a, b, _, d, _ in analisi.coppie_di(pronte(crea(self.dir.name, "xx", [("t", "9001", passi)], **k))[0])}

    def test_notturno_oltre_le_24(self):
        self.assertEqual(self.coppie([("PA", "", "22:30:00", 1, 1), ("TO", "30:10:00", "", 1, 1)]), {("Paris", "Torino"): 460})

    def test_fermata_dove_si_puo_solo_scendere(self):
        c = self.coppie([("PA", "8:00:00", "8:00:00", 1, 0), ("LY", "10:00:00", "10:05:00", 0, 1), ("TO", "14:00:00", "14:00:00", 0, 1)])
        self.assertEqual(set(c), {("Paris", "Lyon"), ("Paris", "Torino")})

    def test_orario_mancante_resta_vuoto(self):
        c = self.coppie([("PA", "8:00:00", "8:00:00", 1, 1), ("LY", "", "", 1, 1), ("TO", "14:00:00", "14:00:00", 1, 1)])
        self.assertIsNone(c["Paris", "Lyon"])
        self.assertEqual(c["Paris", "Torino"], 360)

    def test_gli_autobus_non_entrano(self):
        e = crea(self.dir.name, "bus", [("t", "1", [("PA", "8:00:00", "8:00:00", 1, 1), ("LY", "9:00:00", "9:00:00", 1, 1)])], tipo=714)
        self.assertEqual(e["corse"], [])

    def test_autobus_francese_segnato_come_treno(self):
        e = crea(self.dir.name, "fr", [("t", "1", [("PA", "8:00:00", "8:00:00", 1, 1), ("LY", "9:00:00", "9:00:00", 1, 1)])],
                 fermate_id=lambda s: f"StopPoint:OCECar TER-{s}")
        self.assertEqual(pronte(e), [None])

    def test_identificativo_con_la_virgola(self):
        e = crea(self.dir.name, "ee", [("Ida,_1", "1", [("PA", "8:00:00", "8:00:00", 1, 1), ("LY", "9:00:00", "9:00:00", 1, 1)])])
        self.assertEqual(len(e["corse"]), 1)


class Confini(unittest.TestCase):
    def setUp(self):
        self.dir = tempfile.TemporaryDirectory()
        self.addCleanup(self.dir.cleanup)

    def due(self, a, b, na="9001", nb="9001", **kb):
        uno = crea(self.dir.name, "fr", [("a", na, a)])
        due = crea(self.dir.name, "be", [("b", nb, b)], **kb)
        return pronte(uno) + pronte(due)

    PEZZO_A = [("TO", "8:00:00", "8:00:00", 1, 1), ("PA", "14:00:00", "14:00:00", 1, 1)]
    PEZZO_B = [("PA", "14:10:00", "14:10:00", 1, 1), ("BX", "15:30:00", "15:30:00", 1, 1)]

    def test_treno_spezzato_si_ricuce(self):
        intere = analisi.ricuci(self.due(self.PEZZO_A, self.PEZZO_B))
        self.assertEqual({(a, b): d for a, b, _, d, _ in analisi.coppie_di(intere[0])}["Torino", "Bruxelles"], 450)

    def test_sosta_lunga_al_confine_solo_per_lo_stesso_treno(self):
        def corsa(fonte, passi):
            return {"fonte": fonte, "num": "RJ 134", "sigla": "RJ", "azienda": "", "maschera": 1, "lunga": True, "km": 0,
                    "fermate": [[c, m, m, 1, 1, 0, 0] for c, m in passi]}
        prima = corsa("at", [("Venezia", 600), ("Tarvisio", 861)])
        dopo = [("Tarvisio", 897), ("Vienna", 1200)]
        self.assertEqual(len(analisi.ricuci([prima, corsa("at", dopo)])), 1)
        self.assertEqual(analisi.ricuci([prima, corsa("altra", dopo)]), [])

    def test_numeri_diversi_non_si_ricuciono(self):
        self.assertEqual(analisi.ricuci(self.due(self.PEZZO_A, self.PEZZO_B, nb="77")), [])

    def test_senza_numero_non_si_inventa(self):
        self.assertEqual(analisi.ricuci(self.due(self.PEZZO_A, self.PEZZO_B, na="", nb="")), [])

    def test_treni_che_si_incrociano_in_una_citta_non_si_uniscono(self):
        # Il caso vero di Copenaghen: stessi minuti in tre stazioni della stessa citta', ma in direzioni opposte.
        def corsa(fonte, passi):
            return {"fonte": fonte, "num": "", "sigla": "", "azienda": "", "maschera": 1, "lunga": True, "km": 0,
                    "fermate": [[c, m, m, 1, 1, 0, 0] for c, m in passi]}
        danese = [("Odense", 540), ("Copenaghen", 634), ("Copenaghen", 637), ("Copenaghen", 640)]
        svedese = [("Copenaghen", 634), ("Copenaghen", 637), ("Copenaghen", 641), ("Malmo", 685)]
        self.assertEqual(analisi.ricuci([corsa("dk", danese), corsa("se", svedese)]), [])
        # Con un'altra citta' in comune e' lo stesso treno.
        insieme = [("Roskilde", 610), ("Copenaghen", 634), ("Copenaghen", 640), ("Malmo", 685)]
        intere = analisi.ricuci([corsa("dk", [("Odense", 540), ("Roskilde", 610), ("Copenaghen", 634), ("Copenaghen", 640)]), corsa("se", insieme)])
        self.assertEqual([c["prova"] for c in intere], ["orario"])

    def test_proseguimento_dichiarato_dalla_fonte(self):
        def corse(tipo):
            return pronte(crea(self.dir.name, "at", [("a", "101", self.PEZZO_A), ("b", "77", self.PEZZO_B)], prosegue=[("a", "b", tipo)]))
        intere = analisi.ricuci(corse(4))
        self.assertEqual([c["prova"] for c in intere], ["dichiarato"])
        self.assertIn(("Torino", "Bruxelles"), {x[:2] for x in analisi.coppie_di(intere[0])})
        self.assertEqual(analisi.ricuci(corse(1)), [])  # una coincidenza garantita e' comunque un cambio

    def test_stesso_treno_in_due_fonti_conta_una_volta_anche_con_fusi_diversi(self):
        corse = self.due([("PA", "10:00:00", "10:00:00", 1, 1), ("LO", "12:20:00", "12:20:00", 1, 1)],
                         [("PA", "9:00:00", "9:00:00", 1, 1), ("LO", "11:20:00", "11:20:00", 1, 1)], fuso="Europe/London")
        treni = analisi.raccogli(corse)["Paris", "London"]
        self.assertEqual(len(treni), 1)
        self.assertEqual(next(iter(treni.values()))[0], 140)


if __name__ == "__main__":
    unittest.main()
