// Logica del sito senza mappa e senza pagina: si puo' provare con i test automatici.

export const TIPO_DATI = "dove_vado_dati";
export const VERSIONE_FORMATO = 1;

// I dati dicono "Turin" e "Milan": in italiano si mostra e si cerca "Torino" e "Milano".
export const NOMI_ITALIANI = {
  "Bremen": "Brema", "Dijon": "Digione", "Toulon": "Tolone", "Perpignan": "Perpignano", "Magdeburg": "Magdeburgo",
  "Koblenz": "Coblenza", "Ulm": "Ulma", "Göttingen": "Gottinga", "Passau": "Passavia", "Flensburg": "Flensburgo", "Coburg": "Coburgo",
  "Szczecin": "Stettino", "Lublin": "Lublino", "Odesa": "Odessa", "Pula": "Pola", "Constanta": "Constanța", "Larissa": "Larissa",
  "Lárisa": "Larissa", "Sankt Gallen": "San Gallo", "Chur": "Coira", "Zug": "Zugo", "Solothurn": "Soletta", "Schwyz": "Svitto",
  "Amsterdam": "Amsterdam", "Athens": "Atene", "Barcelona": "Barcellona",
  "Basel, Switzerland/Mulhouse": "Basilea", "Belgrade": "Belgrado", "Brussels": "Bruxelles",
  "Bucharest": "Bucarest", "Chania": "La Canea", "Cologne": "Colonia", "Copenhagen": "Copenaghen",
  "Dublin": "Dublino", "Dusseldorf": "Düsseldorf", "Edinburgh": "Edimburgo", "Florence": "Firenze",
  "Kingston upon Hull": "Hull", "Castelló de la Plana": "Castellón", "Frankfurt": "Francoforte", "Gdansk": "Danzica", "Geneva": "Ginevra", "Genoa": "Genova",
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
  // Citta' che compaiono solo con i treni
  "Aachen": "Aquisgrana", "Antwerp": "Anversa", "Avignon": "Avignone", "Berlin": "Berlino",
  "Berne": "Berna", "Brugge": "Bruges", "Cadiz": "Cadice", "Cordoba": "Cordova", "Dresden": "Dresda",
  "Forli": "Forlì", "Freiburg": "Friburgo in Brisgovia", "Fribourg": "Friburgo (Svizzera)", "Gent": "Gand",
  "Groningen": "Groninga", "Leipzig/Halle": "Lipsia", "Liege": "Liegi", "Lille": "Lilla",
  "Lausanne": "Losanna", "Luzern": "Lucerna", "Lviv": "Leopoli", "Kyiv": "Kiev", "Mainz": "Magonza",
  "Padua": "Padova", "Regensburg": "Ratisbona", "Rijeka": "Fiume", "Saarbruecken": "Saarbrücken",
  "Schaffhausen": "Sciaffusa", "Speyer": "Spira", "The Hague": "L'Aia",
  "Monaco": "Principato di Monaco", "Zaragoza": "Saragozza", "Koper": "Capodistria",
  "Muenster": "Münster",
  // Porti e isole
  "Piraeus": "Pireo", "Patras": "Patrasso", "Thira": "Santorini", "Kefallinia": "Cefalonia", "Mytilene": "Mitilene", "Syros Island": "Syros",
  "Ikaria Island": "Ikaria", "Astypalaia Island": "Astypalaia", "Kasos Island": "Kasos", "Naxos, Cyclades Islands": "Naxos",
  "Durrës": "Durazzo", "Vlorë": "Valona", "Sarandë": "Saranda", "Famagusta": "Famagosta", "Dunkirk": "Dunkerque", "Elba Island": "Isola d'Elba",
  "Isles Of Scilly": "Isole Scilly", "Coll Island": "Coll", "Colonsay Island": "Colonsay", "Tiree, Inner Hebrides": "Tiree",
  "Santa Cruz De La Palma": "Santa Cruz de La Palma", "San Sebastian de la Gomera": "San Sebastián de La Gomera",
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
  HHN: "Francoforte Hahn", EMA: "Nottingham East Midlands", SNN: "Limerick Shannon", OVD: "Oviedo Asturie",
  MME: "Middlesbrough Teesside", HUY: "Hull Humberside", CDT: "Castellón", ILD: "Lleida", ACH: "San Gallo", SZY: "Olsztyn",
  OGU: "Ordu-Giresun", GNY: "Şanlıurfa", KCO: "İzmit", LWN: "Gyumri", AAQ: "Anapa",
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

export function nomeCitta(aeroporto, codice) {
  return NOMI_AEROPORTI[codice] || NOMI_ITALIANI[aeroporto.citta] || aeroporto.citta || aeroporto.nome;
}

export function controllaDati(dati) {
  if (!dati || dati.tipo !== TIPO_DATI) throw new Error("Il file dei dati non è di Dove Vado.");
  if (dati.versione_formato !== VERSIONE_FORMATO) {
    throw new Error(`Formato dei dati non gestito: ${dati.versione_formato}.`);
  }
  return dati;
}

function visibile(rotta) {
  return rotta.stato !== "nascosta";
}

export function contaPartenze(dati) {
  const conteggi = {};
  for (const rotta of dati.rotte) {
    if (visibile(rotta)) conteggi[rotta.da] = (conteggi[rotta.da] || 0) + 1;
  }
  return conteggi;
}

const INGLESE_DA_ITALIANO = Object.fromEntries(
  Object.entries(NOMI_ITALIANI).map(([inglese, italiano]) => [normalizza(italiano), inglese]),
);

function punteggioRicerca(richiesta, codice, aeroporto) {
  if (normalizza(codice) === richiesta) return 0;
  const citta = [nomeCitta(aeroporto, codice), NOMI_ITALIANI[aeroporto.citta], aeroporto.citta].map(normalizza);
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

// Trova gli aeroporti per citta', in italiano o in inglese, per codice o per nome.
export function cercaAeroporti(dati, testo, partenze, limite = 8) {
  const richiesta = normalizza(testo);
  if (!richiesta) return [];
  const trovati = [];
  for (const [codice, aeroporto] of Object.entries(dati.aeroporti)) {
    const punteggio = punteggioRicerca(richiesta, codice, aeroporto);
    if (punteggio !== null) {
      trovati.push({ codice, aeroporto, punteggio, partenze: partenze[codice] || 0 });
    }
  }
  trovati.sort((a, b) => a.punteggio - b.punteggio || b.partenze - a.partenze || a.codice.localeCompare(b.codice));
  return trovati.slice(0, limite);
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

export function meteDa(dati, partenza) {
  const mete = [];
  for (const rotta of dati.rotte) {
    if (rotta.da !== partenza || !visibile(rotta)) continue;
    const aeroporto = dati.aeroporti[rotta.a];
    const compagnie = rotta.compagnie
      .map((c) => ({ ...c, nome: dati.compagnie[c.iata] || c.nome || c.iata || "Compagnia non indicata" }))
      .sort(perVoliDecrescenti);
    mete.push({
      id: rotta.a,
      mezzo: "aereo",
      paese: aeroporto.paese,
      lat: aeroporto.lat,
      lon: aeroporto.lon,
      citta: nomeCitta(aeroporto, rotta.a),
      stato: rotta.stato,
      km: rotta.km,
      durata: rotta.durata_min,
      compagnie,
      voliSett: sommaVoli(compagnie),
      giorni: unisciGiorni(compagnie),
      vistaUltima: rotta.vista_ultima,
      stagionaleWiki: Boolean(rotta.stagionale_wiki),
      periodo: rotta.periodo || null,
    });
  }
  return mete.sort((a, b) =>
    (a.stato === "attiva" ? 0 : 1) - (b.stato === "attiva" ? 0 : 1)
    || (b.voliSett || 0) - (a.voliSett || 0)
    || a.citta.localeCompare(b.citta, "it"));
}

export function distanzaKm(a, b) {
  const rad = (gradi) => (gradi * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * 6371 * Math.asin(Math.sqrt(h)));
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
  if (meta.mezzo === "traghetto") return "stagionale, di solito d'estate";
  if (periodo) return `stagionale, ${periodo}`;
  return meta.vistaUltima ? `stagionale, vista il ${testoData(meta.vistaUltima)}` : "stagionale";
}

export function testoVicino(distanza, citta) {
  return distanza === 0 ? `Torna a ${citta}` : `A ${testoKm(distanza)} da ${citta}`;
}

export function testoTratte(numero) {
  return numero === 1 ? "1 tratta" : `${numero} tratte`;
}

// "5934 km · 11 h 20 min in volo". Se manca la durata di una tratta, il tempo e' un minimo. Con treni e autobus e' "circa".
export function testoTotale({ kmTotali, minutiTotali, durataCompleta, viaTerra }) {
  const parti = [`${viaTerra ? "circa " : ""}${testoKm(kmTotali)}`];
  if (minutiTotali) parti.push(`${durataCompleta ? "" : "almeno "}${testoDurata(minutiTotali)} in ${viaTerra ? "viaggio" : "volo"}`);
  return parti.join(" · ");
}

// Il changelog e' un solo file: la pagina Informazioni legge lo stesso CHANGELOG.md del repo.
export function leggiChangelog(testo) {
  const versioni = [];
  for (const riga of testo.split(/\r?\n/)) {
    if (riga.startsWith("## ")) {
      versioni.push({ titolo: riga.slice(3).trim(), frase: "", voci: [] });
    } else if (versioni.length && riga.trim()) {
      const ultima = versioni[versioni.length - 1];
      const testoRiga = riga.replace(/^- /, "").replaceAll("`", "").trim();
      if (riga.startsWith("- ")) ultima.voci.push(testoRiga);
      else ultima.frase = `${ultima.frase} ${testoRiga}`.trim();
    }
  }
  return versioni;
}

export const IMPOSTAZIONI_INIZIALI = {
  raggio: 150, vicino: 50, puntoProposto: "mete", aeroportiCitta: true, durata: 0, minimoGiorni: 4,
  stagionali: true, ordine: "importanza", ricordaMezzo: false, abitanti: 50000, abitantiAutobus: 50000, nomi: "normali", spostamentiCitta: false,
};
// Cosa puo' valere ogni impostazione: [minimo, massimo] per i cursori, a passi di 10 km, o l'elenco delle scelte.
const CURSORI = { raggio: [0, 400], vicino: [10, 150] };
const SCELTE = {
  puntoProposto: ["mete", "vicinanza"],
  aeroportiCitta: [true, false], // da una citta' si riparte da tutti i suoi aeroporti
  durata: [0, 2, 4, 6, 10], // ore; 0 = nessun limite: con 6 Venezia-Salisburgo si vedeva e il ritorno no
  minimoGiorni: [1, 4, 12, 20], // giorni con un treno, un autobus o un traghetto su 28
  stagionali: [true, false],
  ordine: ["importanza", "durata", "nome"],
  ricordaMezzo: [true, false],
  abitanti: [0, 20000, 50000, 200000],
  abitantiAutobus: [0, 20000, 50000, 200000], // le mete in autobus piu' piccole si trovano solo cercandole
  nomi: ["nessuno", "pochi", "normali", "tanti"],
  spostamentiCitta: [true, false], // anche quelli dentro la stessa citta'
};
const CHIAVE_IMPOSTAZIONI = "dove_vado_impostazioni";

function valoreValido(chiave, valore) {
  const iniziale = IMPOSTAZIONI_INIZIALI[chiave];
  if (SCELTE[chiave]) return SCELTE[chiave].includes(valore) ? valore : iniziale;
  const [minimo, massimo] = CURSORI[chiave];
  return typeof valore === "number" && valore >= minimo && valore <= massimo ? Math.round(valore / 10) * 10 : iniziale;
}

// La memoria del browser puo' mancare o dare errore: allora valgono i valori iniziali.
export function leggiImpostazioni(memoria) {
  let salvate = null;
  try {
    salvate = JSON.parse(memoria.getItem(CHIAVE_IMPOSTAZIONI));
  } catch {
    salvate = null;
  }
  return Object.fromEntries(Object.keys(IMPOSTAZIONI_INIZIALI).map((chiave) => [chiave, valoreValido(chiave, salvate?.[chiave])]));
}

export function salvaImpostazioni(memoria, impostazioni) {
  try {
    memoria.setItem(CHIAVE_IMPOSTAZIONI, JSON.stringify(impostazioni));
    return true;
  } catch {
    return false;
  }
}

const troppoLunga = (meta, durata) => Boolean(durata) && meta.mezzo !== "aereo" && meta.durata > durata * 60;

// Quante mete tolgono i limiti nelle opzioni: va detto, o sembrerebbe che quei collegamenti non esistano.
export function meteNascoste(mete, { durata, testo = "" }) {
  return {
    lunghe: mete.filter((m) => troppoLunga(m, durata) && (testo || !m.piccola)).length,
    piccole: testo ? 0 : mete.filter((m) => m.piccola).length,
  };
}

export function filtraMete(mete, filtri) {
  return mete.filter((meta) => {
    if (filtri.mezzo && meta.mezzo !== filtri.mezzo) return false;
    if (filtri.testo && !normalizza(`${meta.citta} ${meta.id} ${nomePaese(meta.paese)}`).includes(normalizza(filtri.testo))) return false;
    if (meta.piccola && !filtri.testo) return false; // cercando si trovano anche le citta' piccole
    if (filtri.paese && meta.paese !== filtri.paese) return false;
    if (meta.stato !== "attiva") return filtri.stagionali && !troppoLunga(meta, filtri.durata);
    return meta.mezzo === "aereo" ? filtri.attive : !troppoLunga(meta, filtri.durata);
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

export function testoMete(numero, mezzo = "aereo") {
  const come = mezzo === "treno" ? "in treno" : numero === 1 ? "diretta" : "dirette";
  return `${numero} ${numero === 1 ? "meta" : "mete"} ${come}`;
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
export function puntiArco(da, a, segmenti = 24, curva = 0.15) {
  const dLat = a.lat - da.lat;
  const dLon = a.lon - da.lon;
  const controllo = {
    lat: (da.lat + a.lat) / 2 + dLon * curva,
    lon: (da.lon + a.lon) / 2 - dLat * curva,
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
