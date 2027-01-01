// Test della logica del sito. Si eseguono con: node --test "tests/*.test.mjs"
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  cercaAeroporti, contaPartenze, controllaDati, distanzaKm, filtraMete, IMPOSTAZIONI_INIZIALI, leggiChangelog,
  leggiImpostazioni, meteDa, meteNascoste, nomeCitta, nomePaese, normalizza, paesiDelleMete, puntiArco, salvaImpostazioni, testoData,
  testoDurata, testoGiorni, testoKm, testoMete, testoStato, testoTotale, testoTratte, testoVicino,
} from "../sito/logica.js";
import {
  aeroportiCitta, cercaLuoghi, controllaTerra, creaRete, elencoMezzi, gruppiRitorno, luoghiDiPartenza, portanoACasa, stessaCitta, meteDaLuogo, meteInsieme, nomeAzienda, nomeTappa, perCheNulla, puntiDiPartenza, puntiTratta, riepilogoGiro as riepilogoRete, statisticheGiro,
  modiDiretti, spostamentoAMano, testoFrequenza, testoLuogo, terraDa, testoSpostamento, togliTappa, trattaDaScegliere, trattaDiretta, trovaRitorni as ritorniRete, veloceDaDire,
} from "../sito/rete.js";
import { dividiRighe, INDIRIZZO, nomeFile, righeStatistiche, righeViaggio, testoViaggio } from "../sito/condividi.js";
import { inquadratura } from "../sito/immagine.js";
import { controllaNomi, scegliNomi } from "../sito/nomi.js";
import { aggiungiLuoghi, leggiViaggi, nomeProposto, rimettiViaggio, salvaViaggio, stessoViaggio, togliViaggio, tratteSparite } from "../sito/viaggi.js";

// I giri di soli aerei si scrivono come elenco di codici: ogni volo parte dalla tappa prima.
const giro = (codici) => codici.map((id, i) => (i ? { id, mezzo: "aereo", da: codici[i - 1] } : { id, mezzo: null, da: null }));
const riepilogoGiro = (dati, tappe) => riepilogoRete(creaRete(dati), giro(tappe));
const trovaRitorni = (dati, tappe, raggio) => ritorniRete(creaRete(dati), tappe[0], meteDaLuogo(creaRete(dati), tappe.at(-1), "aereo"), raggio);
function aeroporto(citta, paese, nome = `${citta} Airport`, lat = 45, lon = 9) {
  return { nome, citta, paese, lat, lon, settimana_dal: "2026-11-02", settimana_completa: true };
}

function rotta(da, a, stato, compagnie, extra = {}) {
  return { da, a, stato, stagionale_wiki: false, km: 1000, durata_min: 90, compagnie, periodo: null,
           vista_ultima: "2026-11-01", fonte: "omaxim", ...extra };
}

const DATI = {
  tipo: "dove_vado_dati",
  versione_formato: 1,
  aggiornato: "2026-11-01",
  fonti: [],
  compagnie: { FR: "Ryanair", W4: null, IB: "Iberia" },
  aeroporti: {
    TRN: aeroporto("Turin", "IT", "Turin Airport"),
    MXP: aeroporto("Milan", "IT", "Malpensa International Airport"),
    BGY: aeroporto("Milan", "IT", "Il Caravaggio Bergamo Airport"),
    OTP: aeroporto("Bucharest", "RO", "Henri Coanda Airport"),
    MAD: aeroporto("Madrid", "ES", "Barajas Airport"),
    KEF: aeroporto("Reykjavik", "IS", "Keflavík Airport"),
    ZZZ: aeroporto("", "IT", "Senza Citta Airport"),
  },
  rotte: [
    rotta("TRN", "OTP", "attiva", [{ iata: "W4", voli_sett: 4, giorni: "1010101" }]),
    rotta("TRN", "MAD", "attiva", [
      { iata: "IB", voli_sett: 7, giorni: "1111111" },
      { iata: "FR", voli_sett: 10, giorni: "1111100" },
    ]),
    rotta("TRN", "KEF", "stagionale", [{ iata: "FR", voli_sett: null, giorni: null }],
      { vista_ultima: "2026-10-04" }),
    rotta("TRN", "MXP", "nascosta", [{ iata: "FR", voli_sett: null, giorni: null }]),
    rotta("MXP", "OTP", "attiva", [{ iata: "FR", voli_sett: 2, giorni: "1000100" }]),
    rotta("BGY", "OTP", "attiva", [{ iata: "FR", voli_sett: 3, giorni: "1000101" }]),
    rotta("BGY", "MAD", "attiva", [{ iata: "FR", voli_sett: 3, giorni: "1000101" }]),
  ],
};
const PARTENZE = contaPartenze(DATI);

function codici(lista) {
  return lista.map((voce) => voce.codice || voce.id);
}

test("le rotte nascoste non contano e non si vedono", () => {
  assert.equal(PARTENZE.TRN, 3);
  assert.deepEqual(codici(meteDa(DATI, "TRN")).sort(), ["KEF", "MAD", "OTP"]);
});

test("ricerca: nome italiano, nome inglese, codice, accenti", () => {
  assert.equal(cercaAeroporti(DATI, "Torino", PARTENZE)[0].codice, "TRN");
  assert.equal(cercaAeroporti(DATI, "turin", PARTENZE)[0].codice, "TRN");
  assert.equal(cercaAeroporti(DATI, "trn", PARTENZE)[0].codice, "TRN");
  assert.equal(cercaAeroporti(DATI, "keflavik", PARTENZE)[0].codice, "KEF");
  assert.equal(cercaAeroporti(DATI, "  BUCAREST ", PARTENZE)[0].codice, "OTP");
});

test("ricerca: stessa citta', prima l'aeroporto con piu' partenze", () => {
  assert.deepEqual(codici(cercaAeroporti(DATI, "Milano", PARTENZE)), ["BGY", "MXP"]);
});

test("ricerca: Bergamo si trova dal nome dell'aeroporto", () => {
  assert.equal(cercaAeroporti(DATI, "bergamo", PARTENZE)[0].codice, "BGY");
});

test("ricerca: il codice esatto batte una citta' simile", () => {
  const dati = { ...DATI, aeroporti: { MAD: aeroporto("Madrid", "ES"), XXX: aeroporto("Mad", "ES") } };
  assert.equal(cercaAeroporti(dati, "mad", {})[0].codice, "MAD");
});

test("ricerca: il nome italiano trova anche il nome inglese dell'aeroporto", () => {
  const dati = { ...DATI, aeroporti: { TRN: aeroporto("Caselle Torinese (TO)", "IT", "Turin Airport"), ATH: aeroporto("Spata", "GR", "Athens International Airport") } };
  assert.equal(cercaAeroporti(dati, "Torino", {})[0].codice, "TRN");
  assert.equal(cercaAeroporti(dati, "Atene", {})[0].codice, "ATH");
  assert.deepEqual(cercaAeroporti(dati, "Parigi", {}), []);
});

test("ricerca: vuota o senza risultati", () => {
  assert.deepEqual(cercaAeroporti(DATI, "", PARTENZE), []);
  assert.deepEqual(cercaAeroporti(DATI, "   ", PARTENZE), []);
  assert.deepEqual(cercaAeroporti(DATI, "qqqq", PARTENZE), []);
  assert.equal(cercaAeroporti(DATI, "a", PARTENZE, 2).length, 2);
});

test("mete: somma i voli e unisce i giorni delle compagnie", () => {
  const meta = meteDa(DATI, "TRN").find((m) => m.id === "MAD");
  assert.equal(meta.voliSett, 17);
  assert.deepEqual(meta.giorni, [true, true, true, true, true, true, true]);
  assert.deepEqual(meta.compagnie.map((c) => c.nome), ["Ryanair", "Iberia"]);
});

test("mete: compagnia senza nome mostra il codice", () => {
  const meta = meteDa(DATI, "TRN").find((m) => m.id === "OTP");
  assert.equal(meta.compagnie[0].nome, "W4");
});

test("mete: senza frequenze restano vuote, mai zero", () => {
  const meta = meteDa(DATI, "TRN").find((m) => m.id === "KEF");
  assert.equal(meta.voliSett, null);
  assert.equal(meta.giorni, null);
  assert.equal(meta.compagnie[0].nome, "Ryanair");
});

test("mete: prima le attive per voli, poi le stagionali", () => {
  assert.deepEqual(codici(meteDa(DATI, "TRN")), ["MAD", "OTP", "KEF"]);
});

test("mete: aeroporto senza partenze", () => {
  assert.deepEqual(meteDa(DATI, "ZZZ"), []);
});

test("mete: una compagnia sconosciuta o senza compagnie non rompe nulla", () => {
  const dati = { ...DATI, rotte: [rotta("TRN", "OTP", "attiva", [])] };
  const [meta] = meteDa(dati, "TRN");
  assert.deepEqual(meta.compagnie, []);
  assert.equal(meta.voliSett, null);
  assert.equal(meta.giorni, null);
});

test("filtri: attive, stagionali, paese, combinati", () => {
  const mete = meteDa(DATI, "TRN");
  const tutti = { attive: true, stagionali: true, paese: "" };
  assert.equal(filtraMete(mete, tutti).length, 3);
  assert.deepEqual(codici(filtraMete(mete, { ...tutti, attive: false })), ["KEF"]);
  assert.deepEqual(codici(filtraMete(mete, { ...tutti, stagionali: false })), ["MAD", "OTP"]);
  assert.deepEqual(codici(filtraMete(mete, { ...tutti, paese: "RO" })), ["OTP"]);
  assert.deepEqual(filtraMete(mete, { attive: false, stagionali: false, paese: "" }), []);
  assert.deepEqual(filtraMete(mete, { ...tutti, attive: false, paese: "RO" }), []);
});

test("paesi: in italiano e senza doppioni", () => {
  const paesi = paesiDelleMete(meteDa(DATI, "TRN"));
  assert.deepEqual(paesi.map((p) => p.codice), ["IS", "RO", "ES"]);
  assert.equal(nomePaese("IT"), "Italia");
  assert.equal(typeof nomePaese("XK"), "string");
});

test("nomi: italiano se c'e', altrimenti come nei dati", () => {
  assert.equal(nomeCitta(aeroporto("Turin", "IT")), "Torino");
  assert.equal(nomeCitta(aeroporto("Kutaisi", "GE")), "Kutaisi");
  assert.equal(nomeCitta(aeroporto("", "IT", "Solo Nome")), "Solo Nome");
  assert.equal(normalizza("Çorlu Düsseldorf"), "corlu dusseldorf");
});

test("testi", () => {
  assert.equal(testoMete(1), "1 meta diretta");
  assert.equal(testoMete(0), "0 mete dirette");
  assert.equal(testoMete(1, "treno"), "1 meta in treno");
  assert.equal(testoMete(9, "treno"), "9 mete in treno");
  assert.equal(testoDurata(45), "45 min");
  assert.equal(testoDurata(120), "2 h");
  assert.equal(testoDurata(135), "2 h 15 min");
  assert.equal(testoDurata(null), null);
  assert.equal(testoKm(1452), "1452 km");
  assert.equal(testoGiorni(Array(7).fill(true)), "Vola tutti i giorni");
  assert.equal(testoGiorni([true, false, true, false, false, false, false]), "Vola: lunedì, mercoledì");
  assert.match(testoData("2026-11-01"), /1 nov 2026/);
});

