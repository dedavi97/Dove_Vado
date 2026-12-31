"""Test dello scanner degli autobus. Nessuno usa la rete."""
import json
import unittest
from datetime import date, timedelta
from unittest import mock

from scanner import RADICE
from scanner import __main__ as principale
from scanner.autobus import costruisci as autobus
from scanner.treni import leggi_gtfs
from scanner.treni.costruisci import estrai_tutto
from scanner.treni.differenze import riepilogo
from scanner.treni.file_treni import TIPO_AUTOBUS, leggi, scrivi, valida
from tests.test_citta import riga_geonames
from tests.test_orari_treni import crea
from tests.test_treni import GEONAMES, INIZIO, OGGI, VOLI, ConCartella, fonte

LONDRA_PARIGI = [("BI", "6:00:00", "6:00:00", 1, 1), ("LO", "8:30:00", "8:30:00", 1, 1), ("LY", "20:00:00", "20:00:00", 1, 1),
                 ("PA", "26:00:00", "26:00:00", 1, 1)]


class TestContenuto(ConCartella):
    def setUp(self):
        with mock.patch("tests.test_treni.GEONAMES", GEONAMES + "\n" + riga_geonames(7, "Birmingham", "", 52.48, -1.89, "GB", 1100000)):
            super().setUp()

    def file(self, *corse, tipo=3, note=(), extra=None, **k):
        self.avvisi = []
        estratti = {"eu": crea(self.cartella, "eu", [(str(i), "", passi) for i, passi in enumerate(corse)], tipo=tipo, tipi=autobus.TIPI, **k)}
        return autobus.costruisci(estratti, [{**fonte("eu", "EU"), **(extra or {})}], self.geonames, VOLI, INIZIO, OGGI, {}, self.avvisi, note)

    def coppie(self, dati):
        return {(da, r[0]) for da, mete in dati["mete"].items() for r in mete}

    def test_tratte_interne_di_una_corsa_internazionale(self):
        dati = self.file(LONDRA_PARIGI)
        valida(dati, TIPO_AUTOBUS)
        coppie = self.coppie(dati)
        self.assertIn(("g3", "g2"), coppie)  # Lione-Parigi, dentro l'Unione europea
        self.assertIn(("g7", "g2"), coppie)
        self.assertNotIn(("g7", "g4"), coppie)  # Birmingham-Londra, fuori

    def test_una_corsa_tutta_interna_vale_ovunque(self):
        self.assertIn(("g7", "g4"), self.coppie(self.file(LONDRA_PARIGI[:2])))

    def test_treni_e_corse_brevi_restano_fuori(self):
        self.assertEqual(self.file(LONDRA_PARIGI, tipo=2)["mete"], {})
        with mock.patch.object(autobus, "CORSA_MINIMA", 5000):
            self.assertEqual(self.file(LONDRA_PARIGI)["mete"], {})

    def test_orario_di_una_settimana_lascia_vuoti_i_giorni(self):
        corto = self.file(LONDRA_PARIGI, al="20261220")
        valida(corto, TIPO_AUTOBUS)
        self.assertEqual({r[6] for m in corto["mete"].values() for r in m}, {None})
        self.assertEqual({r[6] for m in self.file(LONDRA_PARIGI)["mete"].values() for r in m}, {28})

    def test_troppo_veloce_resta_senza_durata(self):
        dati = self.file([("LO", "8:00:00", "8:00:00", 1, 1), ("PA", "9:00:00", "9:00:00", 1, 1)])
        self.assertEqual(dati["mete"]["g4"][0][1:3], [None, None])

    def test_autobus_sostitutivi_fuori_e_nome_unico(self):
        self.assertEqual(self.file(LONDRA_PARIGI, extra={"escludi": "^Prova"})["mete"], {})
        self.assertEqual(self.file(LONDRA_PARIGI, extra={"azienda": "Una sola"})["aziende"], ["Una sola"])

    def test_linee_note(self):
        nota = {"id": "nota", "paese": "EE", "nome": "Nota", "azienda": "Lux", "pagina": "https://example.com/", "licenza": "CC0",
                "controllata": OGGI.isoformat(), "linee": [["g4", "g2"], ["g7", "g3"]]}
        dati = self.file(LONDRA_PARIGI[:2], note=[nota])
        valida(dati, TIPO_AUTOBUS)
        nuova = next(r for r in dati["mete"]["g3"] if r[0] == "g7")
        self.assertEqual((nuova[1], nuova[2], nuova[6]), (None, None, None))
        self.assertIn(("g2", "g4"), self.coppie(dati))
        self.assertEqual(self.avvisi, [])
        # Dove un orario c'e' gia', si aggiunge solo l'azienda.
        gia = self.file(LONDRA_PARIGI, note=[nota])
        riga = next(r for r in gia["mete"]["g4"] if r[0] == "g2")
        self.assertEqual(([gia["aziende"][i] for i in riga[4]], riga[6]), (["Prova", "Lux"], 28))
        self.file(LONDRA_PARIGI, note=[{**nota, "controllata": (OGGI - timedelta(400)).isoformat()}])
        self.assertIn("da ricontrollare", self.avvisi[0])

    def test_autobus_di_citta_scartati_in_lettura(self):
        crea(self.cartella, "eu", [("lunga", "", LONDRA_PARIGI), ("breve", "", LONDRA_PARIGI[:1] * 2)], tipo=3, tipi=autobus.TIPI)
        leggi_gtfs.leggi("eu", self.cartella / "eu.zip", self.cartella / "e.json", date(2027, 1, 11), autobus.TIPI, 50)
        letto = json.loads((self.cartella / "e.json").read_text(encoding="utf-8"))
        self.assertEqual((len(letto["corse"]), letto["estensione"]), (1, 50))

    def test_file_in_comune_con_i_treni(self):
        treni, bus, avvisi = self.cartella / "treni", self.cartella / "autobus", []
        treni.mkdir()
        crea(treni, "se", [("1", "", LONDRA_PARIGI)], tipo=3, tipi=autobus.TIPI)
        letti = estrai_tutto(bus, [{"id": "se", "nome": "Svezia", "da_treni": "se"}], INIZIO, avvisi, autobus.TIPI, 50)
        self.assertEqual((len(letti["se"]["corse"]), avvisi), (1, []))
        svezia = next(f for f in autobus.leggi_fonti() if f["id"] == "se")
        self.assertEqual((svezia["paese"], bool(svezia["licenza"] and svezia["url"])), ("SE", True))

    def test_non_si_confonde_con_i_treni(self):
        dati, percorso = self.file(LONDRA_PARIGI), self.cartella / "autobus.json"
        self.assertRaises(ValueError, scrivi, dati, percorso)
        principale.scrivi_autobus(dati, percorso)
        self.assertEqual(leggi(percorso, TIPO_AUTOBUS), dati)
        self.assertRaises(ValueError, leggi, percorso)
        self.assertTrue(riepilogo(None, dati, []).startswith("Autobus:"))


