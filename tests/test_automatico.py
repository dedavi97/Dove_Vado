"""L'aggiornamento senza domande: cosa si pubblica e cosa resta com'era."""
import contextlib
import copy
import io
import tempfile
import unittest
from datetime import date
from pathlib import Path
from unittest import mock

from scanner import __main__ as principale
from scanner import automatico
from scanner.treni import scarica

OGGI = date(2027, 1, 4)


def voli(rotte=1000, completi=100, paese="IT", frequenze=True):
    aeroporti = {f"A{i:02}": {"paese": paese, "settimana_completa": i < completi} for i in range(100)}
    return {"aeroporti": aeroporti, "aggiornato": "2026-12-28", "citta": {"g1": {}},
            "rotte": [{"da": f"A{i % 100:02}", "a": f"X{i}", "stato": "attiva", "compagnie": [{"iata": "FR", "voli_sett": 3 if frequenze else None}]}
                      for i in range(rotte)]}


def terra(**paesi):
    return {"copertura": {p: "buona" for p in paesi}, "citta": {p: {"paese": p} for p in paesi}, "mete": {p: [["x"]] * n for p, n in paesi.items()}}


class TestSoglie(unittest.TestCase):
    def test_un_cambio_normale_passa(self):
        self.assertEqual(automatico.motivi_voli(voli(), voli(rotte=930, completi=80)), [])
        self.assertEqual(automatico.motivi_terra(terra(IT=1000), terra(IT=930)), [])
        self.assertEqual(automatico.motivi_terra(None, terra(IT=5)), [])

    def test_un_calo_forte_si_ferma(self):
        self.assertIn("-20%", automatico.motivi_voli(voli(), voli(rotte=800))[0])
        self.assertIn("da 1000 a 890", automatico.motivi_terra(terra(IT=1000), terra(IT=890))[0])

    def test_natale_2026(self):
        self.assertIn("mancano delle giornate", automatico.motivi_voli(voli(completi=42), voli(completi=3))[0])

    def test_senza_omaxim_i_voli_restano(self):
        self.assertIn("omaxim", automatico.motivi_voli(voli(), voli(frequenze=False))[0])

    def test_un_paese_solo_che_sparisce(self):
        prima = terra(IT=5000, GR=200, MT=20)
        self.assertEqual(automatico.motivi_terra(prima, terra(IT=5000, GR=0, MT=20)), ["GR scende da 200 a 0"])
        self.assertEqual(automatico.motivi_terra(prima, terra(IT=5000, GR=200)), [], "venti collegamenti sono troppo pochi per dirlo")


class TestAutomatico(unittest.TestCase):
    def esegui(self, nuovi_voli, nuovi_terra, prova=None, avvisi=()):
        scritti, vecchi = [], terra(IT=1000)
        finti = {n: (Path(n), "tipo", lambda contenuto, p: scritti.append(p.name)) for n in ("Treni", "Autobus", "Traghetti")}
        prepara = mock.Mock(side_effect=nuovi_voli) if isinstance(nuovi_voli, Exception) else mock.Mock(return_value=(nuovi_voli, list(avvisi)))
        with mock.patch.multiple(principale, TERRA=finti, prepara=prepara, riepilogo=lambda *a: "", scrivi=lambda c, p: scritti.append(p.name),
                                 aggiorna_treni=lambda d, s, o, nome: copy.deepcopy(nuovi_terra[nome]), pubblica=mock.DEFAULT) as m, \
                mock.patch.object(principale.file_treni, "leggi", return_value=vecchi), mock.patch.dict("os.environ", {"GITHUB_ACTIONS": ""}), \
                contextlib.redirect_stdout(io.StringIO()) as uscita:
            m["pubblica"].return_value = (True, "Pubblicato.")
            esito = principale.automatico(voli(), None, OGGI, {}, prova)
        return esito, scritti, m["pubblica"], uscita.getvalue()

    def test_tutto_bene(self):
        buoni = {n: terra(IT=1000) for n in ("Treni", "Autobus", "Traghetti")}
        esito, scritti, pubblica, _ = self.esegui(voli(), buoni)
        self.assertEqual((esito, scritti), (0, ["dove_vado.json", "Treni", "Autobus", "Traghetti"]))
        pubblica.assert_called_once()
        esito, _, pubblica, _ = self.esegui(voli(), buoni, Path("prova"))
        self.assertEqual(esito, 0)
        pubblica.assert_not_called()

    def test_chi_cala_resta_e_gli_altri_si_aggiornano(self):
        esito, scritti, _, testo = self.esegui(voli(), {"Treni": terra(IT=100), "Autobus": terra(IT=1000), "Traghetti": None})
        self.assertEqual((esito, scritti), (2, ["dove_vado.json", "Autobus"]))
        self.assertIn("Treni: NON aggiornati", testo)

    def test_se_manca_wikipedia_si_dice(self):
        buoni = {n: terra(IT=1000) for n in ("Treni", "Autobus", "Traghetti")}
        for avviso, atteso in (("Wikipedia non risponde (429): uso la copia del 2026-12-28.", 0), ("Wikipedia non disponibile (429): ...", 2)):
            esito, scritti, _, testo = self.esegui(voli(), buoni, avvisi=[avviso])
            self.assertEqual((esito, len(scritti)), (atteso, 4))
            self.assertIn(avviso, testo)

    def test_se_non_va_niente_non_pubblica(self):
        esito, scritti, pubblica, _ = self.esegui(OSError("rete"), {"Treni": None, "Autobus": None, "Traghetti": None})
        self.assertEqual((esito, scritti), (2, []))
        pubblica.assert_not_called()


class TestServerFermo(unittest.TestCase):
    def test_dopo_tre_errori_si_usano_le_copie(self):
        fonti = [{"id": f"f{i}", "nome": f"Fonte {i}", "url": f"https://fermo.example/{i}.zip"} for i in range(6)]
        with tempfile.TemporaryDirectory() as c, mock.patch.object(scarica, "scarica", return_value=(None, "errore")) as chiamate:
            (Path(c) / "f4.zip").write_bytes(b"")
            avvisi = []
            scarica.scarica_tutto(fonti, Path(c), OGGI, avvisi)
        self.assertEqual(chiamate.call_count, 3)
        self.assertIn("per altre 3 fonti", avvisi[-1])
        self.assertIn("non c'e' per Fonte 3, Fonte 5", avvisi[-1])


if __name__ == "__main__":
    unittest.main()
