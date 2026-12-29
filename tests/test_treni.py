"""Test del file dei treni: luoghi, durate, contenuto, differenze, scaricamento. Nessuno usa la rete."""
import json
import tempfile
import unittest
import urllib.error
import zipfile
from datetime import date
from email.message import Message
from pathlib import Path
from unittest import mock

from scanner import RADICE
from scanner import __main__ as principale
from scanner.dati_file import leggi as leggi_voli
from scanner.treni import costruisci as treni
from scanner.treni import scarica
from scanner.treni.differenze import riepilogo
from scanner.treni.file_treni import in_testo, leggi, scrivi, valida
from scanner.treni.luoghi import Luoghi
from tests.test_citta import aeroporto, riga_geonames
from tests.test_orari_treni import crea

OGGI = date(2026, 12, 29)
INIZIO = date(2027, 1, 11)
GEONAMES = "\n".join([
    riga_geonames(1, "Torino", "", 45.07, 7.69, "IT", 870000), riga_geonames(2, "Paris", "", 48.85, 2.35, "FR", 2100000),
    riga_geonames(3, "Lyon", "", 45.76, 4.84, "FR", 520000), riga_geonames(4, "London", "", 51.51, -0.13, "GB", 8900000),
    riga_geonames(5, "Brussels", "", 50.85, 4.35, "BE", 1000000), riga_geonames(6, "Montreuil", "", 48.86, 2.44, "FR", 110000),
])
AEROPORTI = {"TRN": aeroporto("Turin", "IT", 45.20, 7.65), "CDG": aeroporto("Paris", "FR", 49.01, 2.55),
             "KIR": aeroporto("Kerry", "IE", 52.18, -9.52)}
VOLI = {"aeroporti": AEROPORTI, "citta": {
    "g1": {"nome": "Turin", "paese": "IT", "lat": 45.07, "lon": 7.69, "aeroporti": ["TRN"]},
    "g2": {"nome": "Paris", "paese": "FR", "lat": 48.85, "lon": 2.35, "aeroporti": ["CDG"]},
    "aKIR": {"nome": "Kerry", "paese": "IE", "lat": 52.18, "lon": -9.52, "aeroporti": ["KIR"]}}}
PASSI = [("TO", "8:00:00", "8:00:00", 1, 1), ("LY", "12:00:00", "12:05:00", 1, 1), ("PA", "14:00:00", "14:00:00", 1, 1)]


def fonte(ident, paese):
    return {"id": ident, "paese": paese, "nome": f"Fonte {ident}", "url": "https://api.transitous.org/x.zip",
            "pagina": "https://example.com/", "licenza": "CC0", "registrazione": "no"}


class ConCartella(unittest.TestCase):
    def setUp(self):
        cartella = tempfile.TemporaryDirectory()
        self.addCleanup(cartella.cleanup)
        self.cartella = Path(cartella.name)
        self.geonames = self.cartella / "cities15000.zip"
        with zipfile.ZipFile(self.geonames, "w") as z:
            z.writestr("cities15000.txt", GEONAMES)

    def file_treni(self, corse=(("t", "9001", PASSI),), oggi=OGGI, **k):
        self.avvisi = []
        estratti = {"fr": crea(self.cartella, "fr", corse, **k)}
        return treni.costruisci(estratti, [fonte("fr", "FR")], self.geonames, VOLI, INIZIO, oggi, {"fr": "2026-12-29"}, self.avvisi)


class TestLuoghi(ConCartella):
    def dove(self, lat, lon, nome="X"):
        self.luoghi = getattr(self, "luoghi", None) or Luoghi(self.geonames, VOLI)
        return self.luoghi.di_stazione(nome, lat, lon, "FR")

    def test_stazioni_della_stessa_citta(self):
        self.assertEqual(self.dove(48.88, 2.355), "g2")  # Gare du Nord
        self.assertEqual(self.dove(48.844, 2.374), "g2")  # Gare de Lyon
        self.assertEqual(self.dove(48.86, 2.44), "g2")  # un comune attaccato non fa citta' a parte

    def test_la_stazione_dell_aeroporto_e_un_luogo_a_parte(self):
        self.assertEqual(self.dove(49.004, 2.571), "xCDG")
        self.assertEqual(self.luoghi.voci["xCDG"]["aeroporto"], "CDG")
        self.assertTrue(self.luoghi.da_mostrare("xCDG"))

    def test_centro_piccolo_con_aeroporto_si_tiene_senza_no(self):
        self.assertEqual(self.dove(52.17, -9.55), "aKIR")
        paesino = self.dove(47.0, 3.0)
        self.assertEqual(self.dove(47.005, 3.005), paesino)  # stesso paese, coordinate un po' diverse
        self.assertTrue(self.luoghi.da_mostrare("aKIR"))
        self.assertFalse(self.luoghi.da_mostrare(paesino))