class TestFileVero(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dati = leggi(RADICE / "dati" / "autobus.json", TIPO_AUTOBUS)
        cls.id = {v["nome"]: c for c, v in sorted(cls.dati["citta"].items(), key=lambda x: x[1]["abitanti"] or 0)}

    def meta(self, da, a):
        return next((r for r in self.dati["mete"][self.id[da]] if r[0] == self.id[a]), None)

    def test_i_collegamenti_di_controllo(self):
        for a, b in (("Turin", "Milan"), ("Turin", "Paris"), ("Belgrade", "Budapest"), ("Istanbul", "Ankara"), ("Prague", "Vienna"),
                     ("Dublin", "Cork"), ("Belgrade", "Istanbul"), ("Madrid", "Lisbon"),
                     ("London", "Birmingham"), ("Helsinki", "Turku"), ("Oslo", "Bergen"), ("Budapest", "Eger"), ("Riga", "Daugavpils")):
            self.assertTrue(self.meta(a, b) and self.meta(b, a), f"{a}-{b}")

    def test_lux_express(self):
        for a, b in (("Tallinn", "Riga"), ("Riga", "Vilnius"), ("Tallinn", "Vilnius"), ("Tallinn", "Warsaw"), ("Vilnius", "Warsaw"), ("Tallinn", "Tartu")):
            for riga in (self.meta(a, b), self.meta(b, a)):
                self.assertIn("Lux Express", [self.dati["aziende"][i] for i in riga[4]], f"{a}-{b}")

    def test_niente_tratte_interne_vietate(self):
        self.assertIsNone(self.meta("Berne", "Zurich"))
        riga = self.meta("Belgrade", "Nis")  # la vende una linea interna serba, non FlixBus
        self.assertEqual([self.dati["aziende"][i] for i in riga[4]], ["Kavim Jedinstvo Vranje"])

    def test_ogni_citta_ha_gli_abitanti_o_un_aeroporto(self):
        senza = [c for c, v in self.dati["citta"].items() if not v["abitanti"] and c[0] not in "xa"]
        self.assertEqual(senza, [])


if __name__ == "__main__":
    unittest.main()
