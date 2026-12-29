// Logica del sito senza mappa e senza pagina: si puo' provare con i test automatici.

export const TIPO_DATI = "dove_volo_dati";
export const VERSIONE_FORMATO = 1;

// I dati dicono "Turin" e "Milan": in italiano si mostra e si cerca "Torino" e "Milano".
const NOMI_ITALIANI = {
  "Amsterdam": "Amsterdam", "Athens": "Atene", "Barcelona": "Barcellona",
  "Basel, Switzerland/Mulhouse": "Basilea", "Belgrade": "Belgrado", "Brussels": "Bruxelles",
  "Bucharest": "Bucarest", "Chania": "La Canea", "Cologne": "Colonia", "Copenhagen": "Copenaghen",
  "Dublin": "Dublino", "Dusseldorf": "Düsseldorf", "Edinburgh": "Edimburgo", "Florence": "Firenze",
  "Frankfurt": "Francoforte", "Gdansk": "Danzica", "Geneva": "Ginevra", "Genoa": "Genova",
  "Gothenburg": "Göteborg", "Hamburg": "Amburgo", "Hanover": "Hannover", "Izmir": "Smirne",
  "Kerkyra": "Corfù", "Krakow": "Cracovia", "Lamezia-Terme": "Lamezia Terme", "Lisbon": "Lisbona",
  "Ljubljana": "Lubiana", "London": "Londra", "Luxembourg": "Lussemburgo", "Lyon": "Lione",
  "Marseille": "Marsiglia", "Menorca": "Minorca", "Milan": "Milano", "Moscow": "Mosca",
  "Munich": "Monaco di Baviera", "Naples": "Napoli", "Nice": "Nizza", "Nuremberg": "Norimberga",
  "Palma de Mallorca": "Palma di Maiorca", "Paris": "Parigi", "Prague": "Praga", "Rhodes": "Rodi",
  "Rome": "Roma", "Saint Petersburg": "San Pietroburgo", "Salzburg": "Salisburgo",
  "Santiago De Compostela": "Santiago de Compostela", "Sevilla": "Siviglia", "Split": "Spalato",
  "Stockholm": "Stoccolma", "Strasbourg": "Strasburgo", "Stuttgart": "Stoccarda",
  "Thessaloniki": "Salonicco", "Toulouse": "Tolosa", "Turin": "Torino", "Venice": "Venezia",
  "Warsaw": "Varsavia", "Wroclaw": "Breslavia", "Yerevan": "Erevan", "Zagreb": "Zagabria",
  "Zakinthos": "Zante", "Zurich": "Zurigo",
};

// Citta' con piu' aeroporti: si mostra quale. Un test sui dati veri controlla che nessun nome resti doppio.
// Cercando la citta' si trovano tutti, cercando il nome dell'aeroporto si trova quello.
const NOMI_AEROPORTI = {
  MXP: "Milano Malpensa", LIN: "Milano Linate", BGY: "Milano Bergamo",
  FCO: "Roma Fiumicino", CIA: "Roma Ciampino",
  VCE: "Venezia Marco Polo", TSF: "Venezia Treviso",
  LHR: "Londra Heathrow", LGW: "Londra Gatwick", STN: "Londra Stansted", LTN: "Londra Luton", LCY: "Londra City",
  CDG: "Parigi Charles de Gaulle", ORY: "Parigi Orly", BVA: "Parigi Beauvais",
  IST: "Istanbul Arnavutköy", SAW: "Istanbul Sabiha Gökçen",
  BRU: "Bruxelles Zaventem", CRL: "Bruxelles Charleroi",
  NRN: "Düsseldorf Weeze",
  ARN: "Stoccolma Arlanda", BMA: "Stoccolma Bromma", NYO: "Stoccolma Skavsta", VST: "Stoccolma Västerås",
  CPH: "Copenaghen Kastrup", RKE: "Copenaghen Roskilde",
  TFN: "Tenerife Nord", TFS: "Tenerife Sud",
  OTP: "Bucarest Otopeni", BBU: "Bucarest Băneasa",
  WAW: "Varsavia Chopin", RDO: "Varsavia Radom",
  SVO: "Mosca Šeremet'evo", DME: "Mosca Domodedovo", VKO: "Mosca Vnukovo",
  LBC: "Amburgo Lubecca",
  PIK: "Glasgow Prestwick",
  BFS: "Belfast International", BHD: "Belfast City",
  KEF: "Reykjavik Keflavik", RKV: "Reykjavik Città",
  LSI: "Shetland Sumburgh", LWK: "Shetland Tingwall",
  BES: "Brest (Francia)", BQT: "Brest (Bielorussia)", // due citta' diverse con lo stesso nome
};

