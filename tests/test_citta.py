"""Test dei gruppi di aeroporti per citta': nessuno usa la rete."""
import json
import tempfile
import unittest
import zipfile
from datetime import date
from pathlib import Path
from unittest import mock

from scanner import RADICE
from scanner import __main__ as principale
from scanner.citta import aggiungi_citta, conserva, elenco_citta, leggi_correzioni, leggi_geonames, raggruppa
from scanner.dati_file import in_testo, leggi, scrivi, valida

OGGI = date(2026, 12, 29)


def aeroporto(citta, paese, lat, lon):
    return {"nome": f"Aeroporto {citta}", "citta": citta, "paese": paese, "lat": lat, "lon": lon,
            "settimana_dal": None, "settimana_completa": False}


AEROPORTI = {
    "MXP": aeroporto("Milan", "IT", 45.63, 8.72), "LIN": aeroporto("Milan", "IT", 45.45, 9.28),
    "BGY": aeroporto("Milan", "IT", 45.67, 9.70), "BSL": aeroporto("Basel, Switzerland/Mulhouse", "FR", 47.59, 7.53),
    "LMP": aeroporto("Lampedusa", "IT", 35.50, 12.62), "JKL": aeroporto("Kalymnos", "GR", 36.96, 26.94),
}


def riga_geonames(ident, nome, altri, lat, lon, paese, abitanti, codice="PPL"):
    r = [""] * 19
    r[0], r[1], r[2], r[3], r[4], r[5], r[7], r[8], r[14] = (
        str(ident), nome, nome, altri, str(lat), str(lon), codice, paese, str(abitanti))
    return "\t".join(r)


GEONAMES = "\n".join([
    riga_geonames(1, "Milan", "Milano,Mailand", 45.46, 9.19, "IT", 1300000),
    riga_geonames(2, "Bergamo", "Bergame", 45.70, 9.67, "IT", 120000),
    riga_geonames(3, "Basel", "Basilea", 47.56, 7.57, "CH", 170000),
    riga_geonames(4, "Milan", "", 45.60, 8.80, "IT", 900000, "PPLX"),  # un quartiere non conta
    riga_geonames(5, "Turgutreis", "", 37.00, 27.26, "TR", 20000),
    riga_geonames(6, "Lampedusa", "", 60.0, 30.0, "RU", 50000),  # stesso nome, ma lontanissima
])


class ConGeonames(unittest.TestCase):
    def setUp(self):
        cartella = tempfile.TemporaryDirectory()
        self.addCleanup(cartella.cleanup)
        self.cartella = Path(cartella.name)
        self.zip = self.cartella / "cities15000.zip"
        with zipfile.ZipFile(self.zip, "w") as z:
            z.writestr("cities15000.txt", GEONAMES)

    def gruppi(self, correzioni=None, aeroporti=AEROPORTI):
        self.avvisi = []
        return raggruppa(aeroporti, leggi_geonames(self.zip), correzioni or {}, self.avvisi)

    def correzioni(self, aeroporti, **altro):
        percorso = self.cartella / "correzioni_citta.json"
        percorso.write_text(json.dumps({"tipo": "dove_volo_correzioni_citta", "versione_formato": 1,
                                        "aeroporti": aeroporti, **altro}), encoding="utf-8")
        return percorso


class TestGruppi(ConGeonames):
    def test_stesso_nome_stessa_citta(self):
        citta = self.gruppi()
        self.assertEqual(citta["g1"], {"nome": "Milan", "paese": "IT", "lat": 45.46, "lon": 9.19,
                                       "aeroporti": ["BGY", "LIN", "MXP"]})
        self.assertNotIn("g4", citta)

    def test_basilea_e_in_svizzera_anche_se_l_aeroporto_e_in_francia(self):
        self.assertEqual(self.gruppi()["g3"]["paese"], "CH")

    def test_senza_citta_grande_fa_citta_da_solo(self):
        citta = self.gruppi()
        self.assertEqual(citta["aLMP"]["lat"], 35.50)  # non la Lampedusa lontana
        self.assertEqual(citta["aJKL"]["nome"], "Kalymnos")  # non la citta' turca di fronte
        self.assertNotIn("g5", citta)

    def test_un_aeroporto_per_due_citta(self):
        citta = self.gruppi({"BGY": ["Bergamo", "Milano"]})
        self.assertEqual(citta["g2"]["aeroporti"], ["BGY"])
        self.assertEqual(citta["g1"]["aeroporti"], ["BGY", "LIN", "MXP"])
        self.assertEqual(citta["g1"]["nome"], "Milan")
        self.assertIn("BGY: Bergamo e Milan", elenco_citta({"aeroporti": AEROPORTI, "citta": citta}))

    def test_elenco_vuoto_vuol_dire_da_solo(self):
        self.assertEqual(self.gruppi({"BGY": []})["aBGY"]["aeroporti"], ["BGY"])

    def test_correzione_non_trovata_avvisa_e_usa_la_regola(self):
        citta = self.gruppi({"BGY": ["Bergmo"]})
        self.assertIn("BGY", citta["g1"]["aeroporti"])
        self.assertIn("Bergmo", self.avvisi[0])


