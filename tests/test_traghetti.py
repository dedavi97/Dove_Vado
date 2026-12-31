"""Test dello scanner dei traghetti. Nessuno usa la rete."""
import unittest
from datetime import date, timedelta
from unittest import mock

from scanner import RADICE
from scanner import __main__ as principale
from scanner.traghetti import costruisci as traghetti
from scanner.treni.differenze import riepilogo
from scanner.treni.file_treni import TIPO_TRAGHETTI, leggi, scrivi, valida
from tests.test_citta import riga_geonames
from tests.test_orari_treni import crea
from tests.test_treni import GEONAMES, INIZIO, OGGI, VOLI, ConCartella, fonte

# Stazioni finte dei test: LO Londra, PA Parigi, TO Torino. Qui fanno da porti.
NAVE = [("LO", "8:00:00", "8:00:00", 1, 1), ("PA", "20:00:00", "20:00:00", 1, 1)]
RITORNO = [("PA", "8:00:00", "8:00:00", 1, 1), ("LO", "20:00:00", "20:00:00", 1, 1)]
PORTO = {"nome": "Porto finto", "paese": "IE", "lat": 53.0, "lon": -6.0, "id": "p-finto"}


def nota(**k):
    return {"id": "osm", "paese": "EU", "nome": "Nota", "pagina": "https://example.com/", "licenza": "ODbL",
            "controllata": OGGI.isoformat(), "linee": [{"tra": ["g4", "g2"], "aziende": ["Altra"], "durata": 600, **k}]}


class TestContenuto(ConCartella):
    def setUp(self):
        with mock.patch("tests.test_treni.GEONAMES", GEONAMES + "\n" + riga_geonames(7, "Mariehamn", "", 60.1, 19.94, "AX", 16000)):
            super().setUp()

    def file(self, adesso=(NAVE,), estate=(), note=(), porti=(PORTO,), tipo=1000, extra=None):
        self.avvisi = []

        def estratti(corse, nome):
            return {"eu": crea(self.cartella, nome, [(str(i), "", p) for i, p in enumerate(corse)], tipo=tipo, tipi=traghetti.TIPI)
                    | {"id": "eu"}} if corse else {}
        return traghetti.costruisci(estratti(adesso, "a"), estratti(estate, "b"), [{**fonte("eu", "EU"), **(extra or {})}], self.geonames, VOLI,
                                    INIZIO, OGGI, {}, self.avvisi, note, porti)

    def riga(self, dati, da="g4", a="g2"):
        return next((r for r in dati["mete"].get(da, ()) if r[0] == a), None)

    def test_linea_con_orario(self):
        dati = self.file()
        valida(dati, TIPO_TRAGHETTI)
        self.assertEqual(self.riga(dati)[6:], [28, 0])
        self.assertIsNone(self.riga(dati, "g2", "g4"))
        self.assertEqual(self.file(tipo=3)["mete"], {})  # un autobus non e' un traghetto

    def test_linea_solo_estiva(self):
        dati = self.file(estate=(NAVE, RITORNO))
        valida(dati, TIPO_TRAGHETTI)
        self.assertEqual(self.riga(dati)[6:], [28, 0])
        self.assertEqual(self.riga(dati, "g2", "g4")[6:], [None, 1])

    def test_linee_senza_orario(self):
        dati = self.file(adesso=(), note=[nota()])
        valida(dati, TIPO_TRAGHETTI)
        self.assertEqual((self.riga(dati)[1], self.riga(dati)[6:]), (600, [None, 0]))
        self.assertTrue(self.riga(dati, "g2", "g4"))
        self.assertEqual(self.riga(self.file(adesso=(), note=[nota(estiva=True)]))[7], 1)
        # Dove l'orario c'e' gia' restano durata e giorni, e si aggiunge la compagnia.
        gia = self.file(note=[nota()])
        self.assertEqual((self.riga(gia)[1], self.riga(gia)[6], [gia["aziende"][i] for i in self.riga(gia)[4]]),
                         (self.riga(self.file())[1], 28, ["Prova", "Altra"]))
        # Vista solo a luglio in un file, ma nota tutto l'anno: non e' estiva.
        self.assertEqual(self.riga(self.file(adesso=(), estate=(NAVE,), note=[nota()]))[7], 0)
        self.file(note=[{**nota(), "controllata": (OGGI - timedelta(500)).isoformat()}])
        self.assertIn("da ricontrollare", self.avvisi[0])

    def test_file_con_la_sola_andata(self):
        dati = self.file(extra={"solo_andata": ["Prova"]})
        valida(dati, TIPO_TRAGHETTI)
        self.assertEqual((self.riga(dati)[6], self.riga(dati, "g2", "g4")[1], self.riga(dati, "g2", "g4")[6:]), (28, None, [None, 0]))

    def test_porti(self):
        porti = traghetti.Porti(traghetti.Luoghi(self.geonames, VOLI), [PORTO, {**PORTO, "id": None, "lat": 49.3, "lon": -0.2, "citta": "g2"}])
        self.assertEqual(porti.di(53.01, -6.0), "p-finto")
        self.assertEqual(porti.di(49.3, -0.21), "g2")  # venduto con un'altra citta'
        self.assertEqual(porti.di(51.5, -0.1), "g4")
        self.assertEqual(porti.di(52.2, -9.5), "aKIR")  # isola con un aeroporto
        self.assertIsNone(porti.di(55.0, -20.0))
        self.assertEqual(porti.luoghi.voci["g7"]["paese"], "FI")  # le Aland

    def test_distanza_minima(self):
        vicino, estero = {**PORTO, "id": "p-b", "lat": 53.2}, {**PORTO, "id": "p-c", "lat": 53.2, "paese": "GB"}
        porti = traghetti.Porti(traghetti.Luoghi(self.geonames, VOLI), [PORTO, vicino, estero])
        self.assertFalse(porti.conta("p-finto", "p-b"))
        self.assertTrue(porti.conta("p-finto", "p-c"))
        porti.luoghi.voci["p-c"]["paese"] = "MA"
        self.assertFalse(porti.conta("p-finto", "p-c"))

    def test_luglio(self):
        self.assertEqual(traghetti.primo_lunedi_di_luglio(2027), date(2027, 7, 5))
        for anno in range(2024, 2032):
            giorno = traghetti.primo_lunedi_di_luglio(anno)
            self.assertEqual((giorno.weekday(), giorno.month, giorno.day < 8), (0, 7, True))

    def test_estate_scorsa_per_chi_non_pubblica_avanti(self):
        chiesti = []

        def estrai(cartella, fonti, inizio, avvisi, tipi, estensione, dove):
            chiesti.append((inizio.year, [f["id"] for f in fonti]))
            return {f["id"]: {"corse": [1], "inizio": inizio.isoformat() if inizio.year == f["anno"] else "2027-02-01"} for f in fonti}
        with mock.patch.object(traghetti, "estrai_tutto", estrai):
            trovati = traghetti.estrai_estate(self.cartella, [{"id": "a", "anno": 2027}, {"id": "b", "anno": 2026}, {"id": "c", "anno": 0}],
                                              date(2026, 12, 31))
        self.assertEqual(chiesti, [(2027, ["a", "b", "c"]), (2026, ["b", "c"])])
        self.assertEqual(set(trovati), {"a", "b"})

    def test_formato(self):
        dati, percorso = self.file(), self.cartella / "traghetti.json"
        self.assertRaises(ValueError, scrivi, dati, percorso)
        principale.scrivi_traghetti(dati, percorso)
        self.assertEqual(leggi(percorso, TIPO_TRAGHETTI), dati)
        self.riga(dati)[7] = 1  # solo d'estate, ma con i giorni d'inverno
        self.assertRaises(ValueError, valida, dati, TIPO_TRAGHETTI)
        self.assertTrue(riepilogo(None, dati, []).startswith("Traghetti:"))