const GIORNI_ESTESI = ["lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato", "domenica"];

export function normalizza(testo) {
  return (testo || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

// Il nome di un aeroporto: "Milano Malpensa". Per la citta' intera c'e' `nome` nella rete.
export function nomeAeroporto(aeroporto, codice) {
  return NOMI_AEROPORTI[codice] || NOMI_ITALIANI[aeroporto.citta] || aeroporto.citta || aeroporto.nome;
}

export function controllaDati(dati) {
  if (!dati || dati.tipo !== TIPO_DATI) throw new Error("Il file dei dati non è di Dove_Volo.");
  if (dati.versione_formato !== VERSIONE_FORMATO) {
    throw new Error(`Formato dei dati non gestito: ${dati.versione_formato}.`);
  }
  return dati;
}

function visibile(rotta) {
  return rotta.stato !== "nascosta";
}

// Le citta' con i loro aeroporti e le rotte in partenza da ognuno. Una tappa del giro e' una citta'.
// Un aeroporto puo' valere per due citta': Bergamo e' Bergamo, ma anche Milano.
export function creaRete(dati) {
  // Un file senza citta' funziona lo stesso: ogni aeroporto fa citta' da solo.
  const gruppi = dati.citta || Object.fromEntries(Object.entries(dati.aeroporti).map(([codice, a]) => (
    [codice, { nome: a.citta || a.nome, paese: a.paese, lat: a.lat, lon: a.lon, aeroporti: [codice] }]
  )));
  const rotteDa = {};
  for (const rotta of dati.rotte) {
    if (visibile(rotta)) (rotteDa[rotta.da] ||= []).push(rotta);
  }
  const citta = {};
  const diAeroporto = {};
  const perNome = {};
  for (const [id, gruppo] of Object.entries(gruppi)) {
    const nome = NOMI_ITALIANI[gruppo.nome] || gruppo.nome;
    const partenze = gruppo.aeroporti.reduce((totale, a) => totale + (rotteDa[a]?.length || 0), 0);
    citta[id] = { ...gruppo, id, nome, nomeOriginale: gruppo.nome, partenze };
    for (const a of gruppo.aeroporti) (diAeroporto[a] ||= []).push(id);
    (perNome[nome] ||= []).push(citta[id]);
  }
  // Due citta' diverse con lo stesso nome: Brest in Francia e in Bielorussia.
  for (const omonime of Object.values(perNome)) {
    if (omonime.length > 1) omonime.forEach((c) => { c.nome = `${c.nome} (${nomePaese(c.paese)})`; });
  }
  return { dati, citta, diAeroporto, rotteDa };
}

// "TRN · Torino" con un aeroporto solo, "Milano (BGY, LIN, MXP)" con piu' di uno.
export function testoCitta(citta) {
  return citta.aeroporti.length === 1
    ? `${citta.aeroporti[0]} · ${citta.nome}`
    : `${citta.nome} (${citta.aeroporti.join(", ")})`;
}

const INGLESE_DA_ITALIANO = Object.fromEntries(
  Object.entries(NOMI_ITALIANI).map(([inglese, italiano]) => [normalizza(italiano), inglese]),
);

function punteggioRicerca(richiesta, codice, aeroporto) {
  if (normalizza(codice) === richiesta) return 0;
  const citta = [nomeAeroporto(aeroporto, codice), NOMI_ITALIANI[aeroporto.citta], aeroporto.citta].map(normalizza);
  if (citta.some((c) => c.startsWith(richiesta))) return 1;
  if (normalizza(codice).startsWith(richiesta)) return 2;
  if (citta.some((c) => c.includes(` ${richiesta}`))) return 3;
  const nome = normalizza(aeroporto.nome);
  if (nome.startsWith(richiesta) || nome.includes(` ${richiesta}`)) return 4;
  // "Torino" deve trovare "Turin Airport" anche se il dato sulla citta' manca o e' il nome del comune.
  const inglese = normalizza(INGLESE_DA_ITALIANO[richiesta]);
  if (inglese && (nome.startsWith(inglese) || nome.includes(` ${inglese}`))) return 4;
  if (citta.some((c) => c.includes(richiesta)) || nome.includes(richiesta)) return 5;
  return null;
}

function punteggioCitta(richiesta, citta, aeroporti) {
  const nomi = [citta.nome, citta.nomeOriginale].map(normalizza);
  const punteggi = citta.aeroporti.map((a) => punteggioRicerca(richiesta, a, aeroporti[a])).filter((p) => p !== null);
  if (nomi.includes(richiesta)) punteggi.push(0.5); // dopo il codice esatto, prima di tutto il resto
  else if (nomi.some((n) => n.startsWith(richiesta))) punteggi.push(1);
  if (!punteggi.length) return null;
  // Cercando BGY viene prima Bergamo, che ha solo quello, e poi Milano.
  const migliore = Math.min(...punteggi);
  return migliore === 0 ? citta.aeroporti.length / 100 : migliore;
}

// Trova le citta' per nome, in italiano o in inglese, per codice o per nome di un loro aeroporto.
export function cercaCitta(rete, testo, limite = 8) {
  const richiesta = normalizza(testo);
  if (!richiesta) return [];
  return Object.values(rete.citta)
    .map((citta) => ({ citta, punteggio: punteggioCitta(richiesta, citta, rete.dati.aeroporti) }))
    .filter(({ punteggio }) => punteggio !== null)
    .sort((a, b) => a.punteggio - b.punteggio || b.citta.partenze - a.citta.partenze || a.citta.nome.localeCompare(b.citta.nome, "it"))
    .slice(0, limite)
    .map(({ citta }) => citta);
}

// Sette valori da lunedi' a domenica, oppure null se i giorni non si conoscono.
function unisciGiorni(compagnie) {
  const conGiorni = compagnie.filter((c) => c.giorni);
  if (!conGiorni.length) return null;
  return Array.from({ length: 7 }, (_, i) => conGiorni.some((c) => c.giorni[i] === "1"));
}

// Le frequenze possono mancare: vuote, mai zero.
function sommaVoli(compagnie) {
  const conVoli = compagnie.filter((c) => c.voli_sett);
  return conVoli.length ? conVoli.reduce((totale, c) => totale + c.voli_sett, 0) : null;
}

function perVoliDecrescenti(a, b) {
  return (b.voli_sett || 0) - (a.voli_sett || 0) || a.nome.localeCompare(b.nome, "it");
}

function creaVolo(dati, rotta) {
  const compagnie = rotta.compagnie
    .map((c) => ({ ...c, nome: dati.compagnie[c.iata] || c.nome || c.iata || "Compagnia non indicata" }))
    .sort(perVoliDecrescenti);
  return {
    da: rotta.da,
    a: rotta.a,
    stato: rotta.stato,
    km: rotta.km,
    durata: rotta.durata_min,
    compagnie,
    voliSett: sommaVoli(compagnie),
    giorni: unisciGiorni(compagnie),
    vistaUltima: rotta.vista_ultima,
    stagionaleWiki: Boolean(rotta.stagionale_wiki),
    periodo: rotta.periodo || null,
  };
}

function primaAttiviPoiFrequenti(a, b) {
  return (a.stato === "attiva" ? 0 : 1) - (b.stato === "attiva" ? 0 : 1) || (b.voliSett || 0) - (a.voliSett || 0);
}

// La stessa compagnia puo' volare da piu' aeroporti della stessa citta': si conta una volta, con i voli sommati.
function unisciCompagnie(voli) {
  const unite = new Map();
  for (const c of voli.flatMap((v) => v.compagnie)) {
    const chiave = c.iata || c.nome;
    const gia = unite.get(chiave);
    unite.set(chiave, gia ? { ...gia, voli_sett: (gia.voli_sett || 0) + (c.voli_sett || 0) || null } : { ...c });
  }
  return [...unite.values()].sort(perVoliDecrescenti);
}

// Una citta' raggiunta con uno o piu' voli diretti tra i rispettivi aeroporti.
// Stato, km, durata e periodo sono del volo piu' frequente; voli e giorni sommano quelli con lo stesso stato.
function creaMeta(citta, voli) {
  const ordinati = [...voli].sort((a, b) => primaAttiviPoiFrequenti(a, b) || a.da.localeCompare(b.da) || a.a.localeCompare(b.a));
  const [principale] = ordinati;
  const attiva = principale.stato === "attiva";
  const contati = ordinati.filter((v) => (v.stato === "attiva") === attiva);
  const conGiorni = contati.filter((v) => v.giorni);
  return {
    ...principale,
    id: citta.id,
    citta: citta.nome,
    paese: citta.paese,
    lat: citta.lat,
    lon: citta.lon,
    voli: ordinati,
    partenze: [...new Set(ordinati.map((v) => v.da))],
    arrivi: [...new Set(ordinati.map((v) => v.a))],
    compagnie: unisciCompagnie(contati),
    voliSett: contati.reduce((totale, v) => totale + (v.voliSett || 0), 0) || null,
    giorni: conGiorni.length ? conGiorni[0].giorni.map((_, i) => conGiorni.some((v) => v.giorni[i])) : null,
  };
}

function voliDa(rete, partenza) {
  const perCitta = new Map();
  for (const aeroporto of rete.citta[partenza].aeroporti) {
    for (const rotta of rete.rotteDa[aeroporto] || []) {
      const volo = creaVolo(rete.dati, rotta);
      for (const arrivo of rete.diAeroporto[rotta.a]) {
        if (arrivo === partenza) continue;
        if (!perCitta.has(arrivo)) perCitta.set(arrivo, []);
        perCitta.get(arrivo).push(volo);
      }
    }
  }
  return perCitta;
}

// Le citta' raggiungibili senza cambiare, da qualsiasi aeroporto della citta' di partenza.
export function meteDa(rete, partenza) {
  return [...voliDa(rete, partenza)]
    .map(([id, voli]) => creaMeta(rete.citta[id], voli))
    .sort((a, b) => primaAttiviPoiFrequenti(a, b) || a.citta.localeCompare(b.citta, "it"));
}

export function collegate(rete, da, a) {
  return rete.citta[da].aeroporti.some((x) => (rete.rotteDa[x] || []).some((r) => rete.diAeroporto[r.a].includes(a)));
}

// Toglie una tappa dal giro. Il giro deve restare fatto solo di voli diretti: se dopo il taglio
// due tappe vicine non hanno un volo diretto, da li' in poi le tappe vengono tolte e segnalate.
export function togliTappa(rete, tappe, indice) {
  const rimaste = tappe.filter((_, i) => i !== indice);
  const giro = [];
  for (let i = 0; i < rimaste.length; i++) {
    const precedente = giro[giro.length - 1];
    if (rimaste[i] === precedente) continue; // A > B > A senza B: resta una A sola
    if (precedente && !collegate(rete, precedente, rimaste[i])) {
      return { tappe: giro, tolte: rimaste.slice(i), da: precedente, a: rimaste[i] };
    }
    giro.push(rimaste[i]);
  }
  return { tappe: giro, tolte: [], da: null, a: null };
}

export function testoTappeTolte(rete, { tolte, da, a }) {
  if (!tolte.length) return "";
  const nome = (id) => rete.citta[id].nome;
  return `Ho tolto anche ${tolte.map(nome).join(", ")}: da ${nome(da)} a ${nome(a)} non c'è un volo diretto.`;
}

export function distanzaKm(a, b) {
  const rad = (gradi) => (gradi * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
}

// I voli che dall'ultima tappa riportano vicino alla partenza, divisi tra dentro e fuori dal raggio.
// La distanza e' tra la citta' di partenza e l'aeroporto d'arrivo: Malpensa puo' essere dentro e Bergamo fuori,
// e allora "Milano" vale solo con Malpensa.
export function trovaRitorni(rete, tappe, raggio) {
  const partenza = rete.citta[tappe[0]];
  const dentro = [];
  const fuori = [];
  for (const [id, tutti] of voliDa(rete, tappe[tappe.length - 1])) {
    // Partendo da Bergamo, atterrare a BGY e' tornare a Bergamo: non si propone di nuovo come "Milano".
    const voli = id === partenza.id ? tutti : tutti.filter((v) => !partenza.aeroporti.includes(v.a));
    if (!voli.length) continue;
    const conDistanza = voli.map((v) => ({
      ...v, distanza: id === partenza.id ? 0 : distanzaKm(partenza, rete.dati.aeroporti[v.a]),
    }));
    const vicini = conDistanza.filter((v) => v.distanza <= raggio);
    const scelti = vicini.length ? vicini : conDistanza;
    const meta = { ...creaMeta(rete.citta[id], scelti), distanza: Math.min(...scelti.map((v) => v.distanza)) };
    (vicini.length ? dentro : fuori).push(meta);
  }
  const perDistanza = (a, b) => a.distanza - b.distanza || (b.voliSett || 0) - (a.voliSett || 0) || a.citta.localeCompare(b.citta, "it");
  return { dentro: dentro.sort(perDistanza), fuori: fuori.sort(perDistanza) };
}

// Arrivo in un aeroporto e riparto solo da altri della stessa citta': va detto, perche' in mezzo c'e' un trasferimento.
function cambioAeroporto(prima, dopo) {
  if (!prima || !dopo || prima.arrivi.some((a) => dopo.partenze.includes(a))) return null;
  return { arrivi: prima.arrivi, partenze: dopo.partenze };
}

// Ogni tratta del giro con i suoi voli, piu' i km totali e quanto si atterra lontano dalla partenza.
// raggio: solo se l'ultima tappa e' un ritorno scelto, cosi' restano i soli aeroporti dentro il raggio.
export function riepilogoGiro(rete, tappe, raggio = null) {
  const tratte = [];
  for (let i = 1; i < tappe.length; i++) {
    const ritorno = raggio !== null && i === tappe.length - 1;
    const meta = (ritorno && trovaRitorni(rete, tappe.slice(0, i), raggio).dentro.find((m) => m.id === tappe[i]))
      || meteDa(rete, tappe[i - 1]).find((m) => m.id === tappe[i]) || null;
    tratte.push({
      da: rete.citta[tappe[i - 1]], a: rete.citta[tappe[i]], meta, cambio: cambioAeroporto(tratte[i - 2]?.meta, meta),
    });
  }
  const partenza = rete.citta[tappe[0]];
  const ultima = rete.citta[tappe[tappe.length - 1]];
  const arrivi = tratte[tratte.length - 1]?.meta?.arrivi || ultima.aeroporti;
  return {
    tratte,
    kmTotali: tratte.reduce((totale, t) => totale + (t.meta?.km || 0), 0),
    minutiTotali: tratte.reduce((totale, t) => totale + (t.meta?.durata || 0), 0),
    durataCompleta: tratte.every((t) => t.meta?.durata),
    distanzaFinale: ultima === partenza ? 0 : Math.min(...arrivi.map((a) => distanzaKm(partenza, rete.dati.aeroporti[a]))),
  };
}

export function testoCambio(citta, { arrivi, partenze }) {
  return `Cambio di aeroporto a ${citta.nome}: arrivi a ${arrivi.join(" o ")}, riparti da ${partenze.join(" o ")}.`;
}

function testoPeriodo(periodo) {
  if (!periodo) return "";
  const { dal, al } = periodo;
  if (dal && al) return `dal ${testoData(dal)} al ${testoData(al)}`;
  if (dal) return `dal ${testoData(dal)}`;
  return al ? `fino al ${testoData(al)}` : "";
}

// Cosa dire di una rotta che non e' semplicemente attiva tutto l'anno. Vuoto se non c'e' nulla da dire.
export function testoStato(meta) {
  const periodo = testoPeriodo(meta.periodo);
  if (meta.stato === "annunciata") return periodo ? `annunciata, ${periodo}` : "annunciata";
  if (meta.stato === "attiva") {
    if (!meta.stagionaleWiki && !periodo) return "";
    return ["stagionale, vola adesso", periodo].filter(Boolean).join(", ");
  }
  if (periodo) return `stagionale, ${periodo}`;
  return meta.vistaUltima ? `stagionale, vista il ${testoData(meta.vistaUltima)}` : "stagionale";
}

export function testoRitorni(numero, raggio) {
  return `${numero === 1 ? "1 ritorno" : `${numero} ritorni`} entro ${raggio} km`;
}

export function testoVicino(distanza, citta) {
  return distanza === 0 ? `Torna a ${citta}` : `A ${testoKm(distanza)} da ${citta}`;
}

export function testoTratte(numero) {
  return numero === 1 ? "1 tratta" : `${numero} tratte`;
}

// "5934 km · 11 h 20 min in volo". Se manca la durata di una tratta, il tempo e' un minimo.
export function testoTotale({ kmTotali, minutiTotali, durataCompleta }) {
  const parti = [testoKm(kmTotali)];
  if (minutiTotali) parti.push(`${durataCompleta ? "" : "almeno "}${testoDurata(minutiTotali)} in volo`);
  return parti.join(" · ");
}

// Il changelog e' un solo file: la pagina Informazioni legge lo stesso CHANGELOG.md del repo.
export function leggiChangelog(testo) {
  const versioni = [];
  for (const riga of testo.split(/\r?\n/)) {
    if (riga.startsWith("## ")) {
      versioni.push({ titolo: riga.slice(3).trim(), voci: [] });
    } else if (versioni.length && riga.trim()) {
      versioni[versioni.length - 1].voci.push(riga.replace(/^- /, "").replaceAll("`", "").trim());
    }
  }
  return versioni;
}

export const IMPOSTAZIONI_INIZIALI = { raggio: 150, stagionali: true };
const CHIAVE_IMPOSTAZIONI = "dove_volo_impostazioni";

// La memoria del browser puo' mancare o dare errore: allora valgono i valori iniziali.
export function leggiImpostazioni(memoria) {
  try {
    const salvate = JSON.parse(memoria.getItem(CHIAVE_IMPOSTAZIONI));
    const raggio = Number(salvate.raggio);
    return {
      raggio: raggio >= 0 && raggio <= 400 ? Math.round(raggio / 10) * 10 : IMPOSTAZIONI_INIZIALI.raggio,
      stagionali: typeof salvate.stagionali === "boolean" ? salvate.stagionali : IMPOSTAZIONI_INIZIALI.stagionali,
    };
  } catch {
    return { ...IMPOSTAZIONI_INIZIALI };
  }
}

export function salvaImpostazioni(memoria, impostazioni) {
  try {
    memoria.setItem(CHIAVE_IMPOSTAZIONI, JSON.stringify(impostazioni));
    return true;
  } catch {
    return false;
  }
}

export function filtraMete(mete, filtri) {
  return mete.filter((meta) => {
    if (filtri.paese && meta.paese !== filtri.paese) return false;
    return meta.stato === "attiva" ? filtri.attive : filtri.stagionali;
  });
}

export function nomePaese(codice) {
  try {
    return new Intl.DisplayNames(["it"], { type: "region" }).of(codice) || codice;
  } catch {
    return codice;
  }
}

export function paesiDelleMete(mete) {
  const codici = new Set(mete.map((m) => m.paese));
  return [...codici]
    .map((codice) => ({ codice, nome: nomePaese(codice) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, "it"));
}

export function testoMete(numero) {
  return numero === 1 ? "1 meta diretta" : `${numero} mete dirette`;
}

export function testoDurata(minuti) {
  if (!minuti) return null;
  const ore = Math.floor(minuti / 60);
  const resto = minuti % 60;
  if (!ore) return `${resto} min`;
  return resto ? `${ore} h ${resto} min` : `${ore} h`;
}

export function testoKm(km) {
  return `${km.toLocaleString("it-IT")} km`;
}

export function testoGiorni(giorni) {
  const attivi = GIORNI_ESTESI.filter((_, i) => giorni[i]);
  return attivi.length === 7 ? "Vola tutti i giorni" : `Vola: ${attivi.join(", ")}`;
}

export function testoData(iso) {
  const [anno, mese, giorno] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(Date.UTC(anno, mese - 1, giorno)));
}

// La linea curva tra due punti: una curva semplice, solo per leggere meglio la mappa.
export function puntiArco(da, a, segmenti = 24) {
  const dLat = a.lat - da.lat;
  const dLon = a.lon - da.lon;
  const controllo = {
    lat: (da.lat + a.lat) / 2 + dLon * 0.15,
    lon: (da.lon + a.lon) / 2 - dLat * 0.15,
  };
  const punti = [];
  for (let i = 0; i <= segmenti; i++) {
    const t = i / segmenti;
    const u = 1 - t;
    punti.push([
      u * u * da.lat + 2 * u * t * controllo.lat + t * t * a.lat,
      u * u * da.lon + 2 * u * t * controllo.lon + t * t * a.lon,
    ]);
  }
  return punti;
}