class TestDurate(unittest.TestCase):
    def test_piu_veloce_e_piu_frequente(self):
        self.assertEqual(treni.durate([(180, 28, 500), (223, 28, 520), (225, 28, 520), (300, 5, 540)]), (180, 223, 500))

    def test_un_treno_raro_non_decide(self):
        self.assertEqual(treni.durate([(100, 1, 200), (120, 28, 200)])[:2], (120, 120))
        self.assertEqual(treni.durate([(100, 1, 200)]), (100, 100, 200))  # ma se c'e' solo quello vale

    def test_velocita_impossibile_scartata(self):
        self.assertEqual(treni.durate([(3, 28, 61), (45, 28, 61)]), (45, 45, 61))
        self.assertEqual(treni.durate([(3, 28, 61)]), (None, None, 61))

    def test_vuote_mai_zero(self):
        self.assertEqual(treni.durate([(None, 28, None)]), (None, None, None))


class TestContenuto(ConCartella):
    def test_file_completo(self):
        dati = self.file_treni()
        valida(dati)
        self.assertEqual({(a, r[0]): r[1:3] for a, m in dati["mete"].items() for r in m},
                         {("g1", "g2"): [360, 360], ("g1", "g3"): [240, 240], ("g3", "g2"): [115, 115]})
        self.assertEqual(dati["fonti"][0]["tramite"]["nome"], "Transitous")
        self.assertEqual(dati["fonti"][0]["licenza"], "CC0")
        self.assertEqual(dati["aziende"], ["Prova"])
        self.assertEqual((dati["copertura"]["FR"], dati["copertura"]["IT"]), ("buona", "assente"))
        self.assertNotIn("8:00", in_testo(dati))  # gli orari non escono mai

    def test_si_scrive_e_si_rilegge(self):
        dati, percorso = self.file_treni(), self.cartella / "treni.json"
        self.assertIsNone(leggi(percorso))
        scrivi(dati, percorso)
        self.assertEqual(leggi(percorso), dati)

    def test_file_sbagliati_rifiutati(self):
        for cambia in (lambda d: d.update(tipo="x"), lambda d: d.update(versione_formato=9), lambda d: d.pop("citta"),
                       lambda d: d["mete"]["g1"][0].__setitem__(1, 0), lambda d: d["mete"]["g1"][0].__setitem__(0, "zz"),
                       lambda d: d["mete"]["g1"][0].__setitem__(5, [])):
            dati = self.file_treni()
            cambia(dati)
            with self.assertRaises(ValueError):
                valida(dati)

    def test_orario_in_scadenza_segnalato(self):
        self.file_treni()
        self.assertEqual(self.avvisi, [])
        self.file_treni(oggi=date(2027, 12, 1))
        self.assertIn("finisce il 2027-12-11", self.avvisi[0])

    def test_differenze(self):
        prima = self.file_treni()
        self.assertIn("Primo file", riepilogo(None, prima, []))
        dopo = self.file_treni([("t", "9001", PASSI[:2])])
        testo = riepilogo(prima, dopo, ["prova"])
        self.assertIn("0 collegamenti nuovi, 2 spariti", testo)
        self.assertIn("ATTENZIONE: Fonte fr scende da 3 collegamenti a 1", testo)
        self.assertIn("AVVISO: prova", testo)

    def test_il_periodo_salta_le_feste(self):
        for oggi, atteso in (("2026-12-29", "2027-01-11"), ("2026-11-10", "2026-11-16"), ("2027-06-01", "2027-06-07")):
            self.assertEqual(treni.periodo_di_prova(date.fromisoformat(oggi)).isoformat(), atteso)


