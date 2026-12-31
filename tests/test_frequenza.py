"""Test della frequenza: contano solo i giorni che la fonte copre davvero."""
import unittest

from scanner.treni.frequenza import giorni_coperti, giorni_su_28

TUTTI = (1 << 28) - 1
DUE = (1 << 14) - 1
LUN_VEN = sum(1 << i for i in range(28) if i % 7 in (0, 4))


class TestFrequenza(unittest.TestCase):
    def test_file_che_finisce_a_meta(self):
        e = {"corse": [["l", "", DUE, [], ""]] * 20 + [["l", "", TUTTI, [], ""]]}
        self.assertEqual(giorni_coperti(e), DUE)
        self.assertEqual(giorni_su_28([(DUE, {"renfe"})], {"renfe": DUE}), 28)
        self.assertEqual(giorni_su_28([(DUE & LUN_VEN, {"renfe"})], {"renfe": DUE}), 8)

    def test_fonte_completa_conta_i_giorni_veri(self):
        self.assertEqual(giorni_su_28([(LUN_VEN, {"a"}), (0b110, {"a"})], {"a": TUTTI}), 10)
        self.assertEqual(giorni_su_28([(0b1, {"a"}), (0b10, {"b"})], {"a": TUTTI, "b": TUTTI}), 2)

    def test_la_domenica_vuota_non_e_un_buco(self):
        feriali = sum(1 << i for i in range(28) if i % 7 < 5)
        e = {"corse": [["l", "", feriali, [], ""]] * 50 + [["l", "", TUTTI, [], ""]]}
        self.assertEqual(giorni_coperti(e), TUTTI)

    def test_chi_viaggia_solo_due_giorni(self):
        e = {"corse": [["l", "", LUN_VEN, [], ""]]}
        self.assertEqual(giorni_su_28([(LUN_VEN, {"vd"})], {"vd": giorni_coperti(e)}), 8)

    def test_pochi_giorni_non_bastano(self):
        self.assertIsNone(giorni_su_28([(0b1111111, {"bla"})], {"bla": 0b1111111}))
        # Un'altra fonte completa basta, e non viene abbassata.
        self.assertEqual(giorni_su_28([(0b1111111, {"bla"}), (LUN_VEN, {"a"})], {"bla": 0b1111111, "a": TUTTI}), 8)

    def test_fonte_a_tratti(self):
        settimana = 0b1111111
        self.assertEqual(giorni_su_28([(settimana, {"ee"})], {"ee": TUTTI}), 7)
        self.assertEqual(giorni_su_28([(settimana, {"ee"})], {"ee": TUTTI}, {"ee"}), 28)


if __name__ == "__main__":
    unittest.main()
