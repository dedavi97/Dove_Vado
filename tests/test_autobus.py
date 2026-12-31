"""Test dello scanner degli autobus. Nessuno usa la rete."""
import unittest
from unittest import mock

from scanner import RADICE
from scanner import __main__ as principale
from scanner.autobus import costruisci as autobus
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

    def file(self, *corse, tipo=3, **k):
        self.avvisi = []
        estratti = {"eu": crea(self.cartella, "eu", [(str(i), "", passi) for i, passi in enumerate(corse)], tipo=tipo, tipi=autobus.TIPI, **k)}
        return autobus.costruisci(estratti, [fonte("eu", "EU")], self.geonames, VOLI, INIZIO, OGGI, {}, self.avvisi)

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
                     ("Dublin", "Cork"), ("Belgrade", "Istanbul"), ("Madrid", "Lisbon")):
            self.assertTrue(self.meta(a, b) and self.meta(b, a), f"{a}-{b}")

    def test_niente_tratte_interne_vietate(self):
        self.assertIsNone(self.meta("Berne", "Zurich"))
        self.assertIsNone(self.meta("Belgrade", "Nis"))

    def test_ogni_citta_ha_gli_abitanti_o_un_aeroporto(self):
        senza = [c for c, v in self.dati["citta"].items() if not v["abitanti"] and c[0] not in "xa"]
        self.assertEqual(senza, [])


if __name__ == "__main__":
    unittest.main()