class TestScarica(ConCartella):
    def risposta(self, contenuto):
        r = mock.MagicMock()
        r.__enter__.return_value = r
        r.headers = Message()
        r.headers["ETag"] = '"abc"'
        r.read.side_effect = [contenuto, b""]
        return r

    def prova(self, oggi=OGGI, **risposta):
        with mock.patch("urllib.request.urlopen", **risposta) as finta:
            esito = scarica.scarica(fonte("fr", "FR"), self.cartella, oggi)
        return esito, finta

    def test_scarica_poi_chiede_solo_le_novita(self):
        (messaggio, avviso), _ = self.prova(return_value=self.risposta(self.geonames.read_bytes()))
        self.assertIsNone(avviso, messaggio)
        esito, finta = self.prova()
        self.assertEqual((esito, finta.called), ((None, None), False))  # gia' scaricato oggi
        cambiato = urllib.error.HTTPError("u", 304, "Not Modified", None, None)
        (messaggio, avviso), finta = self.prova(date(2027, 1, 5), side_effect=cambiato)
        self.assertIn("non e' cambiato", messaggio)
        self.assertEqual(finta.call_args[0][0].get_header("If-none-match"), '"abc"')

    def test_guasto_o_risposta_sbagliata_tengono_la_copia(self):
        copia = self.cartella / "fr.zip"
        copia.write_bytes(b"vecchia")
        for guasto in ({"side_effect": urllib.error.URLError("giu'")}, {"return_value": self.risposta(b"<html>")}):
            (_, avviso), _ = self.prova(**guasto)
            self.assertIn("uso la copia", avviso)
            self.assertEqual(copia.read_bytes(), b"vecchia")


class TestFlusso(ConCartella):
    def test_fonte_mancante_o_rovinata_non_ferma_le_altre(self):
        crea(self.cartella, "buona", [("t", "9001", PASSI)])
        with zipfile.ZipFile(self.cartella / "rotta.zip", "w") as z:
            z.writestr("a.txt", "nulla")
        fonti = [fonte("buona", "FR"), fonte("rotta", "IT"), fonte("manca", "ES")]
        with mock.patch.object(treni, "leggi_fonti", return_value=fonti), mock.patch("builtins.print"):
            dati, avvisi = principale.prepara_treni(self.cartella, self.geonames, VOLI, OGGI, scarica=lambda *a: None)
        self.assertEqual([f["id"] for f in dati["fonti"]], ["buona"])
        self.assertTrue(any("rotta" in a for a in avvisi) and any("Fonte manca" in a for a in avvisi))

    def test_senza_conferma_non_scrive(self):
        percorso = self.cartella / "treni.json"
        with mock.patch("builtins.input", return_value="n"), mock.patch("builtins.print"):
            self.assertEqual(principale._chiedi_e_pubblica({percorso: (scrivi, self.file_treni())}, OGGI), 0)
        self.assertFalse(percorso.exists())


class TestFileVero(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.dati = leggi(RADICE / "dati" / "treni.json")
        cls.id = {}
        for c, v in sorted(cls.dati["citta"].items(), key=lambda x: x[1]["abitanti"] or 0):
            cls.id[v["nome"]] = c

    def meta(self, da, a):
        return next((r for r in self.dati["mete"][self.id[da]] if r[0] == self.id[a]), None)

    def test_i_collegamenti_di_controllo(self):
        for a, b in (("Turin", "Paris"), ("Turin", "Rome"), ("Turin", "Naples"), ("Milan", "Zurich"), ("Venice", "Vienna"),
                     ("Verona", "Munich"), ("Paris", "Brussels"), ("Paris", "London"), ("Brussels", "Amsterdam"),
                     ("Paris", "Barcelona"), ("Berlin", "Prague"), ("Vienna", "Budapest"), ("Rome", "Vienna"),
                     ("Budapest", "Bucharest")):
            self.assertTrue(self.meta(a, b) and self.meta(b, a), f"{a}-{b}")
        self.assertIsNone(self.meta("Madrid", "Lisbon"))

    def test_le_citta_sono_quelle_dei_voli(self):
        voli = leggi_voli(RADICE / "dati" / "dove_volo.json")["citta"]
        comuni = voli.keys() & self.dati["citta"].keys()
        self.assertGreater(len(comuni), 250)
        self.assertTrue(all(voli[c]["nome"] == self.dati["citta"][c]["nome"] for c in comuni))

    def test_citta_accanto_a_un_aeroporto_anche_con_soli_regionali(self):
        self.assertTrue(self.meta("Gallarate", "Milan") and self.meta("Milan", "Gallarate"))

    def test_solo_citta_dell_area(self):
        self.assertFalse({c["nome"] for c in self.dati["citta"].values()} & {"Tehran", "Tabriz"})

    def test_mai_piu_frequente_sotto_la_piu_veloce(self):
        self.assertTrue(all(r[1] <= r[2] for m in self.dati["mete"].values() for r in m if r[1]))


if __name__ == "__main__":
    unittest.main()