class TestFonti(unittest.TestCase):
    def test_fonti_complete(self):
        for f in traghetti.leggi_fonti():
            self.assertTrue(f["licenza"] and f["url"] and f["pagina"] and f["paese"], f["id"])

    def test_i_porti_non_si_sovrappongono(self):
        codici = {p["id"]: p["nome"] for p in traghetti.leggi_porti() if "id" in p}
        self.assertTrue(all(c.startswith("p-") for c in codici))
        for n in traghetti.leggi_linee_note():
            for linea in n["linee"]:
                self.assertNotEqual(*linea["tra"])
                self.assertTrue(all(c in codici for c in linea["tra"] if c.startswith("p-")), linea["nome"])


class TestFileVero(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dati = leggi(RADICE / "dati" / "traghetti.json", TIPO_TRAGHETTI)
        cls.id = {v["nome"]: c for c, v in cls.dati["citta"].items()}

    def meta(self, da, a):
        return next((r for r in self.dati["mete"][self.id[da]] if r[0] == self.id[a]), None)

    def test_i_collegamenti_di_controllo(self):
        for a, b in (("Helsinki", "Tallinn"), ("Helsinki", "Stockholm"), ("Mariehamn", "Turku"), ("Calais", "Dover"), ("Holyhead", "Dublin"),
                     ("Bari", "Durrës"), ("Ancona", "Split"), ("Genoa", "Olbia"), ("Naples", "Palermo"), ("Piraeus", "Heraklion"),
                     ("Barcelona", "Palma de Mallorca"), ("Kiel", "Oslo"), ("Nynäshamn", "Visby"), ("Bastia", "Nice"), ("Pozzallo", "Valletta"),
                     ("Hirtshals", "Tórshavn"), ("Santander", "Portsmouth"), ("Bergen", "Trondheim"), ("Rhodes", "Marmaris")):
            self.assertTrue(self.meta(a, b) and self.meta(b, a), f"{a}-{b}")

    def test_tre_compagnie_tra_helsinki_e_tallinn(self):
        nomi = [self.dati["aziende"][i] for i in self.meta("Helsinki", "Tallinn")[4]]
        self.assertEqual(set(nomi), {"Tallink Silja", "Viking Line", "Eckerö Line"})

    def test_le_estive(self):
        self.assertEqual(self.meta("Ancona", "Zadar")[7], 1)
        self.assertEqual(self.meta("Bastia", "Nice")[7], 0)


if __name__ == "__main__":
    unittest.main()