test("arco: parte e arriva nei punti giusti e curva", () => {
  const da = { lat: 45, lon: 7 };
  const a = { lat: 44, lon: 26 };
  const punti = puntiArco(da, a, 10);
  assert.equal(punti.length, 11);
  assert.deepEqual(punti[0], [45, 7]);
  assert.deepEqual(punti[10], [44, 26]);
  assert.notEqual(punti[5][0], (45 + 44) / 2);
});

const VOLO = [{ iata: "FR", voli_sett: 1, giorni: "1000000" }];
const GIRO = {
  ...DATI,
  aeroporti: Object.fromEntries(Object.entries(DATI.aeroporti).map(([codice, a], i) => [codice, { ...a, lat: 40 + i }])),
  rotte: [
    rotta("TRN", "OTP", "attiva", VOLO), rotta("OTP", "TRN", "attiva", VOLO),
    rotta("OTP", "MAD", "attiva", VOLO), rotta("MAD", "KEF", "stagionale", VOLO),
    rotta("TRN", "MAD", "attiva", VOLO), rotta("TRN", "KEF", "nascosta", VOLO),
  ],
};

test("tratta diretta: attive e stagionali si', nascoste e inesistenti no", () => {
  const rete = creaRete(GIRO);
  assert.ok(trattaDiretta(rete, "TRN", "OTP", "aereo"));
  assert.ok(trattaDiretta(rete, "MAD", "KEF", "aereo"));
  assert.ok(!trattaDiretta(rete, "TRN", "KEF", "aereo"));
  assert.ok(!trattaDiretta(rete, "KEF", "TRN", "aereo"));
});

const buchi = (tappe) => tappe.map((t, i) => (i && !t.mezzo ? `? ${t.id}` : t.id));

test("togliere l'ultima tappa, la partenza o l'unica: nessun buco", () => {
  const tappe = giro(["TRN", "OTP", "MAD"]);
  assert.deepEqual(buchi(togliTappa(tappe, 2)), ["TRN", "OTP"]);
  assert.deepEqual(togliTappa(tappe, 0), [{ id: "OTP", mezzo: null, da: null }, tappe[2]]);
  assert.deepEqual(togliTappa(giro(["TRN"]), 0), []);
  assert.equal(trattaDaScegliere(tappe), -1);
});

test("togliere una tappa in mezzo: le altre restano e il sito non inventa la tratta, nemmeno se c'e' un volo diretto", () => {
  const tappe = giro(["TRN", "OTP", "MAD", "KEF"]);
  const dopo = togliTappa(tappe, 1);
  assert.deepEqual(buchi(dopo), ["TRN", "? MAD", "KEF"]);
  assert.equal(trattaDaScegliere(dopo), 1);
  assert.equal(dopo[2], tappe[3]);
  assert.deepEqual(tappe, giro(["TRN", "OTP", "MAD", "KEF"]));
  assert.deepEqual(modiDiretti(creaRete(GIRO), "TRN", "MAD", 0).map((m) => [m.mezzo, m.da.id]), [["aereo", "TRN"]]);
  assert.deepEqual(modiDiretti(creaRete(GIRO), "TRN", "KEF", 0), []);
});

test("A > B > A senza B: resta una A sola, senza buchi", () => {
  assert.deepEqual(buchi(togliTappa(giro(["TRN", "OTP", "TRN"]), 1)), ["TRN"]);
  assert.deepEqual(buchi(togliTappa(giro(["TRN", "OTP", "TRN", "MAD"]), 1)), ["TRN", "MAD"]);
});

const CHIUSURA = {
  ...DATI,
  aeroporti: {
    TRN: aeroporto("Turin", "IT", "Turin Airport", 45.2, 7.65),
    MXP: aeroporto("Milan", "IT", "Malpensa", 45.63, 8.72),
    BGY: aeroporto("Milan", "IT", "Il Caravaggio", 45.67, 9.7),
    GOA: aeroporto("Genoa", "IT", "Genova", 44.41, 8.84),
    OTP: aeroporto("Bucharest", "RO", "Otopeni", 44.57, 26.08),
    MAD: aeroporto("Madrid", "ES", "Barajas", 40.47, -3.56),
  },
  rotte: [
    rotta("TRN", "OTP", "attiva", [{ iata: "W4", voli_sett: 4, giorni: "1010101" }], { km: 1452, durata_min: 145 }),
    rotta("OTP", "TRN", "attiva", [{ iata: "W4", voli_sett: 4, giorni: "1010101" }], { km: 1452, durata_min: 145 }),
    rotta("OTP", "BGY", "attiva", [{ iata: "FR", voli_sett: 28, giorni: "1111111" }], { km: 1290, durata_min: 130 }),
    rotta("OTP", "MXP", "stagionale", [{ iata: "FR", voli_sett: null, giorni: null }], { km: 1370, durata_min: 140 }),
    rotta("OTP", "MAD", "attiva", [{ iata: "FR", voli_sett: 7, giorni: "1111111" }], { km: 2470, durata_min: 230 }),
    rotta("OTP", "GOA", "nascosta", [{ iata: "FR", voli_sett: null, giorni: null }], { km: 1400, durata_min: 140 }),
  ],
};

test("distanza: Torino-Bucarest circa 1450 km, da se' a se' zero", () => {
  const { TRN, OTP } = CHIUSURA.aeroporti;
  const km = distanzaKm(TRN, OTP);
  assert.ok(km > 1430 && km < 1470, String(km));
  assert.equal(distanzaKm(TRN, TRN), 0);
  assert.equal(distanzaKm(TRN, OTP), distanzaKm(OTP, TRN));
});

test("ritorni: dentro e fuori dal raggio, dal piu' vicino alla partenza", () => {
  const { dentro, fuori } = trovaRitorni(CHIUSURA, ["TRN", "OTP"], 150);
  assert.deepEqual(dentro.map((m) => m.id), ["TRN", "MXP"]);
  assert.deepEqual(fuori.map((m) => m.id), ["BGY", "MAD"]);
  assert.equal(dentro[0].distanza, 0);
  assert.ok(dentro[1].distanza > 50 && dentro[1].distanza < 150);
});

test("ritorni: raggio zero vale solo la partenza, raggio grande prende di piu'", () => {
  assert.deepEqual(trovaRitorni(CHIUSURA, ["TRN", "OTP"], 0).dentro.map((m) => m.id), ["TRN"]);
  assert.deepEqual(trovaRitorni(CHIUSURA, ["TRN", "OTP"], 200).dentro.map((m) => m.id), ["TRN", "MXP", "BGY"]);
});

test("ritorni: la distanza al limite del raggio e' dentro", () => {
  const { MXP, TRN } = CHIUSURA.aeroporti;
  const esatta = distanzaKm(TRN, MXP);
  assert.ok(trovaRitorni(CHIUSURA, ["TRN", "OTP"], esatta).dentro.some((m) => m.id === "MXP"));
  assert.ok(!trovaRitorni(CHIUSURA, ["TRN", "OTP"], esatta - 1).dentro.some((m) => m.id === "MXP"));
});

test("ritorni: rotte nascoste escluse", () => {
  const { dentro, fuori } = trovaRitorni(CHIUSURA, ["TRN", "OTP"], 400);
  assert.ok(![...dentro, ...fuori].some((m) => m.id === "GOA"));
});

test("ritorni: un aeroporto senza voli non rompe nulla", () => {
  assert.deepEqual(trovaRitorni(CHIUSURA, ["OTP", "MXP"], 150), { dentro: [], fuori: [] });
});

test("riepilogo: tratte, compagnie, km totali e arrivo vicino alla partenza", () => {
  const riepilogo = riepilogoGiro(CHIUSURA, ["TRN", "OTP", "BGY"]);
  assert.equal(riepilogo.tratte.length, 2);
  assert.deepEqual(riepilogo.tratte.map((t) => [t.da.id, t.a.id]), [["TRN", "OTP"], ["OTP", "BGY"]]);
  assert.equal(riepilogo.tratte[1].da.nome, "Bucarest Otopeni");
  assert.equal(riepilogo.tratte[1].meta.citta, "Milano Bergamo");
  assert.equal(riepilogo.tratte[1].meta.voliSett, 28);
  assert.equal(riepilogo.kmTotali, 1452 + 1290);
  assert.equal(riepilogo.minutiTotali, 145 + 130);
  assert.equal(riepilogo.durataCompleta, true);
  assert.equal(testoTotale(riepilogo), "2742 km · 4 h 35 min in volo");
  assert.equal(riepilogo.distanzaFinale, distanzaKm(CHIUSURA.aeroporti.TRN, CHIUSURA.aeroporti.BGY));
});

test("riepilogo: tornando alla partenza la distanza e' zero", () => {
  assert.equal(riepilogoGiro(CHIUSURA, ["TRN", "OTP", "TRN"]).distanzaFinale, 0);
});

test("riepilogo: una tratta senza frequenze resta vuota, mai zero", () => {
  const { meta } = riepilogoGiro(CHIUSURA, ["TRN", "OTP", "MXP"]).tratte[1];
  assert.equal(meta.voliSett, null);
  assert.equal(meta.giorni, null);
  assert.equal(meta.stato, "stagionale");
});

test("riepilogo: una tratta sparita dai dati non rompe nulla", () => {
  const riepilogo = riepilogoGiro(CHIUSURA, ["TRN", "MAD"]);
  assert.equal(riepilogo.tratte[0].meta, null);
  assert.equal(riepilogo.kmTotali, 0);
  assert.equal(riepilogo.durataCompleta, false);
  assert.equal(testoTotale(riepilogo), "0 km");
});

test("riepilogo: se manca una durata il totale e' un minimo", () => {
  const dati = {
    ...CHIUSURA,
    rotte: [
      rotta("TRN", "OTP", "attiva", VOLO, { km: 100, durata_min: 60 }),
      rotta("OTP", "MAD", "attiva", VOLO, { km: 200, durata_min: null }),
    ],
  };
  assert.equal(testoTotale(riepilogoGiro(dati, ["TRN", "OTP", "MAD"])), "300 km · almeno 1 h in volo");
});

test("changelog: versioni e voci, senza i segni del file", () => {
  const testo = "# Changelog\n\nIntro.\n\n## 0.2.0 · oggi\n\nFrase.\n\n- Una `cosa`\n- Altra\n\n## 0.1.0 · ieri\n- Prima\r\n";
  assert.deepEqual(leggiChangelog(testo), [
    { titolo: "0.2.0 · oggi", frase: "Frase.", voci: ["Una cosa", "Altra"] },
    { titolo: "0.1.0 · ieri", frase: "", voci: ["Prima"] },
  ]);
  assert.deepEqual(leggiChangelog(""), []);
});

test("il vero changelog si legge e la prima versione e' quella attuale", () => {
  const leggi = (nome) => readFileSync(new URL(`../${nome}`, import.meta.url), "utf8");
  const [prima] = leggiChangelog(leggi("CHANGELOG.md"));
  assert.ok(prima.titolo.startsWith(leggi("VERSIONE").trim()), prima.titolo);
  assert.ok(prima.voci.length > 0);
});