class TestCorrezioni(ConGeonames):
    def test_file_assente_o_sbagliato(self):
        self.assertEqual(leggi_correzioni(self.cartella / "manca.json"), {})
        for guasto in ({"BGY": "Bergamo"}, {"BGY": [""]}, {"BGY": [3]}, []):
            with self.assertRaisesRegex(ValueError, "correzioni_citta.json"):
                leggi_correzioni(self.correzioni(guasto))
        with self.assertRaises(ValueError):
            leggi_correzioni(self.correzioni({}, versione_formato=2))

    def test_il_vero_file_si_legge(self):
        self.assertEqual(leggi_correzioni(RADICE / "dati" / "correzioni_citta.json")["BGY"], ["Bergamo", "Milano"])


class TestAggiornamento(ConGeonames):
    def dati(self, aeroporti=AEROPORTI):
        return {"tipo": "dove_volo_dati", "versione_formato": 1, "aggiornato": "2026-11-01", "compagnie": {}, "rotte": [],
                "fonti": [{"nome": "OurAirports"}], "aeroporti": dict(aeroporti)}

    def test_le_correzioni_sopravvivono_a_un_aggiornamento(self):
        percorso = self.correzioni({"BGY": ["Bergamo", "Milano"]})
        prima = percorso.read_bytes()
        file_dati = self.cartella / "dati.json"
        scrivi(self.dati(), file_dati)
        finto = mock.Mock(**{"geonames.return_value": self.zip})
        for _ in range(2):
            with mock.patch("builtins.print"):
                self.assertEqual(principale.rifai_citta(finto, file_dati, leggi_correzioni(percorso), OGGI), 0)
        dati = leggi(file_dati)
        self.assertEqual(dati["citta"]["g2"]["aeroporti"], ["BGY"])
        self.assertEqual([f["nome"] for f in dati["fonti"]], ["OurAirports", "GeoNames"])  # una volta sola
        self.assertEqual(percorso.read_bytes(), prima)

    def test_senza_geonames_restano_i_gruppi_di_prima(self):
        prima = self.gruppi({"BGY": ["Bergamo", "Milano"]})
        nuovi = {k: v for k, v in AEROPORTI.items() if k != "LIN"} | {"TRN": aeroporto("Turin", "IT", 45.2, 7.65)}
        dati, avvisi = self.dati(nuovi), []
        aggiungi_citta(dati, None, {}, prima, OGGI, avvisi)
        self.assertEqual(dati["citta"]["g1"]["aeroporti"], ["BGY", "MXP"])
        self.assertEqual(dati["citta"]["g2"]["aeroporti"], ["BGY"])
        self.assertEqual(dati["citta"]["aTRN"]["nome"], "Turin")
        valida(dati)

    def test_prima_volta_senza_geonames(self):
        self.assertEqual(conserva({"LMP": AEROPORTI["LMP"]}, None)["aLMP"]["aeroporti"], ["LMP"])

    def test_formato(self):
        dati = {**self.dati(), "citta": self.gruppi()}
        self.assertEqual(json.loads(in_testo(dati)), dati)
        self.assertEqual(json.loads(in_testo(self.dati())), self.dati())  # un file di prima resta valido
        del dati["citta"]["g1"]
        with self.assertRaisesRegex(ValueError, "non coincidono"):
            valida(dati)


if __name__ == "__main__":
    unittest.main()