test("i link della pagina non hanno spazi: con uno spazio non si aprono", () => {
  const link = [...readFileSync(new URL("../index.html", import.meta.url), "utf8").matchAll(/(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  assert.ok(link.includes(`https://github.com/dedavi97/${INDIRIZZO.split("/")[1]}`), "il codice su GitHub");
  assert.deepEqual(link.filter((l) => !l.startsWith("data:") && /\s/.test(l)), []);
});

function memoriaFinta(iniziale = null) {
  let valore = iniziale;
  return { getItem: () => valore, setItem: (_, v) => { valore = v; } };
}

test("impostazioni: senza nulla di salvato valgono quelle iniziali", () => {
  assert.deepEqual(leggiImpostazioni(memoriaFinta()), IMPOSTAZIONI_INIZIALI);
  assert.deepEqual(leggiImpostazioni(null), IMPOSTAZIONI_INIZIALI);
});

test("impostazioni: si salvano e si rileggono", () => {
  const memoria = memoriaFinta();
  assert.equal(salvaImpostazioni(memoria, { ...IMPOSTAZIONI_INIZIALI, raggio: 300, stagionali: false, durata: 6, vicino: 30 }), true);
  assert.deepEqual(leggiImpostazioni(memoria), { ...IMPOSTAZIONI_INIZIALI, raggio: 300, stagionali: false, durata: 6, vicino: 30 });
});

test("impostazioni: valori rovinati non rompono nulla", () => {
  for (const guasto of ["non json", "null", '{"raggio":9999}', '{"raggio":"x","stagionali":"si"}', '{"raggio":-10}', '{"durata":7}', '{"durata":"6"}', '{"vicino":0}', '{"ordine":"caso"}', '{"minimoGiorni":0}']) {
    assert.deepEqual(leggiImpostazioni(memoriaFinta(guasto)), IMPOSTAZIONI_INIZIALI, guasto);
  }
  assert.equal(leggiImpostazioni(memoriaFinta('{"raggio":127,"stagionali":false}')).raggio, 130);
});

test("impostazioni: memoria che da' errore", () => {
  const rotta = { getItem() { throw new Error("no"); }, setItem() { throw new Error("no"); } };
  assert.deepEqual(leggiImpostazioni(rotta), IMPOSTAZIONI_INIZIALI);
  assert.equal(salvaImpostazioni(rotta, IMPOSTAZIONI_INIZIALI), false);
  assert.equal(salvaImpostazioni(null, IMPOSTAZIONI_INIZIALI), false);
});

test("testi della chiusura", () => {
  assert.equal(testoVicino(0, "Torino"), "Torna a Torino");
  assert.equal(testoVicino(123, "Torino"), "A 123 km da Torino");
  assert.equal(testoTratte(1), "1 tratta");
  assert.equal(testoTratte(4), "4 tratte");
});

test("dati veri: l'esempio del progetto si chiude", () => {
  const dati = JSON.parse(readFileSync(new URL("../dati/dove_vado.json", import.meta.url), "utf8"));
  const { dentro } = trovaRitorni(dati, ["TRN", "OTP", "TBS"], 150);
  assert.ok(dentro.some((m) => m.id === "BGY" || m.id === "MXP"), dentro.map((m) => m.id).join());
  assert.ok(dentro.every((m) => m.distanza <= 150));
  const riepilogo = riepilogoGiro(dati, ["TRN", "OTP", "TBS", dentro[0].id]);
  assert.ok(riepilogo.tratte.every((t) => t.meta));
  assert.ok(riepilogo.kmTotali > 3000);
});

test("stato della rotta a parole", () => {
  const dal = { dal: "2027-03-28", al: null };
  const al = { dal: null, al: "2027-01-10" };
  assert.equal(testoStato({ stato: "attiva", stagionaleWiki: false, periodo: null }), "");
  assert.equal(testoStato({ stato: "attiva", stagionaleWiki: true, periodo: null }), "stagionale, vola adesso");
  assert.equal(testoStato({ stato: "attiva", stagionaleWiki: true, periodo: al }), "stagionale, vola adesso, fino al 10 gen 2027");
  assert.equal(testoStato({ stato: "annunciata", periodo: dal }), "annunciata, dal 28 mar 2027");
  assert.equal(testoStato({ stato: "annunciata", periodo: null }), "annunciata");
  assert.equal(testoStato({ stato: "stagionale", periodo: dal, vistaUltima: "2026-10-04" }), "stagionale, dal 28 mar 2027");
  assert.equal(testoStato({ stato: "stagionale", periodo: null, vistaUltima: "2026-10-04" }), "stagionale, vista il 4 ott 2026");
  assert.equal(testoStato({ stato: "stagionale", periodo: null, vistaUltima: null }), "stagionale");
  assert.equal(testoStato({ stato: "stagionale", periodo: { dal: "2026-12-19", al: "2027-01-10" }, vistaUltima: null }),
    "stagionale, dal 19 dic 2026 al 10 gen 2027");
});

test("compagnie da Wikipedia: nome senza codice", () => {
  const dati = { ...DATI, rotte: [rotta("TRN", "OTP", "stagionale", [{ iata: null, nome: "TUI Airways", voli_sett: null, giorni: null }],
    { vista_ultima: null, stagionale_wiki: true })] };
  const [meta] = meteDa(dati, "TRN");
  assert.equal(meta.compagnie[0].nome, "TUI Airways");
  assert.equal(meta.voliSett, null);
  assert.equal(meta.vistaUltima, null);
  assert.equal(meta.stagionaleWiki, true);
});

test("dati veri: quattro fonti, stati validi, nessuna rotta ucraina attiva", () => {
  const dati = JSON.parse(readFileSync(new URL("../dati/dove_vado.json", import.meta.url), "utf8"));
  assert.deepEqual(dati.fonti.map((f) => f.nome), ["omaxim/airline-route-data", "Wikipedia", "OurAirports", "GeoNames"]);
  assert.ok(dati.rotte.some((r) => r.stato === "annunciata"));
  assert.ok(dati.rotte.some((r) => r.stato === "attiva" && r.stagionale_wiki));
  const attiveUa = dati.rotte.filter((r) => r.stato === "attiva" && dati.aeroporti[r.da].paese === "UA");
  assert.deepEqual(attiveUa, []);
  const { da, a } = dati.rotte.find((r) => r.stato === "annunciata" && r.periodo?.dal); // alcune su Wikipedia non hanno data
  assert.match(testoStato(meteDa(dati, da).find((m) => m.id === a)), /^annunciata, dal /);
});

test("controllo dei dati: file sbagliati rifiutati", () => {
  assert.equal(controllaDati(DATI), DATI);
  assert.throws(() => controllaDati(null), /Dove Vado/);
  assert.throws(() => controllaDati({ tipo: "altro" }), /Dove Vado/);
  assert.throws(() => controllaDati({ tipo: "dove_vado_dati", versione_formato: 2 }), /non gestito/);
});

test("il vero file dati si legge e Torino ha mete", () => {
  const dati = controllaDati(JSON.parse(readFileSync(new URL("../dati/dove_vado.json", import.meta.url), "utf8")));
  const partenze = contaPartenze(dati);
  assert.equal(cercaAeroporti(dati, "Torino", partenze)[0].codice, "TRN");
  assert.ok(meteDa(dati, "TRN").length > 20);
  assert.ok(!dati.aeroporti.JCU, "gli elicotteri sono fuori");
});

test("dati veri: si trovano con le parole che usa una persona", () => {
  const dati = JSON.parse(readFileSync(new URL("../dati/dove_vado.json", import.meta.url), "utf8"));
  const partenze = contaPartenze(dati);
  const primo = (testo) => cercaAeroporti(dati, testo, partenze)[0]?.codice;
  const tutti = (testo) => codici(cercaAeroporti(dati, testo, partenze));

  for (const [testo, atteso] of [
    ["Bergamo", "BGY"], ["Treviso", "TSF"], ["Charleroi", "CRL"], ["Beauvais", "BVA"], ["Weeze", "NRN"],
    ["Malpensa", "MXP"], ["Linate", "LIN"], ["Fiumicino", "FCO"], ["Ciampino", "CIA"],
    ["Stansted", "STN"], ["Gatwick", "LGW"], ["Bucarest", "OTP"], ["Tbilisi", "TBS"], ["Kutaisi", "KUT"],
    ["Barcellona", "BCN"], ["Atene", "ATH"], ["Keflavik", "KEF"], ["Torino", "TRN"],
    ["Hahn", "HHN"], ["Shannon", "SNN"], ["Limerick", "SNN"], ["Nottingham", "EMA"], ["Olsztyn", "SZY"],
  ]) {
    assert.equal(primo(testo), atteso, testo);
  }
  for (const codice of ["MXP", "BGY", "LIN"]) assert.ok(tutti("Milano").includes(codice), `Milano: ${codice}`);
  for (const codice of ["VCE", "TSF"]) assert.ok(tutti("Venezia").includes(codice), `Venezia: ${codice}`);
  for (const codice of ["LHR", "STN", "LGW"]) assert.ok(tutti("Londra").includes(codice), `Londra: ${codice}`);
});

test("citta' con piu' aeroporti: si vede quale", () => {
  const dati = JSON.parse(readFileSync(new URL("../dati/dove_vado.json", import.meta.url), "utf8"));
  const nome = (codice) => nomeCitta(dati.aeroporti[codice], codice);
  assert.equal(nome("MXP"), "Milano Malpensa");
  assert.equal(nome("LIN"), "Milano Linate");
  assert.equal(nome("CDG"), "Parigi Charles de Gaulle");
  assert.equal(nome("LHR"), "Londra Heathrow");
  assert.equal(nome("TRN"), "Torino");
  assert.equal(meteDa(dati, "OTP").find((m) => m.id === "BGY").citta, "Milano Bergamo");
});

test("dati veri: nessun nome doppio tra aeroporti con voli in partenza", () => {
  const dati = JSON.parse(readFileSync(new URL("../dati/dove_vado.json", import.meta.url), "utf8"));
  const partenze = contaPartenze(dati);
  const visti = new Map();
  const doppi = [];
  for (const [codice, aeroporto] of Object.entries(dati.aeroporti)) {
    if (!partenze[codice]) continue;
    const nome = nomeCitta(aeroporto, codice);
    if (visti.has(nome)) doppi.push(`${nome}: ${visti.get(nome)} e ${codice}`);
    visti.set(nome, codice);
  }
  assert.deepEqual(doppi, []);
});

// ---------------------------------------------------------------- aerei e treni insieme

const TRENI = {
  tipo: "dove_vado_treni", versione_formato: 1, aggiornato: "2026-12-29", fonti: [], aziende: ["TRENITALIA", "DB Regio AG Nord"],
  copertura: { IT: "buona", RO: "parziale", ES: "assente", IS: "senza ferrovie" },
  citta: {
    g1: { nome: "Milan", paese: "IT", lat: 45.46, lon: 9.19, abitanti: 1300000 },
    g2: { nome: "Bergamo", paese: "IT", lat: 45.69, lon: 9.67, abitanti: 120000 },
    g3: { nome: "Turin", paese: "IT", lat: 45.07, lon: 7.69, abitanti: 870000 },
    g4: { nome: "Zurich", paese: "CH", lat: 47.37, lon: 8.54, abitanti: 340000 },
    g5: { nome: "Gallarate", paese: "IT", lat: 45.66, lon: 8.79, abitanti: 50000 },
    xMXP: { nome: "Malpensa Airport", paese: "IT", lat: 45.63, lon: 8.72, abitanti: null, aeroporto: "MXP" },
  },
  // [a, più veloce, più frequente, km, [aziende], [fonti], giorni]
  mete: {
    g1: [["g4", 198, 258, 280, [0], [0], 28], ["g3", 50, 60, 140, [0], [0], 28], ["g2", 48, 50, 50, [0], [0], 28], ["xMXP", 45, 50, 50, [0], [0], 28]],
    g2: [["g1", 48, 50, 50, [0], [0], 28]],
    g3: [["g1", 50, 60, 140, [0, 1], [0], 28]],
    g4: [["g1", 198, 258, 280, [0], [0], 28], ["g3", null, null, null, [0], [0], 28]],
    g5: [["g1", 35, 40, 40, [0], [0], 28]],
    xMXP: [["g1", 45, 50, 50, [0], [0], 28]],
  },
};
const MISTI = {
  ...CHIUSURA,
  citta: { g1: { nome: "Milano", lat: 45.46, lon: 9.19, aeroporti: ["MXP", "BGY"] }, g2: { nome: "Bergamo", lat: 45.69, lon: 9.67, aeroporti: ["BGY"] }, g3: { nome: "Torino", lat: 45.07, lon: 7.69, aeroporti: ["TRN"] } },
};
const RETE = creaRete(MISTI, { treno: TRENI });
const luoghi = ({ punti }) => punti.map((p) => p.luogo.id);

test("treni: un file mancante o rotto vuol dire solo aerei", () => {
  for (const guasto of [null, undefined, {}, { ...TRENI, tipo: "altro" }, { ...TRENI, versione_formato: 2 }, { ...TRENI, mete: null }]) {
    assert.equal(controllaTerra(guasto, "treno"), null);
  }
  assert.equal(controllaTerra(TRENI, "treno"), TRENI);
  const rete = creaRete(MISTI);
  assert.equal(Object.values(rete.luoghi).filter((l) => l.tipo === "citta").length, 0);
  assert.deepEqual(meteDaLuogo(rete, "TRN", "aereo").map((m) => m.id), ["OTP"]);
  assert.deepEqual(meteDaLuogo(rete, "TRN", "treno"), []);
  assert.deepEqual(modiDiretti(rete, "TRN", "OTP").map((m) => m.mezzo), ["aereo"]);
});

test("da dove parte il treno: si propone la citta' dell'aeroporto, le altre sono in elenco coi km", () => {
  const esito = puntiDiPartenza(RETE, "MXP", "treno");
  assert.equal(esito.scelto.luogo.id, "g1");
  assert.deepEqual(luoghi(esito), ["MXP", "g1", "g5"]);
  assert.ok(esito.punti.find((p) => p.luogo.id === "g5").distanza < 10);
});

test("da dove parte il treno: la citta' con cui e' venduto c'e' anche fuori dal raggio", () => {
  assert.deepEqual(luoghi(puntiDiPartenza(RETE, "BGY", "treno", 5)), ["g2", "g1"]);
  assert.deepEqual(luoghi(puntiDiPartenza(RETE, "GOA", "treno", 50)), []);
  assert.ok(luoghi(puntiDiPartenza(RETE, "GOA", "treno", 150)).includes("g3"));
});

test("da dove parte l'aereo: arrivando in treno a Milano si sceglie l'aeroporto, da un aeroporto resta quello", () => {
  assert.deepEqual(luoghi(puntiDiPartenza(creaRete({ ...MISTI, rotte: [...MISTI.rotte, rotta("BGY", "MAD", "attiva", VOLO), rotta("MXP", "MAD", "attiva", VOLO)] }, { treno: TRENI }), "g1", "aereo")), ["BGY", "MXP"].sort((a, b) => distanzaKm(RETE.luoghi.g1, RETE.luoghi[a]) - distanzaKm(RETE.luoghi.g1, RETE.luoghi[b])));
  assert.equal(puntiDiPartenza(RETE, "TRN", "aereo").scelto.luogo.id, "TRN");
});

test("perche' non c'e' nulla: mai 'nessun treno' dove mancano i dati", () => {
  assert.equal(perCheNulla(RETE, "MAD", "treno", 50), "Dati dei treni non disponibili per questo paese.");
  assert.match(perCheNulla(RETE, "GOA", "treno", 50), /Nei nostri dati non ci sono stazioni/);
  assert.match(perCheNulla(RETE, "g4", "aereo", 50), /Nessun aeroporto/);
});

test("mete in treno: durata piu' frequente, aziende pulite, dalla citta' piu' grande", () => {
  const mete = meteDaLuogo(RETE, "g1", "treno");
  assert.deepEqual(mete.map((m) => m.citta), ["Torino", "Zurigo", "Bergamo", "Milano Malpensa aeroporto"]);
  assert.equal(mete[1].durata, 258);
  assert.deepEqual(meteDaLuogo(RETE, "g3", "treno")[0].compagnie.map((c) => c.nome), ["Trenitalia", "DB Regio"]);
  assert.equal(mete[0].voliSett, null);
});

test("mete in treno: il piu' veloce si dice solo oltre mezz'ora di differenza", () => {
  const [torino, zurigo] = meteDaLuogo(RETE, "g1", "treno");
  assert.equal(veloceDaDire(torino), null);
  assert.equal(veloceDaDire(zurigo), 198);
});

test("mete in treno: durata e km sconosciuti restano vuoti, mai zero", () => {
  const meta = meteDaLuogo(RETE, "g4", "treno").find((m) => m.id === "g3");
  assert.equal(meta.durata, null);
  assert.equal(meta.km, null);
});

test("filtro durata: toglie i treni lunghi, tiene quelli senza durata, non tocca gli aerei", () => {
  const filtri = { attive: true, stagionali: true, paese: "", durata: 2 };
  assert.deepEqual(filtraMete(meteDaLuogo(RETE, "g4", "treno"), filtri).map((m) => m.id), ["g3"]);
  assert.equal(filtraMete(meteDaLuogo(RETE, "g4", "treno"), { ...filtri, durata: 0 }).length, 2);
  assert.equal(meteNascoste(meteDaLuogo(RETE, "g4", "treno"), { durata: 2 }).lunghe, 1, "quelli nascosti si contano, per dirlo");
  assert.equal(meteNascoste(meteDaLuogo(RETE, "g4", "treno"), { durata: 0 }).lunghe, 0);
  assert.equal(filtraMete(meteDaLuogo(RETE, "OTP", "aereo"), filtri).length, meteDaLuogo(RETE, "OTP", "aereo").length);
});

// Torino > Bucarest in aereo, Bucarest > Bergamo in aereo, treno da Milano a Zurigo.
const MISTO = [...giro(["TRN", "OTP", "BGY"]), { id: "g4", mezzo: "treno", da: "g1" }];

test("giro misto: riepilogo con spostamento, totali e durata del treno", () => {
  const r = riepilogoRete(RETE, MISTO);
  assert.deepEqual(r.tratte.map((t) => t.mezzo), ["aereo", "aereo", "treno"]);
  assert.deepEqual(r.tratte.map((t) => Boolean(t.spostamento)), [false, false, true]);
  assert.equal(r.kmTotali, 1452 + 1290 + 280);
  assert.equal(r.minutiTotali, 145 + 130 + 258);
  assert.equal(testoTotale(r), "circa 3022 km · 8 h 53 min in viaggio");
  assert.match(testoSpostamento(r.tratte[2].spostamento, "treno"), /^Arrivi a BGY · Milano Bergamo, il treno parte da Milano: \d+ km/);
});

test("giro misto: tolta una tappa il treno e' da scegliere, e si vedono tutti i modi veri", () => {
  const dopo = togliTappa(MISTO, 1); // Torino, buco, Bergamo, treno per Zurigo intatto
  assert.deepEqual(buchi(dopo), ["TRN", "? BGY", "g4"]);
  assert.equal(dopo[2], MISTO[3]);
  const riepilogo = riepilogoRete(RETE, dopo);
  assert.deepEqual(riepilogo.tratte.map((t) => t.mezzo), [null, "treno"]);
  assert.equal(riepilogo.durataCompleta, false);
  assert.match(testoTotale(riepilogo), /almeno 4 h 18 min/);
  assert.deepEqual(modiDiretti(RETE, "MXP", "g4").map((m) => [m.mezzo, m.da.id]), [["treno", "g1"]]);
});

test("dati veri: da Bucarest a Zurigo citta' si trova il volo per l'aeroporto di Zurigo", () => {
  const leggi = (nome) => JSON.parse(readFileSync(new URL(`../dati/${nome}`, import.meta.url), "utf-8"));
  const rete = creaRete(leggi("dove_vado.json"), { treno: leggi("treni.json") });
  const zurigo = Object.values(rete.luoghi).find((l) => l.tipo === "citta" && l.nome === "Zurigo");
  const volo = modiDiretti(rete, "OTP", zurigo.id).find((m) => m.mezzo === "aereo" && m.da.id === "OTP");
  assert.equal(volo.a.id, "ZRH");
});

test("aerei e treni in una lista sola: da dove parte ognuno, niente ritorno su se stessi", () => {
  const mete = meteInsieme(RETE, { aereo: "OTP", treno: "g1" }, "g3");
  assert.deepEqual(new Set(mete.map((m) => m.mezzo)), new Set(["aereo", "treno"]));
  assert.ok(!mete.some((m) => m.id === "g3"));
  assert.ok(mete.every((m) => m.da === (m.mezzo === "aereo" ? "OTP" : "g1")));
  assert.equal(new Set(mete.map((m) => m.chiave)).size, mete.length);
  const stati = mete.map((m) => m.stato === "attiva");
  assert.deepEqual(stati, [...stati].sort((a, b) => b - a), "prima cio' che c'e' adesso");
  assert.deepEqual(meteInsieme(creaRete(MISTI), { aereo: "TRN", treno: null }, "TRN").map((m) => m.id), ["OTP"]);
});

test("il nome della tappa e' la citta' piu' vicina, l'aeroporto resta a parte", () => {
  const dati = { ...MISTI, citta: { g1: { nome: "Milan", lat: 45.46, lon: 9.19, aeroporti: ["MXP", "BGY"] }, g2: { nome: "Bergamo", lat: 45.69, lon: 9.67, aeroporti: ["BGY"] } } };
  const { luoghi: l } = creaRete(dati, { treno: TRENI });
  assert.deepEqual(["MXP", "BGY", "TRN", "g4"].map((id) => nomeTappa(l[id])), ["Milano", "Bergamo", "Torino", "Zurigo"]);
  assert.equal(nomeTappa(creaRete(dati).luoghi.MXP), "Milano", "anche senza treni");
  assert.equal(l.MXP.nome, "Milano Malpensa");
});

test("filtri: mezzo e ricerca nella lista", () => {
  const mete = meteInsieme(RETE, { aereo: "OTP", treno: "g1" }, null);
  const filtri = { attive: true, stagionali: true, paese: "", durata: 0, mezzo: "", testo: "" };
  assert.ok(filtraMete(mete, { ...filtri, mezzo: "treno" }).every((m) => m.mezzo === "treno"));
  assert.deepEqual(filtraMete(mete, { ...filtri, testo: "ZURI" }).map((m) => m.id), ["g4"]);
  assert.deepEqual(filtraMete(mete, { ...filtri, testo: "mad" }).map((m) => m.id), ["MAD"]);
  assert.deepEqual(filtraMete(mete, { ...filtri, testo: "svizzera" }).map((m) => m.id), ["g4"]);
});

test("solo andata: si segnala, per aerei e treni", () => {
  const verso = (id, mezzo, a) => meteDaLuogo(RETE, id, mezzo).find((m) => m.id === a).soloAndata;
  assert.equal(verso("OTP", "aereo", "TRN"), false);
  assert.equal(verso("OTP", "aereo", "BGY"), true);
  assert.equal(verso("g1", "treno", "g4"), false);
  assert.equal(verso("g4", "treno", "g3"), true);
});

test("treni sotto un giorno a settimana: non si vedono; gli altri dicono quanto spesso", () => {
  const con = (giorni) => creaRete(MISTI, { treno: { ...TRENI, mete: { g1: [["g4", 198, 258, 280, [0], [0], giorni]] } } });
  assert.equal(meteDaLuogo(con(3), "g1", "treno").length, 0);
  assert.equal(puntiDiPartenza(con(3), "MXP", "treno").scelto, null);
  const testo = (giorni) => testoFrequenza(meteDaLuogo(con(giorni), "g1", "treno")[0]);
  assert.equal(testo(4), "1 giorno/sett");
  assert.equal(testo(13), "3 giorni/sett");
  assert.equal(testo(25), "6 giorni/sett");
  assert.equal(testo(28), "7 giorni/sett");
  assert.equal(testoFrequenza({ mezzo: "aereo", voliSett: 1 }), "1 volo/sett");
  assert.equal(testoFrequenza({ mezzo: "aereo", voliSett: 34 }), "34 voli/sett");
  assert.equal(testoFrequenza({ mezzo: "aereo", voliSett: null }), "", "vuoto, mai zero");
});

test("ricerca: aeroporti e citta' insieme, il codice esatto resta primo", () => {
  assert.deepEqual(cercaLuoghi(RETE, "Torino").map(testoLuogo), ["TRN · Torino", "Torino"]);
  assert.equal(cercaLuoghi(RETE, "Torino", 8, "treno")[0].id, "g3");
  assert.equal(cercaLuoghi(RETE, "Zurigo")[0].id, "g4");
  assert.equal(cercaLuoghi(RETE, "mxp")[0].id, "MXP");
  assert.deepEqual(cercaLuoghi(RETE, "  "), []);
});

test("linee: gli aerei curvano, i treni no", () => {
  const { TRN, OTP } = RETE.luoghi;
  assert.equal(puntiTratta(TRN, OTP, "treno").length, 2);
  assert.ok(puntiTratta(TRN, OTP, "aereo").length > 10);
});

test("dati veri: treni collegati agli aeroporti", () => {
  const leggi = (nome) => JSON.parse(readFileSync(new URL(`../dati/${nome}.json`, import.meta.url), "utf8"));
  const rete = creaRete(leggi("dove_vado"), { treno: leggi("treni") });
  const proposta = (id) => rete.luoghi[puntiDiPartenza(rete, id, "treno").scelto?.luogo.id]?.nome;
  for (const [id, atteso] of [["MXP", "Milano"], ["BGY", "Milano"], ["BVA", "Parigi"], ["CDG", "Parigi"], ["TRN", "Torino"], ["LHR", "Londra"], ["OTP", "Bucarest"], ["FCO", "Roma"], ["HHN", "Francoforte"], ["SNN", "Limerick"], ["EMA", "Nottingham"], ["CDT", "Castellón"]]) {
    assert.equal(proposta(id), atteso, id);
  }
  const milano = cercaLuoghi(rete, "Milano").find((l) => l.tipo === "citta");
  assert.deepEqual(luoghi(puntiDiPartenza(rete, milano.id, "aereo")).slice(0, 3).sort(), ["BGY", "LIN", "MXP"]);
  assert.ok(meteDaLuogo(rete, milano.id, "treno").some((m) => m.citta === "Zurigo"));
  const vienna = cercaLuoghi(rete, "Vienna").find((l) => l.tipo === "citta");
  const daVienna = meteDaLuogo(rete, vienna.id, "treno").map((m) => m.citta);
  assert.ok(["Venezia", "Udine", "Roma"].every((c) => daVienna.includes(c)));
  // I casi segnalati da Davide
  const id = (nome) => cercaLuoghi(rete, nome).find((l) => l.tipo === "citta").id;
  for (const [a, b] of [["Vienna", "Venezia"], ["Salisburgo", "Venezia"]]) {
    for (const [da, verso] of [[a, b], [b, a]]) {
      const meta = trattaDiretta(rete, id(da), id(verso), "treno");
      assert.ok(meta && !meta.soloAndata && meta.giorniSu28 >= 26, `${da}-${verso}`);
    }
  }
  assert.equal(trattaDiretta(rete, "GRQ", "GCI", "aereo"), null);
  assert.equal(perCheNulla(rete, "TIA", "treno", 50), "Dati dei treni non disponibili per questo paese.");
  assert.equal(perCheNulla(rete, "KEF", "treno", 50), "Qui non ci sono ferrovie.");
  // Nessun nome doppio tra le mete in treno di una stessa citta'
  for (const id of [milano.id, puntiDiPartenza(rete, "CDG", "treno").scelto.luogo.id]) {
    const nomi = meteDaLuogo(rete, id, "treno").map((m) => m.citta);
    assert.deepEqual(nomi.filter((n, i) => nomi.indexOf(n) !== i), []);
  }
});

// Una mappa finta: 100 pixel per grado, 7 pixel a lettera.
const VISTA = { zoom: 6, larghezza: 800, altezza: 600, proietta: (lat, lon) => ({ x: lon * 100, y: 600 - lat * 100 }), misura: (t) => t.length * 7 };
const nomiVisti = (nomi, vista) => scegliNomi({ paesi: [], citta: [], ...nomi }, { ...VISTA, ...vista }).map((n) => n.nome);

test("nomi sulla mappa: aumentano ingrandendo, e i paesi spariscono da troppo vicino", () => {
  const nomi = { paesi: [["Italia", 3, 4, 2, 7], ["Andorra", 1, 1, 5, 10]], citta: [["Roma", 2, 2, 2.7], ["Siena", 5, 5, 6.1]] };
  assert.deepEqual(nomiVisti(nomi, { zoom: 3 }), ["Italia", "Roma"]);
  assert.deepEqual(nomiVisti(nomi, { zoom: 6 }), ["Italia", "Andorra", "Roma", "Siena"]);
  assert.deepEqual(nomiVisti(nomi, { zoom: 9 }), ["Andorra", "Roma", "Siena"]);
});

test("nomi sulla mappa: mai uno sopra l'altro, vince la citta' piu' importante", () => {
  const vicine = [["Milano", 3, 3, 4], ["Monza", 3.01, 3.01, 5]];
  assert.deepEqual(nomiVisti({ citta: vicine }), ["Milano", "Monza"], "la seconda si sposta di lato");
  assert.deepEqual(nomiVisti({ citta: vicine }, { vietati: [[0, 0, 800, 600]] }), [], "niente sotto legenda ed etichette");
  const tante = Array.from({ length: 40 }, (_, i) => [`Citta ${i}`, 3, 3 + i / 100, 4]);
  const scelti = scegliNomi({ paesi: [], citta: tante }, VISTA);
  assert.ok(scelti.length > 1 && scelti.length < 40);
});

test("nomi sulla mappa: evitano le mete finche' possono, e fuori schermo non ci sono", () => {
  const aDestra = [[305, 290, 345, 310]];
  const [libero] = scegliNomi({ paesi: [], citta: [["Pisa", 3, 3, 4]] }, VISTA);
  const [spostato] = scegliNomi({ paesi: [], citta: [["Pisa", 3, 3, 4]] }, { ...VISTA, punti: aDestra });
  assert.ok(libero.x > 300 && spostato.x < 300);
  const paese = (punti) => scegliNomi({ paesi: [["Italia", 3, 3, 4, 9]], citta: [] }, { ...VISTA, punti })[0].y;
  assert.ok(Math.abs(paese([[250, 250, 350, 350]]) - paese([])) <= 70, "un paese si sposta meno di un grado: resta a casa sua");
  assert.deepEqual(nomiVisti({ citta: [["Lontana", 50, 50, 4]] }), []);
});

test("nomi sulla mappa: il file vero si legge, e' in italiano e segue i nomi della lista", () => {
  const nomi = controllaNomi(JSON.parse(readFileSync(new URL("../sito/nomi.json", import.meta.url), "utf8")));
  const citta = nomi.citta.map((c) => c[0]);
  for (const nome of ["Torino", "Monaco di Baviera", "Lipsia", "Dubrovnik", "Heraklion"]) assert.ok(citta.includes(nome), nome);
  assert.ok(nomi.paesi.some((p) => p[0] === "Germania"));
  const livelli = nomi.citta.map((c) => c[3]);
  assert.deepEqual(livelli, [...livelli].sort((a, b) => a - b), "in ordine di importanza");
  assert.equal(controllaNomi(null), null);
  assert.equal(controllaNomi({ paesi: [] }), null);
});

test("opzioni, dati veri: Udine e' a 32 km dall'aeroporto di Trieste, con 30 km non compare", () => {
  const leggi = (nome) => JSON.parse(readFileSync(new URL(`../dati/${nome}`, import.meta.url), "utf-8"));
  const rete = creaRete(leggi("dove_vado.json"), { treno: leggi("treni.json") });
  const nomi = (raggio) => puntiDiPartenza(rete, "TRS", "treno", raggio).punti.map((p) => p.luogo.nome);
  assert.ok(nomi(50).includes("Udine"));
  assert.ok(!nomi(30).includes("Udine"));
  assert.ok(nomi(10).filter((n) => n === "Trieste").length, "la citta' di vendita c'e' sempre");
  assert.equal(puntiDiPartenza(rete, "MXP", "treno", 50).scelto.luogo.nome, "Milano");
  assert.equal(puntiDiPartenza(rete, "MXP", "treno", 50, "vicinanza").scelto.distanza, 0, "la stazione dentro l'aeroporto");
});

test("opzioni: treni rari nascosti dalla lista ma non da un viaggio gia' fatto", () => {
  const raro = { ...TRENI, mete: { g1: [["g4", 198, 258, 280, [0], [0], 5]] } };
  const giroRaro = [{ id: "g1", mezzo: null, da: null }, { id: "g4", mezzo: "treno", da: "g1" }];
  assert.equal(meteDaLuogo(creaRete(MISTI, { treno: raro }), "g1", "treno").length, 1);
  const severa = creaRete(MISTI, { treno: raro }, 12);
  assert.equal(meteDaLuogo(severa, "g1", "treno").length, 0);
  assert.equal(riepilogoRete(severa, giroRaro).tratte[0].meta.durata, 258);
});

test("opzioni: ordine della lista, con le stagionali sempre in fondo", () => {
  const mete = (ordine) => meteInsieme(RETE, { aereo: "OTP", treno: "g4" }, "g9", ordine);
  const attive = (ordine) => mete(ordine).filter((m) => m.stato === "attiva");
  const durate = attive("durata").map((m) => m.durata || Infinity);
  assert.deepEqual(durate, [...durate].sort((a, b) => a - b));
  const nomi = attive("nome").map((m) => m.citta);
  assert.deepEqual(nomi, [...nomi].sort((a, b) => a.localeCompare(b, "it")));
  assert.equal(mete("durata").length, mete("importanza").length);
});

test("opzioni: quanti nomi sulla mappa", () => {
  const citta = [["Roma", 2, 2, 2.7], ["Siena", 5, 5, 6.1], ["Chiusi", 4, 1, 7.5]];
  const con = (quanti) => nomiVisti({ citta }, { quanti });
  assert.deepEqual(con("nessuno"), []);
  assert.deepEqual(con("pochi"), ["Roma"]);
  assert.deepEqual(con("normali"), ["Roma", "Siena"]);
  assert.deepEqual(con("tanti"), ["Roma", "Siena", "Chiusi"]);
});

test("statistiche: tempo e km per mezzo tornano con i totali, casa non conta tra le citta'", () => {
  const s = statisticheGiro(RETE, MISTO);
  const totale = riepilogoRete(RETE, MISTO);
  assert.deepEqual(s.perMezzo.map((m) => [m.mezzo, m.tratte]), [["aereo", 2], ["treno", 1]]);
  assert.equal(s.perMezzo[0].kmTotali + s.perMezzo[1].kmTotali, totale.kmTotali);
  assert.equal(s.perMezzo[0].minutiTotali + s.perMezzo[1].minutiTotali, totale.minutiTotali);
  assert.equal(s.piuLunga.meta.km, 1452);
  assert.ok(!s.citta.includes(nomeTappa(RETE.luoghi.TRN)));
  assert.equal(new Set(s.citta).size, s.citta.length);
  assert.equal(s.paesi.length, new Set(s.paesi).size);
  assert.equal(s.spostamenti.quanti, 1);
  assert.equal(s.spostamenti.km, totale.tratte[2].spostamento.km);
});

test("statistiche: la tratta piu' rara si sceglie in giorni, e chi non ha frequenza non vale zero", () => {
  const raro = { ...TRENI, mete: { g1: [["g4", 198, 258, 280, [0], [0], 8]], g4: [["g1", 198, 258, 280, [0], [0], 28]] } };
  const andata = [{ id: "g1", mezzo: null, da: null }, { id: "g4", mezzo: "treno", da: "g1" }, { id: "g1", mezzo: "treno", da: "g4" }];
  const s = statisticheGiro(creaRete(MISTI, { treno: raro }), andata);
  assert.equal(testoFrequenza(s.menoFrequente.meta), "2 giorni/sett");
  assert.equal(s.menoFrequente.a.id, "g4");
  assert.equal(s.senzaFrequenza, 0);
  const ferma = { ...MISTI, rotte: [rotta("TRN", "OTP", "stagionale", [{ iata: "W6", voli_sett: null, giorni: null }])] };
  const f = statisticheGiro(creaRete(ferma), giro(["TRN", "OTP"]));
  assert.equal(f.menoFrequente, null);
  assert.equal(f.senzaFrequenza, 1);
});

test("statistiche: una tratta da scegliere non le rompe", () => {
  const s = statisticheGiro(RETE, togliTappa(MISTO, 1));
  assert.deepEqual(s.perMezzo.map((m) => m.mezzo), ["treno"]);
});

const reteVera = () => {
  const leggi = (nome) => JSON.parse(readFileSync(new URL(`../dati/${nome}`, import.meta.url), "utf-8"));
  return creaRete(leggi("dove_vado.json"), { treno: leggi("treni.json") });
};
function ritorniDa(rete, ultima, partenza, opzioni = {}) {
  const da = Object.fromEntries(["aereo", "treno"].map((m) => [m, puntiDiPartenza(rete, ultima, m).scelto?.luogo.id || null]));
  const mete = meteInsieme(rete, da, ultima);
  return { da, mete, gruppi: gruppiRitorno(rete, partenza, mete, opzioni.raggio ?? 150),
    poiCasa: portanoACasa(rete, { ultima, da, partenza, mete, raggio: 150, ...opzioni }) };
}

test("torna a casa, dati veri: i gruppi non si sovrappongono e coprono tutto", () => {
  const rete = reteVera();
  const { mete, gruppi } = ritorniDa(rete, "OTP", "TRN");
  assert.ok(gruppi.diretti.aereo.some((m) => m.id === "TRN"));
  assert.ok(gruppi.vicino.some((m) => m.id === "MXP"));
  assert.ok(gruppi.vicino.every((m) => m.distanza <= 150));
  assert.equal(gruppi.diretti.aereo.length + gruppi.diretti.treno.length + gruppi.vicino.length + gruppi.fuori.length, mete.length);
  // Da Milano citta' tornare a Linate e' tornare a casa, anche con il raggio a zero.
  const milano = Object.values(rete.luoghi).find((l) => l.tipo === "citta" && l.nome === "Milano").id;
  assert.ok(ritorniDa(rete, "OTP", milano, { raggio: 0 }).gruppi.diretti.aereo.some((m) => m.id === "MXP"));
});

test("spostamenti: dentro la stessa citta' non si segnano, tra citta' diverse si'", () => {
  const rete = reteVera();
  const citta = (nome) => Object.values(rete.luoghi).find((l) => l.tipo === "citta" && l.nome === nome);
  assert.ok(stessaCitta(rete.luoghi.MXP, citta("Milano")));
  assert.ok(!stessaCitta(rete.luoghi.TRS, citta("Udine")));
  assert.ok(!stessaCitta(rete.luoghi.BGY, citta("Milano")), "Bergamo e' una citta' a se'");
  const milano = citta("Milano").id;
  const tappe = [{ id: "OTP", mezzo: null, da: null }, { id: "MXP", mezzo: "aereo", da: "OTP" }, { id: citta("Torino").id, mezzo: "treno", da: milano }];
  assert.equal(statisticheGiro(rete, tappe).spostamenti.quanti, 0);
  assert.equal(statisticheGiro(rete, tappe, true).spostamenti.quanti, 1);
});

test("ultima tappa, dati veri: da ogni meta trovata un diretto porta davvero a casa o nel raggio", () => {
  const rete = reteVera();
  const { da, mete, poiCasa } = ritorniDa(rete, "TBS", "TRN");
  assert.ok(poiCasa.size > 5 && poiCasa.size < mete.length);
  for (const [meta, { poi, km, distanza, aCasa }] of poiCasa) {
    assert.ok(mete.some((m) => m.id === meta), `${meta} si raggiunge da qui`);
    assert.ok(trattaDiretta(rete, poi.da, poi.id, poi.mezzo), `${poi.da} > ${poi.id}`);
    assert.ok(km <= 50 || rete.venduto[meta]?.includes(poi.da));
    assert.equal(km === 0, poi.da === meta);
    assert.ok(aCasa || distanza <= 150);
    assert.ok(![da.aereo, da.treno, "TBS"].includes(poi.da), "non si riparte da dove si e' gia'");
  }
});

test("ultima tappa: chi ha un volo attivo per casa c'e' sempre, anche lontano; raggio e vicinanza contano", () => {
  const rete = reteVera();
  const { mete, poiCasa } = ritorniDa(rete, "OTP", "TRN", { raggio: 0 });
  const attesi = mete.filter((m) => m.id !== "TRN" && trattaDiretta(rete, m.id, "TRN", "aereo")?.stato === "attiva");
  assert.ok(attesi.length > 5);
  for (const { id } of attesi) assert.ok(poiCasa.get(id)?.aCasa && poiCasa.get(id).poi.stato === "attiva", id);
  assert.ok([...poiCasa.values()].every((r) => r.aCasa));
  for (const [meta, r] of ritorniDa(rete, "OTP", "TRN", { vicino: 0 }).poiCasa) assert.ok(!r.km || rete.venduto[meta]?.includes(r.poi.da));
});

test("torna a casa: senza treni e senza ritorni non si rompe", () => {
  const rete = creaRete(GIRO);
  assert.deepEqual(gruppiRitorno(rete, "TRN", [], 150), { diretti: { aereo: [] }, vicino: [], piccole: 0, fuori: [] });
  assert.equal(portanoACasa(rete, { ultima: "KEF", da: { aereo: "KEF", treno: null }, partenza: "TRN", mete: [], raggio: 150 }).size, 0);
});

// ---------------------------------------------------------------- autobus

// Gli stessi codici dei treni, piu' Alba: un paese piccolo, raggiunto solo in autobus.
const AUTOBUS = {
  ...TRENI, tipo: "dove_vado_autobus", aziende: ["FlixBus", "КОВШИК ВАСИЛЬ ОЛЕКСАНДРОВИЧ"], copertura: { IT: "parziale", ES: "assente" },
  citta: { g1: TRENI.citta.g1, g3: TRENI.citta.g3, g4: TRENI.citta.g4, g7: { nome: "Alba", paese: "IT", lat: 44.7, lon: 8.03, abitanti: 30000 } },
  mete: {
    g1: [["g4", 240, 250, 280, [0], [0], 28], ["g7", 120, 120, 150, [1], [0], 20], ["g3", null, null, 140, [0], [0], null]],
    g4: [["g1", 240, 250, 280, [0], [0], 2], ["g7", 300, 300, 400, [0], [0], 28]],
    g7: [["g1", 120, 120, 150, [0], [0], 20]],
  },
};
const conBus = (soglia = 50000, minimo = 4) => creaRete(MISTI, { treno: TRENI, autobus: AUTOBUS }, minimo, soglia);
const FILTRI = { attive: true, stagionali: true, paese: "", durata: 0, mezzo: "", testo: "" };

test("autobus: una citta' con treni e autobus e' un posto solo, e ogni file puo' mancare", () => {
  const rete = conBus();
  assert.deepEqual(rete.mezzi, ["aereo", "treno", "autobus"]);
  assert.equal(Object.values(rete.luoghi).filter((l) => l.nome === "Zurigo").length, 1);
  assert.deepEqual(terraDa(rete, "g1"), ["treno", "autobus"]);
  assert.deepEqual(terraDa(rete, "g7"), ["autobus"]);
  assert.equal(controllaTerra(AUTOBUS, "treno"), null, "un file al posto dell'altro non vale");
  const solo = creaRete(MISTI, { treno: null, autobus: AUTOBUS });
  assert.deepEqual(solo.mezzi, ["aereo", "autobus"]);
  assert.deepEqual(meteDaLuogo(solo, "g1", "treno"), []);
  assert.equal(meteDaLuogo(solo, "g1", "autobus").length, 3);
});

test("autobus: le citta' piccole sono nascoste e contate, ma la ricerca le trova", () => {
  const mete = meteInsieme(conBus(), { aereo: null, treno: "g1", autobus: "g1" }, "g1");
  const visti = (filtri) => filtraMete(mete, { ...FILTRI, mezzo: "autobus", ...filtri }).map((m) => m.citta).sort();
  assert.deepEqual(visti(), ["Torino", "Zurigo"]);
  assert.deepEqual(visti({ testo: "alba" }), ["Alba"]);
  assert.equal(meteNascoste(mete, FILTRI).piccole, 1);
  assert.equal(meteNascoste(mete, { ...FILTRI, testo: "alba" }).piccole, 0);
  assert.equal(filtraMete(mete, { ...FILTRI, mezzo: "treno" }).length, 4, "la soglia non tocca i treni");
  assert.ok(meteDaLuogo(conBus(0), "g1", "autobus").every((m) => !m.piccola));
  assert.equal(cercaLuoghi(conBus(), "Alba")[0].id, "g7", "si puo' anche partire da li'");
});

test("autobus: frequenza e durata sconosciute restano vuote, i rari spariscono", () => {
  const rete = conBus();
  const torino = trattaDiretta(rete, "g1", "g3", "autobus");
  assert.equal(testoFrequenza(torino), "");
  assert.equal(torino.durata, null);
  assert.equal(torino.soloAndata, true);
  assert.equal(trattaDiretta(rete, "g4", "g1", "autobus"), null, "2 giorni su 28");
  const s = statisticheGiro(rete, [{ id: "g1", mezzo: null, da: null }, { id: "g3", mezzo: "autobus", da: "g1" }]);
  assert.equal(s.senzaFrequenza, 1);
  assert.equal(s.menoFrequente, null);
  assert.deepEqual(s.perMezzo.map((m) => m.mezzo), ["autobus"]);
});

test("autobus: a casa si torna anche se e' un paesino, gli altri posti piccoli si contano", () => {
  const rete = conBus();
  const mete = meteInsieme(rete, { aereo: null, treno: null, autobus: "g4" }, "g4");
  const daAlba = gruppiRitorno(rete, "g7", mete, 150);
  assert.deepEqual(daAlba.diretti.autobus.map((m) => m.id), ["g7"]);
  const daTorino = gruppiRitorno(rete, "g3", mete, 150);
  assert.deepEqual([daTorino.vicino.length, daTorino.piccole], [0, 1]);
  const poi = (partenza) => portanoACasa(rete, { ultima: "g1", da: { aereo: null, treno: "g1", autobus: "g1" }, partenza, mete: meteInsieme(rete, { treno: "g1", autobus: "g1" }, "g1"), raggio: 100 });
  assert.equal(poi("g7").get("g4").poi.mezzo, "autobus");
});

test("le navette per l'aeroporto della stessa citta' restano in lista, ma in fondo", () => {
  const mete = meteInsieme(conBus(0), { aereo: null, treno: "g1", autobus: "g1" }, "g1");
  assert.equal(mete.at(-1).id, "MXP");
});

test("autobus: testi e linea", () => {
  const rete = conBus();
  assert.equal(perCheNulla(rete, "MAD", "autobus", 50), "Dati degli autobus non disponibili per questo paese.");
  assert.match(perCheNulla(rete, "GOA", "autobus", 50), /fermate con autobus/);
  assert.equal(nomeAzienda("STUDENT AGENCY k.s."), "RegioJet");
  assert.equal(nomeAzienda("Interbus S.R.L."), "Interbus");
  assert.equal(nomeAzienda("КОВШИК ВАСИЛЬ ОЛЕКСАНДРОВИЧ"), "Operatore locale");
  const { g1, g4 } = rete.luoghi;
  const [mezzo] = puntiTratta(g1, g4, "autobus").slice(6);
  assert.ok(distanzaKm({ lat: mezzo[0], lon: mezzo[1] }, { lat: (g1.lat + g4.lat) / 2, lon: (g1.lon + g4.lon) / 2 }) > 2, "non copre la linea del treno");
});

test("autobus, dati veri: luoghi uniti ai treni, Tallinn-Riga, e la soglia dimezza la lista di Milano", () => {
  const leggi = (nome) => JSON.parse(readFileSync(new URL(`../dati/${nome}.json`, import.meta.url), "utf8"));
  const file = { treno: controllaTerra(leggi("treni"), "treno"), autobus: controllaTerra(leggi("autobus"), "autobus") };
  const rete = creaRete(leggi("dove_vado"), file, 4, 50000);
  assert.deepEqual(rete.mezzi, ["aereo", "treno", "autobus"]);
  const citta = (nome) => cercaLuoghi(rete, nome, 8, "treno").find((l) => l.tipo === "citta").id;
  assert.ok(trattaDiretta(rete, citta("Tallinn"), citta("Riga"), "autobus"));
  assert.ok(trattaDiretta(rete, citta("Milano"), citta("Torino"), "autobus"));
  const mete = meteInsieme(rete, { aereo: null, treno: null, autobus: citta("Milano") }, null);
  const { piccole } = meteNascoste(mete, FILTRI);
  assert.ok(piccole > 20 && filtraMete(mete, FILTRI).length + piccole === mete.length);
  assert.equal(puntiDiPartenza(rete, "MXP", "autobus").scelto.luogo.nome, "Milano");
  const inizio = performance.now();
  const da = { aereo: "LIN", treno: citta("Milano"), autobus: citta("Milano") };
  const ritorni = portanoACasa(rete, { ultima: citta("Milano"), da, partenza: "OTP", mete: meteInsieme(rete, da, null), raggio: 150 });
  assert.ok(ritorni.size > 50);
  assert.ok(performance.now() - inizio < 1500, "deve restare svelto anche con migliaia di posti");
});

// ---------------------------------------------------------------- traghetti

// Da Zurigo per finta: un porto suo (p-porto) senza abitanti, una linea estiva e una senza giorni.
const TRAGHETTI = {
  ...TRENI, tipo: "dove_vado_traghetti", aziende: ["Moby"], copertura: { IT: "parziale", ES: "assente" },
  citta: { g1: TRENI.citta.g1, g4: TRENI.citta.g4, "p-porto": { nome: "Porto finto", paese: "IT", lat: 44.7, lon: 8.03, abitanti: null } },
  mete: {
    g1: [["g4", 600, 600, 280, [0], [0], null, 1], ["p-porto", 120, 120, 150, [0], [0], null, 0]],
    g4: [["g1", 600, 600, 280, [0], [0], null, 1]],
    "p-porto": [["g1", 120, 120, 150, [0], [0], 28, 0]],
  },
};
const conNavi = () => creaRete(MISTI, { treno: TRENI, traghetto: TRAGHETTI }, 4, 50000);

test("traghetti: i porti sono luoghi, e quelli piccoli non si nascondono", () => {
  const rete = conNavi();
  assert.deepEqual(rete.mezzi, ["aereo", "treno", "traghetto"]);
  assert.equal(rete.luoghi["p-porto"].nome, "Porto finto");
  const mete = meteDaLuogo(rete, "g1", "traghetto");
  assert.deepEqual(mete.map((m) => [m.id, m.piccola, m.stato]).sort(), [["g4", false, "stagionale"], ["p-porto", false, "attiva"]]);
  assert.equal(testoStato(mete.find((m) => m.id === "g4")), "stagionale, di solito d'estate");
  assert.equal(testoFrequenza(mete[0]), "");
});

test("traghetti: le linee estive seguono il filtro Stagionali e la durata massima", () => {
  const mete = meteDaLuogo(conNavi(), "g1", "traghetto");
  const visti = (filtri) => filtraMete(mete, { ...FILTRI, ...filtri }).map((m) => m.id).sort();
  assert.deepEqual(visti(), ["g4", "p-porto"]);
  assert.deepEqual(visti({ stagionali: false }), ["p-porto"]);
  assert.deepEqual(visti({ attive: false }), ["g4", "p-porto"], "'Voli attivi' riguarda solo i voli");
  assert.deepEqual(visti({ durata: 4 }), ["p-porto"]);
});

test("traghetti: un ritorno solo estivo vale meno di uno che c'e' adesso", () => {
  const rete = creaRete(MISTI, { traghetto: TRAGHETTI });
  const poi = (partenza, ultima, meta) => portanoACasa(rete, { ultima, da: { traghetto: ultima }, partenza, mete: [{ id: meta }], raggio: 0 }).get(meta)?.poi;
  assert.equal(poi("g1", "p-porto", "g4").stato, "stagionale");
  assert.equal(poi("g1", "g4", "p-porto").stato, "attiva");
});

test("traghetti: lontano dal mare lo dice, e la linea non copre l'aereo", () => {
  const rete = conNavi();
  assert.match(perCheNulla(rete, "MAD", "traghetto", 50), /non ci sono porti/);
  const { g1, g4 } = rete.luoghi;
  assert.notDeepEqual(puntiTratta(g1, g4, "traghetto")[6], puntiTratta(g1, g4, "aereo")[12]);
});

test("traghetti, dati veri: Helsinki-Tallinn, le stesse citta' degli altri mezzi, e Malpensa senza porti", () => {
  const leggi = (nome) => JSON.parse(readFileSync(new URL(`../dati/${nome}.json`, import.meta.url), "utf8"));
  const file = Object.fromEntries([["treno", "treni"], ["autobus", "autobus"], ["traghetto", "traghetti"]].map(([m, n]) => [m, controllaTerra(leggi(n), m)]));
  const rete = creaRete(leggi("dove_vado"), file, 4, 50000);
  const citta = (nome) => cercaLuoghi(rete, nome, 8, "treno").find((l) => l.tipo === "citta" && l.nome === nome).id;
  assert.ok(trattaDiretta(rete, citta("Helsinki"), citta("Tallinn"), "traghetto"));
  assert.deepEqual(terraDa(rete, citta("Tallinn")), ["treno", "autobus", "traghetto"]);
  assert.ok(trattaDiretta(rete, citta("Pireo"), "JTR", "traghetto"), "Santorini e' il suo aeroporto");
  assert.equal(puntiDiPartenza(rete, "MXP", "traghetto").scelto, null);
  assert.ok(puntiDiPartenza(rete, "GOA", "traghetto").scelto.luogo.nome === "Genova");
});

// ---------------------------------------------------------------- spostamenti a mano

test("a mano: nome, durata e km si puliscono, e cio' che manca resta vuoto", () => {
  assert.deepEqual(spostamentoAMano("g1", "g4", { nome: "  Noleggio   auto ", durata: 90, km: 300 }),
    { id: "g4", mezzo: "mano", da: "g1", nome: "Noleggio auto", durata: 90, km: 300 });
  const vuoto = spostamentoAMano("g1", "g4", { nome: " ", durata: 0, km: NaN });
  assert.deepEqual([vuoto.nome, vuoto.durata, vuoto.km], ["Per conto mio", null, null]);
  assert.equal(spostamentoAMano("g1", "g4", { nome: "x".repeat(99) }).nome.length, 40);
});

test("a mano: conta nei totali, senza durata il tempo e' un minimo, e non e' una frequenza ignota", () => {
  const tappe = (dati) => [{ id: "g1", mezzo: null, da: null }, spostamentoAMano("g1", "g4", { nome: "Bici", ...dati })];
  const intero = riepilogoRete(RETE, tappe({ durata: 90, km: 300 }));
  assert.deepEqual([intero.kmTotali, intero.minutiTotali, intero.durataCompleta], [300, 90, true]);
  const senza = riepilogoRete(RETE, tappe({}));
  assert.ok(senza.kmTotali > 0 && senza.tratte[0].meta.kmStimati);
  assert.equal(senza.durataCompleta, false);
  const numeri = statisticheGiro(RETE, tappe({}));
  assert.deepEqual([numeri.perMezzo.map((m) => m.mezzo), numeri.senzaFrequenza, numeri.menoFrequente], [["mano"], 0, null]);
});

test("a mano: togliendo un'altra tappa resta, togliendo quella prima la tratta e' da scegliere", () => {
  const tappe = [...giro(["TRN", "OTP"]), spostamentoAMano("OTP", "g4", { nome: "Bici" }), { id: "g1", mezzo: "treno", da: "g4" }];
  assert.equal(togliTappa(tappe, 3)[2].nome, "Bici");
  assert.equal(togliTappa(tappe, 1)[1].mezzo, null);
});

// ---------------------------------------------------------------- tutti i luoghi in partenza

test("partenze: tutti insieme, ogni posto una volta, col segno del mezzo piu' raro", () => {
  const rete = conNavi();
  const tutti = luoghiDiPartenza(rete, "", 0);
  assert.equal(new Set(tutti.map((p) => p.luogo.id)).size, tutti.length);
  const segno = Object.fromEntries(tutti.map((p) => [p.luogo.id, p.mezzo]));
  assert.deepEqual([segno.TRN, segno.g1, segno["p-porto"]], ["aereo", "traghetto", "traghetto"]);
  for (const mezzo of rete.mezzi) for (const p of luoghiDiPartenza(rete, mezzo, 0)) assert.ok(segno[p.luogo.id]);
  assert.ok(luoghiDiPartenza(rete, "", 1e9).some((p) => p.luogo.id === "p-porto"), "i porti non hanno soglia");
  assert.ok(!luoghiDiPartenza(rete, "treno", 1e9).length);
  assert.equal(elencoMezzi(rete, "g1"), "treno e traghetto");
});

// ---------------------------------------------------------------- viaggi salvati

const VIAGGIO = { nome: "Prova", tappe: MISTO, fase: "tappe", ritornoAggiunto: false, raggio: 100 };
const taccuino = (iniziale = null) => {
  let testo = iniziale;
  return { getItem: () => testo, setItem: (chiave, valore) => { testo = valore; } };
};

test("salvati: si rileggono uguali, il piu' recente per primo, e aggiornando non si sdoppiano", () => {
  const memoria = taccuino();
  const primo = salvaViaggio(memoria, RETE, VIAGGIO);
  const secondo = salvaViaggio(memoria, RETE, { ...VIAGGIO, nome: "  Altro   giro " });
  assert.deepEqual(leggiViaggi(memoria).map((v) => v.nome), ["Altro giro", "Prova"]);
  assert.ok(stessoViaggio(leggiViaggi(memoria)[1], VIAGGIO));
  assert.ok(!stessoViaggio(primo, { ...VIAGGIO, fase: "chiuso" }));
  salvaViaggio(memoria, RETE, { ...VIAGGIO, id: primo.id, nome: "Nuovo nome" });
  assert.deepEqual(leggiViaggi(memoria).map((v) => v.nome), ["Nuovo nome", "Altro giro"]);
  togliViaggio(memoria, secondo.id);
  assert.equal(leggiViaggi(memoria).length, 1);
  rimettiViaggio(memoria, secondo, 1);
  assert.deepEqual(leggiViaggi(memoria).map((v) => v.nome), ["Nuovo nome", "Altro giro"]);
});

test("salvati: memoria assente, piena o rovinata non rompe nulla", () => {
  assert.deepEqual(leggiViaggi(null), []);
  assert.equal(salvaViaggio(null, RETE, VIAGGIO), null);
  assert.deepEqual(leggiViaggi(taccuino("{rotto")), []);
  const memoria = taccuino();
  const buono = salvaViaggio(memoria, RETE, VIAGGIO);
  const guasti = [null, { ...buono, tappe: [] }, { ...buono, luoghi: {} }, { ...buono, tappe: [{ id: "TRN", mezzo: null }, { id: "OTP", mezzo: "razzo", da: "TRN" }] }];
  assert.deepEqual(leggiViaggi(taccuino(JSON.stringify({ versione: 1, viaggi: [...guasti, buono] }))).map((v) => v.id), [buono.id]);
});

test("salvati: un luogo o una tratta spariti dai dati si segnalano, e il viaggio si apre lo stesso", () => {
  const viaggio = salvaViaggio(taccuino(), RETE, VIAGGIO);
  assert.equal(tratteSparite(RETE, viaggio.tappe), 0);
  const senza = { ...MISTI, aeroporti: { ...MISTI.aeroporti }, rotte: MISTI.rotte.filter((r) => r.a !== "OTP" && r.da !== "OTP") };
  delete senza.aeroporti.OTP;
  const rete = creaRete(senza, { treno: TRENI });
  aggiungiLuoghi(rete, [viaggio]);
  assert.equal(tratteSparite(rete, viaggio.tappe), 2);
  assert.equal(nomeTappa(rete.luoghi.OTP), nomeTappa(RETE.luoghi.OTP));
  const soloAerei = creaRete(MISTI);
  aggiungiLuoghi(soloAerei, [viaggio]);
  assert.equal(tratteSparite(soloAerei, viaggio.tappe), 0, "se manca il file dei treni non si puo' dire");
  assert.ok(!cercaLuoghi(soloAerei, soloAerei.luoghi.g4.nome).some((l) => l.id === "g4"), "da un luogo aggiunto cosi' non si parte");
});

test("salvati: il nome proposto e' il percorso, corto", () => {
  assert.equal(nomeProposto(["Milano", "Milano", "Vienna"]), "Milano > Vienna");
  const lungo = nomeProposto(["Torino", ...Array(12).fill(0).map((_, i) => `Bucarest ${i}`), "Roma"]);
  assert.equal(lungo, "Torino > … > Roma");
});

test("dati veri: con Tutti la ricerca mette prima i posti piu' collegati", () => {
  const nomi = cercaLuoghi(reteVera(), "mila", 8, "").map((l) => l.nome);
  assert.equal(nomi[0], "Milano");
  assert.ok(nomi.indexOf("Milano Malpensa") < nomi.indexOf("Milas") || !nomi.includes("Milas"));
});

// ---------------------------------------------------------------- piu' aeroporti nella stessa citta'

test("dati veri: da Orly si riparte anche da Charles de Gaulle, senza doppioni", () => {
  const rete = reteVera();
  const citta = aeroportiCitta(rete, "ORY");
  assert.ok(citta.includes("ORY") && citta.includes("CDG") && !citta.includes("LYS"));
  assert.ok(aeroportiCitta(rete, "MXP").includes("BGY") && aeroportiCitta(rete, "BGY").includes("MXP"));
  assert.deepEqual(aeroportiCitta(rete, "TRN"), ["TRN"]);
  const da = { aereo: "ORY" };
  const [una, insieme] = [[], ["CDG"]].map((altri) => meteInsieme(rete, da, "ORY", "importanza", altri).filter((m) => m.mezzo === "aereo"));
  assert.ok(insieme.length > una.length && new Set(insieme.map((m) => m.id)).size === insieme.length);
  assert.ok(!insieme.some((m) => ["ORY", "CDG"].includes(m.id)));
  for (const m of insieme) {
    const singole = ["ORY", "CDG"].map((a) => meteDaLuogo(rete, a, "aereo").find((x) => x.id === m.id)).filter(Boolean);
    assert.equal(m.partenze?.length ?? 1, singole.length);
    assert.equal(m.stato === "attiva", singole.some((x) => x.stato === "attiva"));
    if (singole.every((x) => x.stato === "attiva")) assert.equal(m.voliSett || 0, singole.reduce((n, x) => n + (x.voliSett || 0), 0));
    if (m.partenze) assert.deepEqual(m.partenze.map((x) => x.da), ["ORY", "CDG"]);
  }
});

// ---------------------------------------------------------------- condividere

test("condividi: il testo ha tutte le tratte in ordine, e gli spostamenti", () => {
  const { tratte } = riepilogoRete(RETE, MISTO);
  const righe = righeViaggio(RETE, MISTO, tratte, () => true);
  assert.deepEqual(righe.map((r) => r.tipo).join(), "tappa,tratta,tappa,tratta,tappa,spostamento,tratta,tappa");
  const testo = testoViaggio({ titolo: "Prova", righe, totale: "3 tratte", fine: "Ritorno.", indirizzo: "esempio.it" });
  assert.match(testo, /^Prova\n\n1\. Torino > Bucarest Otopeni, in aereo\n/);
  assert.match(testo, /3\. .* in treno\n/);
  assert.match(testo, /km per conto proprio fino a /);
  assert.match(testo, /Controlla ogni tratta prima di prenotare[^]*https:\/\/esempio\.it\/$/);
  const aMano = [...giro(["TRN"]), spostamentoAMano("TRN", "OTP", { nome: "Bici" })];
  const scritto = righeViaggio(RETE, aMano, riepilogoRete(RETE, aMano).tratte, () => true)[1];
  assert.match(scritto.dettagli, /scritto a mano/, "chi riceve non l'ha scritto lui");
});

test("condividi: una lista lunga si divide sulle tappe, senza perdere niente", () => {
  const lunga = (tratte) => Array.from({ length: tratte * 2 + 1 }, (_, i) => ({ tipo: i % 2 ? "tratta" : "tappa", n: i }));
  const misura = (righe, prima, ultima) => righe.length * 50 + (prima ? 400 : 0) + (ultima ? 100 : 0);
  assert.equal(dividiRighe(lunga(6), misura, 1450).length, 1);
  for (const tratte of [1, 13, 20, 47]) {
    const parti = dividiRighe(lunga(tratte), misura, 1450);
    parti.forEach((righe, i) => {
      assert.ok(misura(righe, i === 0, i === parti.length - 1) <= 1450);
      assert.equal(righe[0].tipo, "tappa");
      if (i) assert.equal(righe[0], parti[i - 1].at(-1), "la tappa del taglio si ripete");
    });
    assert.deepEqual(parti.flatMap((righe, i) => righe.slice(i ? 1 : 0).map((r) => r.n)), lunga(tratte).map((r) => r.n));
  }
  assert.equal(dividiRighe(lunga(3), () => 9999, 1450).length, 3, "una tratta troppo alta non blocca tutto");
});

test("condividi: le statistiche a righe, con il segno del mezzo", () => {
  const righe = righeStatistiche(statisticheGiro(RETE, MISTO), MISTO.length);
  assert.ok(righe.some((r) => r.mezzo === "aereo") && righe.some((r) => r.mezzo === "treno"));
  assert.ok(righe.every((r) => r.nome && r.testo && !/undefined|null/.test(r.testo)));
});

test("condividi: nome del file pulito", () => {
  assert.equal(nomeFile("Torino", "lista-1-di-3"), "dove-vado-torino-lista-1-di-3.png");
  assert.equal(nomeFile("Torino > Città di Castello: 2/3"), "dove-vado-torino-citta-di-castello-2-3.png");
  assert.equal(nomeFile("???"), "dove-vado-viaggio.png");
});

test("condividi: la mappa contiene tutti i punti, anche se sono vicinissimi", () => {
  for (const punti of [[[45, 7], [60, 25], [38, -9]], [[45, 7], [45.01, 7.01]], [[45, 7]]]) {
    const { proietta, zoom } = inquadratura(punti, 540, 400);
    for (const [lat, lon] of punti) {
      const { x, y } = proietta(lat, lon);
      assert.ok(x >= 45 && x <= 495 && y >= 45 && y <= 355);
    }
    assert.ok(zoom <= 7);
  }
});
