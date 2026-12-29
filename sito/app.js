// La pagina: legge i dati, disegna mappa, giro e lista, risponde ai tocchi.
import {
  controllaDati, filtraMete, leggiChangelog, leggiImpostazioni, nomePaese, paesiDelleMete, salvaImpostazioni, testoData,
  testoDurata, testoGiorni, testoKm, testoMete, testoRitorni, testoStato, testoTotale, testoTratte, testoVicino,
} from "./logica.js";
import {
  cercaLuoghi, controllaTreni, creaRete, meteDaLuogo, modiDiretti, nomeFermata, perCheNulla, puntiDiPartenza, puntiTratta, riepilogoGiro,
  testoLuogo, testoGiorniTreno, testoSpostamento, togliTappa, trattaDaScegliere, trovaRitorni, veloceDaDire, VICINO_KM, VICINO_MASSIMO, VICINO_PASSO,
} from "./rete.js";

const L = window.L;
const FILE_DATI = "dati/dove_volo.json";
const FILE_TRENI = "dati/treni.json";
const FILE_MAPPA = "sito/mondo.json";
const CENTRO_EUROPA = [50, 14];
// Il mondo intero. Deve restare piu' grande di cio' che mostra un telefono allo zoom minimo:
// se e' piu' piccolo, Leaflet ricentra la mappa sul mezzo di questi limiti e sposta l'inquadratura.
const LIMITI_MAPPA = [[-85, -180], [85, 180]];
const SCHEDE = ["giro", "impostazioni", "aiuto", "informazioni"];
const CREDITI_MAPPA = [
  { nome: "Natural Earth", url: "https://www.naturalearthdata.com/", licenza: "Pubblico dominio", ruolo: "confini sulla mappa" },
  { nome: "Leaflet", url: "https://leafletjs.com/", licenza: "BSD-2", ruolo: "disegno della mappa" },
  { nome: "Material Symbols", url: "https://fonts.google.com/icons", licenza: "Apache 2.0", ruolo: "icone di aereo e treno" },
];

// La memoria del browser puo' non esistere o dare errore appena la si tocca.
let memoria = null;
try {
  memoria = window.localStorage;
} catch {
  memoria = null;
}
const impostazioni = leggiImpostazioni(memoria);

const stile = getComputedStyle(document.documentElement);
const colore = (nome) => stile.getPropertyValue(nome).trim();
const COLORI = {
  attiva: colore("--attiva"),
  stagionale: colore("--stagionale"),
  ritorno: colore("--ritorno"),
  punto: colore("--secondario"),
  giro: colore("--testo"),
  sfondo: colore("--sfondo"),
  terra: colore("--terra"),
  confine: colore("--bordo"),
};

const FORME = {
  aereo: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z",
  treno: "M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4z"
    + "M7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM11 10H6V6h5v4zm2 0V6h5v4h-5zm3.5 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z",
};

const pagina = {
  versione: document.getElementById("versione"),
  ricerca: document.getElementById("ricerca"),
  campo: document.getElementById("partenza"),
  togli: document.getElementById("togli-partenza"),
  suggerimenti: document.getElementById("suggerimenti"),
  giro: document.getElementById("giro"),
  giroRiga: document.getElementById("giro-riga"),
  giroTotale: document.getElementById("giro-totale"),
  catena: document.getElementById("catena"),
  ricomincia: document.getElementById("ricomincia"),
  messaggioGiro: document.getElementById("messaggio-giro"),
  legenda: document.getElementById("legenda"),
  legendaAttiva: document.getElementById("legenda-attiva"),
  legendaStagionale: document.getElementById("legenda-stagionale"),
  legendaDentro: document.getElementById("legenda-dentro"),
  legendaFuori: document.getElementById("legenda-fuori"),
  legendaGiro: document.getElementById("legenda-giro"),
  chiudiGiro: document.getElementById("chiudi-giro"),
  ritorno: document.getElementById("ritorno"),
  raggio: document.getElementById("raggio"),
  raggioTesto: document.getElementById("raggio-testo"),
  azioniRientro: document.getElementById("azioni-rientro"),
  annullaRientro: document.getElementById("annulla-rientro"),
  riepilogo: document.getElementById("riepilogo"),
  riepilogoTitolo: document.getElementById("riepilogo-titolo"),
  riepilogoTratte: document.getElementById("riepilogo-tratte"),
  riepilogoTotale: document.getElementById("riepilogo-totale"),
  riepilogoFine: document.getElementById("riepilogo-fine"),
  cambiaRitorno: document.getElementById("cambia-ritorno"),
  pannello: document.getElementById("pannello"),
  maniglia: document.getElementById("maniglia"),
  titolo: document.getElementById("titolo"),
  buco: document.getElementById("buco"),
  bucoTesto: document.getElementById("buco-testo"),
  bucoScelte: document.getElementById("buco-scelte"),
  nuovoViaggio: document.getElementById("nuovo-viaggio"),
  mezzi: document.getElementById("mezzi"),
  pillolaDa: document.getElementById("pillola-da"),
  mezzoAereo: document.getElementById("mezzo-aereo"),
  mezzoTreno: document.getElementById("mezzo-treno"),
  puntoDa: document.getElementById("punto-da"),
  filtri: document.getElementById("filtri"),
  pillolaDurata: document.getElementById("pillola-durata"),
  filtroDurata: document.getElementById("filtro-durata"),
  filtroAttive: document.getElementById("filtro-attive"),
  filtroStagionali: document.getElementById("filtro-stagionali"),
  filtroPaese: document.getElementById("filtro-paese"),
  avviso: document.getElementById("avviso"),
  vuoto: document.getElementById("vuoto"),
  vuotoAzioni: document.getElementById("vuoto-azioni"),
  lista: document.getElementById("lista"),
  fonti: document.getElementById("fonti"),
  opzioneRaggio: document.getElementById("opzione-raggio"),
  opzioneRaggioTesto: document.getElementById("opzione-raggio-testo"),
  opzioneStagionali: document.getElementById("opzione-stagionali"),
  opzioniStato: document.getElementById("opzioni-stato"),
  infoStato: document.getElementById("info-stato"),
  infoFonti: document.getElementById("info-fonti"),
  infoTreni: document.getElementById("info-treni"),
  infoFontiTreni: document.getElementById("info-fonti-treni"),
  infoChangelog: document.getElementById("info-changelog"),
};

const DURATA_INIZIALE = 0; // nessun limite: con 6 ore Venezia-Salisburgo si vedeva e il ritorno, di 6 h 20, no

const stato = {
  dati: null,
  rete: null, // aeroporti e citta' con treni insieme, vedi rete.js
  treniMancanti: false,
  tappe: [], // il giro: { id, mezzo, da }. La prima e' la partenza, le mete si cercano dall'ultima
  mezzo: "aereo", // resta quello scelto anche quando si aggiunge una tappa
  da: null, // da dove si riparte: l'ultima tappa, oppure un aeroporto o una stazione vicini
  punti: [], // tra cui scegliere "da"
  raggioVicino: VICINO_KM,
  fase: "tappe", // "tappe": si aggiungono tappe; "ritorno": si sceglie come tornare; "chiuso": giro finito
  raggio: impostazioni.raggio,
  ritornoAggiunto: false, // true se l'ultima tappa e' stata scelta come ritorno e non aggiunta col "+"
  mete: [],
  selezionata: null,
  filtri: { attive: true, stagionali: impostazioni.stagionali, paese: "", durata: DURATA_INIZIALE },
  trovati: [],
  evidenziato: -1,
};

const partenza = () => stato.tappe[0]?.id || null;
const ultimaTappa = () => stato.tappe[stato.tappe.length - 1]?.id || null;
const luogo = (id) => stato.rete.luoghi[id];

function testoMeta(meta) {
  return meta.mezzo === "treno" ? meta.citta : `${meta.id} · ${meta.citta}`;
}

function codiceIcona(mezzo) {
  return `<svg class="icona" viewBox="0 0 24 24" aria-hidden="true"><path d="${FORME[mezzo]}"/></svg>`;
}

function icona(mezzo) {
  const modello = document.createElement("template");
  modello.innerHTML = codiceIcona(mezzo);
  return modello.content.firstChild;
}

// ---------------------------------------------------------------- mappa

const mappa = L.map("mappa", {
  zoomControl: false,
  attributionControl: false,
  minZoom: 2,
  maxZoom: 9,
  zoomSnap: 0.25,
  maxBounds: LIMITI_MAPPA,
  maxBoundsViscosity: 0.8,
}).setView(CENTRO_EUROPA, 4);
L.control.zoom({ position: "topright" }).addTo(mappa);

// La tolleranza allarga la zona toccabile intorno ai punti piccoli.
const disegno = L.canvas({ padding: 0.3, tolerance: 12 });

// Lo sfondo sono i confini dei paesi, salvati nel sito: nessun servizio esterno da cui dipendere.
fetch(FILE_MAPPA)
  .then((r) => (r.ok ? r.json() : null))
  .then((confini) => {
    if (!confini) return;
    L.geoJSON(confini, {
      renderer: disegno, // lo stesso dei punti: un secondo strato sopra bloccherebbe i tocchi
      interactive: false,
      style: { color: COLORI.confine, weight: 1, fillColor: COLORI.terra, fillOpacity: 1 },
    }).addTo(mappa).bringToBack();
  })
  .catch(() => {});

const livelloArchi = L.layerGroup().addTo(mappa);
const livelloPunti = L.layerGroup().addTo(mappa);

function puntoCliccabile(aeroporto, opzioni, azione) {
  const punto = L.circleMarker([aeroporto.lat, aeroporto.lon], { renderer: disegno, ...opzioni });
  punto.on("click", azione);
  return punto;
}

function etichettaFissa(aeroporto, testo) {
  return L.tooltip({ permanent: true, direction: "auto", offset: [6, 0], className: "etichetta" })
    .setLatLng([aeroporto.lat, aeroporto.lon])
    .setContent(testo);
}

// Con i treni si mostrano solo le citta' sopra i 50.000 abitanti: 2.400 punti sarebbero illeggibili. Le altre si cercano.
function disegnaPartenze() {
  livelloArchi.clearLayers();
  livelloPunti.clearLayers();
  const inTreno = stato.mezzo === "treno";
  for (const posto of Object.values(stato.rete.luoghi)) {
    if (inTreno ? !stato.rete.treniDa[posto.id] || !(posto.abitanti >= 50000) : !posto.partenze) continue;
    puntoCliccabile(posto, {
      radius: 3, stroke: false, fillColor: COLORI.punto, fillOpacity: 0.8,
    }, () => iniziaGiro(posto.id)).bindTooltip(testoLuogo(posto), { className: "etichetta" })
      .addTo(livelloPunti);
  }
}

function disegnaMete(origine, visibili) {
  for (const meta of visibili) {
    const scelta = meta.id === stato.selezionata;
    const stagionale = meta.stato !== "attiva";
    L.polyline(puntiTratta(origine, meta, meta.mezzo), {
      renderer: disegno,
      interactive: false,
      color: stagionale ? COLORI.stagionale : COLORI.attiva,
      weight: scelta ? 3 : 1.25,
      opacity: scelta ? 1 : 0.55,
      dashArray: stagionale ? "4 6" : null,
    }).addTo(livelloArchi);
    puntoCliccabile(meta, {
      radius: scelta ? 6 : 4,
      stroke: false,
      fillColor: stagionale ? COLORI.stagionale : COLORI.attiva,
      fillOpacity: 1,
    }, () => aggiungiTappa(meta.id))
      .bindTooltip(testoMeta(meta), { className: "etichetta" })
      .addTo(livelloPunti);
  }
}

function disegnaRitorni(origine, { dentro, fuori }) {
  const partenzaGiro = luogo(partenza());
  if (stato.raggio > 0) {
    L.circle([partenzaGiro.lat, partenzaGiro.lon], {
      renderer: disegno, interactive: false, radius: stato.raggio * 1000,
      color: COLORI.ritorno, weight: 1.5, fillColor: COLORI.ritorno, fillOpacity: 0.1,
    }).addTo(livelloArchi);
  }
  for (const meta of fuori) {
    L.polyline(puntiTratta(origine, meta, meta.mezzo), {
      renderer: disegno, interactive: false, color: COLORI.punto, weight: 1, opacity: 0.3,
      dashArray: meta.stato === "attiva" ? null : "4 6",
    }).addTo(livelloArchi);
    L.circleMarker([meta.lat, meta.lon], {
      renderer: disegno, radius: 3, stroke: false, fillColor: COLORI.punto, fillOpacity: 0.7,
    }).bindTooltip(testoMeta(meta), { className: "etichetta" }).addTo(livelloPunti);
  }
  for (const meta of dentro) {
    const scelta = meta.id === stato.selezionata;
    L.polyline(puntiTratta(origine, meta, meta.mezzo), {
      renderer: disegno, interactive: false, color: COLORI.ritorno, weight: scelta ? 3 : 2, opacity: 0.9,
      dashArray: meta.stato === "attiva" ? null : "4 6",
    }).addTo(livelloArchi);
    puntoCliccabile(meta, {
      radius: scelta ? 7 : 5, stroke: false, fillColor: COLORI.ritorno, fillOpacity: 1,
    }, () => scegliRitorno(meta.id))
      .bindTooltip(testoMeta(meta), { className: "etichetta" })
      .addTo(livelloPunti);
  }
}

// Il giro va disegnato per ultimo: bianco e spesso, sopra alle linee delle mete. In mezzo ai treni c'e' l'icona.
function disegnaGiro() {
  const linea = (punti, peso, opacita) => L.polyline(punti, {
    renderer: disegno, interactive: false, color: COLORI.giro, weight: peso, opacity: opacita,
  }).addTo(livelloArchi);
  stato.tappe.slice(1).forEach((tappa, i) => {
    if (!tappa.mezzo) return; // da scegliere: nessuna linea
    const [prima, da, a] = [stato.tappe[i].id, tappa.da, tappa.id].map(luogo);
    if (prima !== da) linea(puntiTratta(prima, da, "treno"), 1, 0.7); // lo spostamento per conto proprio
    linea(puntiTratta(da, a, tappa.mezzo), 3, 1);
    if (tappa.mezzo === "treno") {
      L.marker([(da.lat + a.lat) / 2, (da.lon + a.lon) / 2], {
        interactive: false, keyboard: false,
        icon: L.divIcon({ className: "icona-mappa", html: codiceIcona("treno"), iconSize: [20, 20] }),
      }).addTo(livelloPunti);
    }
  });
  const visti = new Set();
  stato.tappe.forEach(({ id }, i) => {
    const ultima = i === stato.tappe.length - 1;
    const posto = luogo(id);
    L.circleMarker([posto.lat, posto.lon], {
      renderer: disegno, interactive: false, radius: ultima ? 7 : 5, color: COLORI.sfondo, weight: 2,
      fillColor: COLORI.giro, fillOpacity: 1,
    }).addTo(livelloPunti);
    if (!visti.has(id) && stato.tappe.length > 1) etichettaFissa(posto, nomeBreve(posto)).addTo(livelloPunti);
    visti.add(id);
  });
}

function nomeBreve(posto) {
  return posto.tipo === "aeroporto" ? posto.id : posto.nome;
}

// Lo spazio da lasciare libero intorno alle rotte: legenda e pulsanti stanno sopra alla mappa.
function marginiMappa() {
  const dito = window.matchMedia("(pointer: coarse)").matches;
  return {
    paddingTopLeft: [28, 56],
    paddingBottomRight: [dito ? 28 : 68, spazioOccupatoDalPannello() + 24],
    maxZoom: 7,
  };
}

function disegnaRotte(adatta) {
  livelloArchi.clearLayers();
  livelloPunti.clearLayers();
  const origine = stato.da && luogo(stato.da);
  let mostrate = [];
  const intero = trattaDaScegliere(stato.tappe) < 0;
  if (stato.fase === "tappe" && intero) {
    mostrate = filtraMete(stato.mete, stato.filtri);
    disegnaMete(origine, mostrate);
  } else if (stato.fase === "ritorno") {
    const ritorni = ritorniAttuali();
    mostrate = ritorni.dentro;
    disegnaRitorni(origine, ritorni);
  }
  if (origine && intero && stato.fase !== "chiuso" && stato.da !== ultimaTappa()) {
    const ultima = luogo(ultimaTappa());
    L.polyline(puntiTratta(ultima, origine, "treno"), {
      renderer: disegno, interactive: false, color: COLORI.giro, weight: 1, opacity: 0.7,
    }).addTo(livelloArchi);
  }
  disegnaGiro();

  const scelta = mostrate.find((m) => m.id === stato.selezionata);
  if (scelta) etichettaFissa(scelta, testoMeta(scelta)).addTo(livelloPunti);

  if (adatta) inquadra(mostrate);
}

function inquadra(mostrate) {
  const limiti = L.latLngBounds([
    ...stato.tappe.map(({ id }) => luogo(id)),
    ...mostrate,
  ].map((a) => [a.lat, a.lon]));
  if (stato.fase === "ritorno" && stato.raggio > 0) {
    const centro = luogo(partenza());
    limiti.extend(L.latLng(centro.lat, centro.lon).toBounds(stato.raggio * 2000));
  }
  if (limiti.getNorthEast().equals(limiti.getSouthWest())) {
    mappa.setView(limiti.getCenter(), 6);
  } else {
    mappa.fitBounds(limiti, marginiMappa());
  }
}

function spazioOccupatoDalPannello() {
  return schermoLargo() ? 0 : pagina.pannello.offsetHeight;
}

// ---------------------------------------------------------------- catena del giro

function crea(tag, classe, testo) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (testo !== undefined) elemento.textContent = testo;
  return elemento;
}

// La catena e i suoi messaggi cambiano l'altezza della mappa: Leaflet va avvisato prima di inquadrare.
function aggiornaMisureMappa() {
  mappa.invalidateSize({ pan: false });
}

// Con una tappa basta il campo Partenza; da due in poi la catena prende il suo posto e lascia spazio alla mappa.
function disegnaCatena() {
  const giroVero = stato.tappe.length >= 2;
  pagina.ricerca.hidden = giroVero;
  pagina.giro.hidden = !giroVero && pagina.messaggioGiro.hidden;
  pagina.giroRiga.hidden = !giroVero;
  pagina.giroTotale.textContent = giroVero ? testoGiroInBreve() : "";
  disegnaLegenda();
  const voci = stato.tappe.map(({ id, mezzo }, i) => {
    const voce = crea("li");
    if (i) voce.append(mezzo ? segnoMezzo(mezzo) : crea("span", "catena-buco", "?"));
    const tappa = crea("span", "tappa");
    const posto = luogo(id);
    tappa.title = testoLuogo(posto);
    const togli = crea("button", "tappa-togli", "×");
    togli.type = "button";
    togli.setAttribute("aria-label", `Togli ${testoLuogo(posto)} dal giro`);
    togli.addEventListener("click", () => rimuoviTappa(i));
    tappa.append(crea("span", posto.tipo === "aeroporto" ? "codice" : "tappa-nome", nomeBreve(posto)), togli);
    voce.append(tappa);
    return voce;
  });
  if (stato.fase !== "chiuso" && trattaDaScegliere(stato.tappe) < 0) {
    const prossima = crea("li");
    const invito = stato.fase === "ritorno" ? "scegli il ritorno" : `scegli tappa ${stato.tappe.length + 1}`;
    prossima.append(segnoMezzo(stato.mezzo), crea("span", "tappa-prossima", invito));
    voci.push(prossima);
  }
  pagina.catena.replaceChildren(...voci);
  pagina.catena.scrollLeft = pagina.catena.scrollWidth;
}

function segnoMezzo(mezzo) {
  const segno = crea("span", "catena-mezzo");
  segno.setAttribute("role", "img");
  segno.setAttribute("aria-label", `in ${mezzo}`);
  segno.append(icona(mezzo));
  return segno;
}

function testoGiroInBreve() {
  const riepilogo = riepilogoGiro(stato.rete, stato.tappe);
  return `${testoTratte(riepilogo.tratte.length)} · ${testoTotale(riepilogo)}`;
}

function disegnaLegenda() {
  pagina.legenda.hidden = stato.fase === "chiuso";
  pagina.legendaAttiva.hidden = stato.fase !== "tappe";
  pagina.legendaStagionale.hidden = stato.fase !== "tappe" || stato.mezzo === "treno";
  pagina.legendaDentro.hidden = stato.fase !== "ritorno";
  pagina.legendaFuori.hidden = stato.fase !== "ritorno";
  pagina.legendaGiro.hidden = stato.tappe.length < 2;
}

function mostraMessaggioGiro(testo) {
  pagina.messaggioGiro.textContent = testo;
  pagina.messaggioGiro.hidden = !testo;
}

// ---------------------------------------------------------------- lista

function pallini(giorni) {
  const gruppo = crea("span", "giorni");
  gruppo.setAttribute("role", "img");
  gruppo.setAttribute("aria-label", testoGiorni(giorni));
  gruppo.title = testoGiorni(giorni);
  giorni.forEach((vola) => gruppo.append(crea("span", vola ? "giorno vola" : "giorno")));
  return gruppo;
}

function testoCompagnie(meta) {
  if (!meta.compagnie.length) return "Compagnia non indicata";
  return meta.compagnie.map((c) => (c.voli_sett ? `${c.nome} ${c.voli_sett}` : c.nome)).join(" · ");
}

function testoSoloAndata(meta) {
  return meta.soloAndata ? "solo andata nei dati" : "";
}

// Chilometri, tempo e avvertenze. Dei treni si dice "circa": cambiano da una corsa all'altra.
function testoDettagli(meta) {
  if (meta.mezzo === "aereo") return [testoKm(meta.km), testoDurata(meta.durata), testoStato(meta), testoSoloAndata(meta)].filter(Boolean).join(" · ");
  const veloce = veloceDaDire(meta);
  return [meta.km ? `circa ${testoKm(meta.km)}` : "", veloce ? `il più veloce ${testoDurata(veloce)}` : "", testoGiorniTreno(meta), testoSoloAndata(meta)].filter(Boolean).join(" · ");
}

function segnoMeta(meta) {
  if (meta.mezzo === "aereo") return crea("span", "codice", meta.id);
  const segno = crea("span", "codice");
  segno.append(icona("treno"));
  return segno;
}

function parteDestra(meta) {
  const destra = crea("span", "meta-destra");
  if (meta.mezzo === "treno") destra.append(crea("span", "meta-voli", meta.durata ? `circa ${testoDurata(meta.durata)}` : "durata non nota"));
  if (meta.voliSett) destra.append(crea("span", "meta-voli", `${meta.voliSett} voli/sett`));
  if (meta.giorni) destra.append(pallini(meta.giorni));
  return destra;
}

function rigaMeta(meta) {
  const riga = crea("button", meta.stato === "attiva" ? "meta" : "meta stagionale");
  riga.type = "button";
  riga.dataset.codice = meta.id;
  riga.setAttribute("aria-pressed", String(meta.id === stato.selezionata));
  riga.addEventListener("click", () => selezionaMeta(meta.id));

  const centro = crea("span");
  const nome = crea("span", "meta-nome", meta.citta);
  nome.append(crea("span", "meta-paese", ` · ${nomePaese(meta.paese)}`));
  centro.append(nome, crea("span", "meta-dettagli", testoCompagnie(meta)));

  centro.append(crea("span", "meta-dettagli", testoDettagli(meta)));
  riga.append(segnoMeta(meta), centro, parteDestra(meta));

  const aggiungi = crea("button", "aggiungi", "+");
  aggiungi.type = "button";
  aggiungi.setAttribute("aria-label", `Aggiungi ${meta.citta} come tappa ${stato.tappe.length + 1}`);
  aggiungi.addEventListener("click", () => aggiungiTappa(meta.id));

  const voce = crea("li", "riga-meta");
  voce.append(riga, aggiungi);
  return voce;
}

function rigaRitorno(meta, cittaPartenza) {
  const riga = crea("button", "meta ritorno-riga");
  riga.type = "button";
  riga.dataset.codice = meta.id;
  riga.setAttribute("aria-pressed", String(meta.id === stato.selezionata));
  riga.addEventListener("click", () => selezionaMeta(meta.id));

  const centro = crea("span");
  const nome = crea("span", "meta-nome", meta.citta);
  nome.append(crea("span", "meta-paese", ` · ${nomePaese(meta.paese)}`));
  centro.append(nome, crea("span", "meta-vicino", testoVicino(meta.distanza, cittaPartenza)));
  centro.append(crea("span", "meta-dettagli", testoCompagnie(meta)));
  centro.append(crea("span", "meta-dettagli", testoDettagli(meta)));
  riga.append(segnoMeta(meta), centro, parteDestra(meta));

  const scegli = crea("button", "scegli", "Scegli");
  scegli.type = "button";
  scegli.setAttribute("aria-label", `Torna a ${meta.citta}`);
  scegli.addEventListener("click", () => scegliRitorno(meta.id));

  const voce = crea("li", "riga-meta");
  voce.append(riga, scegli);
  return voce;
}

function mostraVuoto(testo, azioni = []) {
  pagina.vuoto.textContent = testo;
  pagina.vuoto.hidden = !testo;
  pagina.vuotoAzioni.hidden = !azioni.length;
  pagina.vuotoAzioni.replaceChildren(...azioni.map(({ nome, azione }) => {
    const bottone = crea("button", "azione azione-neutra", nome);
    bottone.type = "button";
    bottone.addEventListener("click", azione);
    return bottone;
  }));
}

// Lo spostamento fino al punto di partenza, e quanto ci si puo' fidare dei dati di qui.
function disegnaAvviso() {
  const frasi = [];
  if (stato.fase !== "chiuso" && stato.da) {
    const [ultima, da] = [luogo(ultimaTappa()), luogo(stato.da)];
    if (ultima !== da) {
      const { distanza } = stato.punti.find((p) => p.luogo === da);
      frasi.push(`Da ${nomeBreve(ultima)} a ${nomeBreve(da)} sono ${distanza} km, da fare per conto tuo.`);
    }
    if (stato.mezzo === "aereo") {
      if (!stato.dati.aeroporti[stato.da].settimana_completa && stato.mete.some((m) => m.voliSett)) {
        frasi.push("Per questo aeroporto manca qualche giorno nei dati: voli e giorni possono essere più di così.");
      }
    } else if (stato.rete.treni.copertura[da.paese] !== "buona") {
      frasi.push("Per questo paese i dati dei treni sono parziali: può mancare qualcosa.");
    }
  }
  pagina.avviso.hidden = !frasi.length;
  pagina.avviso.textContent = frasi.join(" ");
}

function altroMezzo() {
  return stato.mezzo === "treno" ? "aereo" : "treno";
}

// Se da qui non si parte con questo mezzo si dice perche', e si propone di cercare piu' lontano o di cambiare mezzo.
function mostraNessunaPartenza() {
  const azioni = [];
  const senzaFerrovie = stato.mezzo === "treno" && stato.rete.treni.copertura[luogo(ultimaTappa()).paese] === "senza ferrovie";
  if (stato.raggioVicino < VICINO_MASSIMO && !senzaFerrovie) {
    const raggio = stato.raggioVicino + VICINO_PASSO;
    azioni.push({ nome: `Cerca entro ${raggio} km`, azione: () => cercaPiuLontano() });
  }
  if (stato.rete.treni) azioni.push({ nome: `Passa ${altroMezzo() === "treno" ? "al treno" : "all'aereo"}`, azione: () => scegliMezzo(altroMezzo()) });
  mostraVuoto(perCheNulla(stato.rete, ultimaTappa(), stato.mezzo, stato.raggioVicino), azioni);
}

// Aereo o treno, e da dove: sempre in vista finche' il giro non e' chiuso. Senza i dati dei treni non serve.
function disegnaMezzi() {
  pagina.mezzi.hidden = !stato.rete?.treni || stato.fase === "chiuso";
  pagina.pillolaDa.hidden = !partenza();
  pagina.mezzoAereo.setAttribute("aria-pressed", String(stato.mezzo === "aereo"));
  pagina.mezzoTreno.setAttribute("aria-pressed", String(stato.mezzo === "treno"));
  if (pagina.mezzi.hidden || !partenza()) return;
  const scelte = stato.punti.map(({ luogo: punto, distanza }) => {
    const nome = stato.mezzo === "treno" ? nomeFermata(stato.rete, punto.id) : testoLuogo(punto);
    return [punto.id, `Da ${nome}${distanza ? ` · ${distanza} km` : ""}`];
  });
  if (!scelte.length) scelte.push(["", "Nessuna partenza qui vicino"]);
  if (stato.raggioVicino < VICINO_MASSIMO) scelte.push(["+", `Cerca entro ${stato.raggioVicino + VICINO_PASSO} km...`]);
  pagina.puntoDa.replaceChildren(...scelte.map(([valore, nome]) => {
    const opzione = crea("option", null, nome);
    opzione.value = valore;
    return opzione;
  }));
  pagina.puntoDa.value = stato.da || "";
}

function disegnaLista() {
  const inTreno = stato.mezzo === "treno";
  const visibili = filtraMete(stato.mete, stato.filtri);
  const attive = stato.mete.filter((m) => m.stato === "attiva").length;
  const origine = stato.da || ultimaTappa();
  pagina.titolo.textContent = `${testoMete(visibili.length, stato.mezzo)} da ${nomeBreve(luogo(origine))}`;
  pagina.filtroAttive.textContent = `Attive ${attive}`;
  pagina.filtroStagionali.textContent = `Stagionali ${stato.mete.length - attive}`;
  pagina.filtroAttive.hidden = inTreno;
  pagina.filtroStagionali.hidden = inTreno;
  pagina.pillolaDurata.hidden = !inTreno;
  pagina.lista.replaceChildren(...visibili.map(rigaMeta));

  pagina.filtri.hidden = !stato.mete.length;
  if (!stato.da) {
    if (stato.rete.treni) mostraNessunaPartenza();
    else mostraVuoto("Da qui nessun volo diretto nell'area.");
  } else if (!visibili.length) {
    mostraVuoto(stato.mete.length ? "Nessuna meta con questi filtri: prova ad allargarli." : "Da qui nessuna meta diretta.");
  } else {
    mostraVuoto("");
  }
}

function ritorniAttuali() {
  return trovaRitorni(stato.rete, partenza(), stato.mete, stato.raggio);
}

function disegnaListaRitorni() {
  const { dentro } = ritorniAttuali();
  const cittaPartenza = luogo(partenza()).nome;
  pagina.titolo.textContent = testoRitorni(dentro.length, stato.raggio);
  pagina.raggioTesto.textContent = `Ritorno entro ${stato.raggio} km da ${cittaPartenza}`;
  pagina.raggio.value = stato.raggio;
  pagina.lista.replaceChildren(...dentro.map((meta) => rigaRitorno(meta, cittaPartenza)));
  if (!stato.da && stato.rete.treni) {
    mostraNessunaPartenza();
  } else {
    mostraVuoto(dentro.length ? "" : `Nessun ritorno in ${stato.mezzo} entro ${stato.raggio} km: prova ad allargare il raggio${stato.rete.treni ? " o a cambiare mezzo" : ""}.`);
  }
}

function schedaTratta({ da, a, mezzo, meta, spostamento }, indice) {
  const voce = crea("li", "tratta");
  if (!mezzo) {
    voce.append(crea("div", "tratta-nome", `${da.nome} > ${a.nome}`), crea("span", "tratta-dettagli", "Tratta da scegliere"));
    return voce;
  }
  if (spostamento) voce.append(crea("p", "tratta-cambio", testoSpostamento(spostamento, mezzo, indice === 0)));
  const inTreno = mezzo === "treno";
  const testa = crea("div", "tratta-testa");
  const nome = crea("span", inTreno ? "tratta-nome" : "tratta-nome codice");
  const capo = (posto) => (inTreno ? nomeFermata(stato.rete, posto.id) : posto.id);
  nome.append(icona(mezzo), ` ${capo(da)} > ${capo(a)}`);
  testa.append(nome);
  if (meta) {
    const circa = inTreno ? "circa " : "";
    const tempi = [`${circa}${testoKm(meta.km)}`, testoDurata(meta.durata) || "durata non nota"].join(" · ");
    testa.append(crea("span", "tratta-tempi", tempi));
  }
  voce.append(testa);
  if (!inTreno) voce.append(crea("span", "tratta-citta", `${da.nome} - ${a.nome}`));
  if (!meta) {
    voce.append(crea("span", "tratta-dettagli", "Questa tratta non è più nei dati."));
    return voce;
  }
  const compagnie = crea("span", "tratta-dettagli", testoCompagnie(meta));
  if (veloceDaDire(meta)) compagnie.append(` · il più veloce ${testoDurata(meta.veloce)}`);
  if (testoGiorniTreno(meta)) compagnie.append(` · ${testoGiorniTreno(meta)}`);
  if (meta.voliSett) compagnie.append(` · ${meta.voliSett} voli/sett`);
  if (testoStato(meta)) compagnie.append(crea("span", "tratta-stagionale", ` · ${testoStato(meta)}`));
  voce.append(compagnie);
  if (meta.giorni) voce.append(pallini(meta.giorni));
  return voce;
}

function disegnaRiepilogo() {
  const riepilogo = riepilogoGiro(stato.rete, stato.tappe);
  const cittaPartenza = luogo(partenza()).nome;
  const cittaFine = luogo(ultimaTappa()).nome;
  const chiuso = stato.fase === "chiuso";
  pagina.riepilogoTitolo.textContent = chiuso ? "Il tuo giro" : "Il giro finora";
  pagina.riepilogoTratte.replaceChildren(...riepilogo.tratte.map(schedaTratta));
  pagina.riepilogoTotale.replaceChildren(
    crea("span", null, `Totale: ${testoTratte(riepilogo.tratte.length)}`),
    crea("span", null, testoTotale(riepilogo)),
  );
  pagina.riepilogoFine.hidden = !chiuso;
  pagina.riepilogoFine.textContent = riepilogo.distanzaFinale === 0
    ? `Torni a ${cittaPartenza}.`
    : `Torni a ${cittaFine}, a ${testoKm(riepilogo.distanzaFinale)} da ${cittaPartenza === cittaFine ? "dove sei partito" : cittaPartenza}.`;
  pagina.cambiaRitorno.hidden = !chiuso;
  pagina.azioniRientro.hidden = stato.fase === "tappe";
  if (chiuso) pagina.titolo.textContent = "Giro chiuso";
}

// Il pannello cambia a seconda della fase: mete, ritorni o riepilogo finale.
function disegnaPannello() {
  const { fase } = stato;
  pagina.chiudiGiro.hidden = fase !== "tappe" || stato.tappe.length < 2 || trattaDaScegliere(stato.tappe) > 0;
  pagina.ritorno.hidden = fase !== "ritorno";
  pagina.riepilogo.hidden = fase === "tappe";
  pagina.azioniRientro.hidden = fase === "tappe";
  if (fase === "tappe") {
    disegnaLista();
  } else {
    pagina.filtri.hidden = true;
    pagina.lista.replaceChildren();
    mostraVuoto("");
    if (fase === "ritorno") disegnaListaRitorni();
    disegnaRiepilogo();
  }
  disegnaMezzi();
  disegnaAvviso();
  disegnaBuco();
}

// Dopo aver tolto una tappa: i modi diretti per riempire il buco, scelti da chi viaggia e mai dal sito.
function disegnaBuco() {
  const indice = trattaDaScegliere(stato.tappe);
  pagina.buco.hidden = indice < 0;
  if (indice < 0) return;
  // Una domanda alla volta: le mete tornano quando il giro e' di nuovo intero.
  pagina.titolo.textContent = "C'è una tratta da scegliere";
  for (const parte of [pagina.mezzi, pagina.filtri, pagina.avviso]) parte.hidden = true;
  pagina.lista.replaceChildren();
  mostraVuoto("");
  const [da, a] = [luogo(stato.tappe[indice - 1].id), luogo(stato.tappe[indice].id)];
  const modi = modiDiretti(stato.rete, da.id, a.id)
    .sort((x, y) => (y.vicino - x.vicino) || (x.meta.durata || Infinity) - (y.meta.durata || Infinity)).slice(0, 4);
  pagina.bucoTesto.textContent = modi.length
    ? `Come vai da ${da.nome} a ${a.nome}?`
    : `Da ${da.nome} a ${a.nome} non c'è nulla di diretto.`;
  const scelte = modi.map((modo) => {
    const bottone = crea("button", "azione azione-neutra buco-scelta");
    bottone.type = "button";
    const durata = testoDurata(modo.meta.durata);
    const nome = modo.mezzo === "treno" ? nomeFermata(stato.rete, modo.da.id) : modo.da.id;
    bottone.append(icona(modo.mezzo), `Da ${nome}${modo.distanza ? ` (${modo.distanza} km)` : ""}${durata ? ` · ${durata}` : ""}`);
    bottone.addEventListener("click", () => {
      stato.tappe = stato.tappe.map((t, i) => (i === indice ? { ...t, mezzo: modo.mezzo, da: modo.da.id } : t));
      aggiornaGiro();
    });
    return bottone;
  });
  const taglia = crea("button", "azione azione-neutra", stato.tappe.length - indice > 1 ? `Togli ${a.nome} e il resto` : `Togli ${a.nome}`);
  taglia.type = "button";
  taglia.addEventListener("click", () => {
    stato.tappe = stato.tappe.slice(0, indice);
    if (stato.fase !== "tappe") stato.fase = faseDiChiusura();
    aggiornaGiro();
  });
  pagina.bucoScelte.replaceChildren(...scelte, taglia);
}

function disegnaFiltroPaese() {
  const scelte = [{ codice: "", nome: "Tutti i paesi" }, ...paesiDelleMete(stato.mete)];
  pagina.filtroPaese.replaceChildren(...scelte.map(({ codice, nome }) => {
    const opzione = crea("option", null, nome);
    opzione.value = codice;
    return opzione;
  }));
  pagina.filtroPaese.value = stato.filtri.paese;
}

function linkEsterno(testo, url) {
  const link = crea("a", null, testo);
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  return link;
}

// Nel pannello solo la data e il rimando: fonti e licenze complete stanno in Informazioni.
function disegnaFonti() {
  const { dati } = stato;
  const collegamento = crea("a", null, "Fonti e licenze");
  collegamento.href = "#informazioni";
  pagina.fonti.replaceChildren(
    `Dati aggiornati al ${testoData(dati.aggiornato)}. Controlla sempre con la compagnia prima di prenotare. `
      + (stato.treniMancanti ? "I dati dei treni ora non sono disponibili: il sito funziona solo con gli aerei. " : ""),
    collegamento,
  );
}

function disegnaInformazioni() {
  const { dati } = stato;
  const partenzeContate = Object.values(stato.rete.luoghi).filter((l) => l.partenze).length;
  const rotte = dati.rotte.filter((r) => r.stato !== "nascosta").length;
  pagina.infoStato.textContent = `Versione ${pagina.versione.textContent.replace("v", "") || "non nota"}. `
    + `Dati aggiornati al ${testoData(dati.aggiornato)}: ${partenzeContate} aeroporti e ${rotte} rotte.`;
  const voce = (fonte, spiega) => {
    const riga = crea("li");
    riga.append(linkEsterno(fonte.nome, fonte.url), ` (${fonte.licenza}): ${spiega}`);
    return riga;
  };
  const spiegazioni = {
    "omaxim/airline-route-data": "rotte, voli a settimana e giorni, ricavati dagli orari di flightsfrom.com",
    Wikipedia: "rotte stagionali e annunciate, dalle pagine degli aeroporti",
    OurAirports: "nomi, coordinate e paesi degli aeroporti",
    GeoNames: "nomi, posizione e abitanti delle città",
  };
  pagina.infoFonti.replaceChildren(
    ...dati.fonti.map((fonte) => voce(fonte, spiegazioni[fonte.nome] || "dati del sito")),
    ...CREDITI_MAPPA.map((credito) => voce(credito, credito.ruolo)),
  );
  const { treni } = stato.rete;
  pagina.infoTreni.hidden = !treni;
  if (!treni) return;
  const orari = (f) => `orari dei treni, presi il ${testoData(f.data)}${f.tramite ? `, tramite ${f.tramite.nome}` : ""}`;
  const tramiti = new Map(treni.fonti.filter((f) => f.tramite).map((f) => [f.tramite.nome, f.tramite]));
  pagina.infoFontiTreni.replaceChildren(
    ...[...tramiti.values()].map((t) => {
      const riga = crea("li");
      riga.append(linkEsterno(t.nome, t.url), ": raccolta di orari aperti da cui arrivano alcune delle fonti qui sotto");
      return riga;
    }),
    ...treni.fonti.map((f) => voce({ ...f, licenza: f.licenza.startsWith("non indicata") ? `licenza ${f.licenza}` : f.licenza }, orari(f))),
  );
}

let changelogCaricato = false;

function caricaChangelog() {
  if (changelogCaricato) return;
  changelogCaricato = true;
  fetch("CHANGELOG.md", { cache: "no-cache" })
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((testo) => {
      pagina.infoChangelog.replaceChildren(...leggiChangelog(testo).flatMap(({ titolo, voci }) => {
        const elenco = crea("ul");
        elenco.append(...voci.map((v) => crea("li", null, v)));
        return [crea("h4", null, titolo), elenco];
      }));
    })
    .catch(() => {
      changelogCaricato = false;
      pagina.infoChangelog.replaceChildren(crea("p", "pagina-nota", "Non riesco a leggere le novità: riprova tra poco."));
    });
}

// ---------------------------------------------------------------- azioni

// Da dove si riparte con il mezzo scelto. Un punto scelto a mano resta finche' e' ancora tra quelli possibili.
function aggiornaPartenza(preferito = null) {
  const { punti, scelto } = puntiDiPartenza(stato.rete, ultimaTappa(), stato.mezzo, stato.raggioVicino);
  stato.punti = punti;
  stato.da = punti.some((p) => p.luogo.id === preferito) ? preferito : scelto?.luogo.id || null;
  stato.mete = stato.da ? meteDaLuogo(stato.rete, stato.da, stato.mezzo).filter((m) => m.id !== ultimaTappa()) : [];
}

// Ridisegna tutto dopo un cambio del giro: le mete sono sempre quelle dell'ultima tappa.
function aggiornaGiro() {
  stato.raggioVicino = VICINO_KM;
  aggiornaPartenza();
  pagina.campo.value = testoLuogo(luogo(partenza()));
  chiudiSuggerimenti();
  aggiornaTogli();
  ridisegna();
}

function ridisegna() {
  stato.selezionata = null;
  stato.filtri.paese = "";
  disegnaCatena();
  disegnaFiltroPaese();
  disegnaPannello();
  aggiornaMisureMappa();
  disegnaRotte(true);
  pagina.lista.parentElement.scrollTop = 0;
}

function scegliMezzo(mezzo) {
  if (mezzo === stato.mezzo) return;
  stato.mezzo = mezzo;
  if (!partenza()) {
    mostraInvito();
    disegnaPartenze();
    return;
  }
  stato.raggioVicino = VICINO_KM;
  aggiornaPartenza();
  ridisegna();
}

function cercaPiuLontano() {
  stato.raggioVicino += VICINO_PASSO;
  aggiornaPartenza(stato.da);
  ridisegna();
}

// Una nuova partenza dal campo di ricerca inizia un giro nuovo. Da una citta' si parte in treno; da un aeroporto con il mezzo scelto.
function iniziaGiro(id) {
  stato.tappe = [{ id, mezzo: null, da: null }];
  if (luogo(id).tipo === "citta") stato.mezzo = "treno";
  stato.fase = "tappe";
  stato.ritornoAggiunto = false;
  mostraMessaggioGiro("");
  aggiornaGiro();
}

// Se la partenza era un aeroporto e la prima tratta parte da un altro posto, il giro parte da li':
// chi esce di casa per prendere il treno a Torino non passa prima da Caselle.
function accoda(id) {
  const prime = stato.tappe.length === 1 && luogo(partenza()).tipo === "aeroporto"
    ? [{ id: stato.da, mezzo: null, da: null }] : stato.tappe;
  stato.tappe = [...prime, { id, mezzo: stato.mezzo, da: stato.da }];
}

function aggiungiTappa(id) {
  accoda(id);
  mostraMessaggioGiro("");
  aggiornaGiro();
}

function rimuoviTappa(indice) {
  const tappe = togliTappa(stato.tappe, indice);
  if (!tappe.length) {
    ricomincia();
    return;
  }
  stato.tappe = tappe;
  stato.ritornoAggiunto = false;
  if (stato.fase !== "tappe") stato.fase = trattaDaScegliere(tappe) > 0 ? "tappe" : faseDiChiusura();
  mostraMessaggioGiro("");
  aggiornaGiro();
}

// Se l'ultima tappa e' gia' la partenza il giro e' chiuso; con meno di due tappe non c'e' nulla da chiudere.
function faseDiChiusura() {
  if (stato.tappe.length < 2) return "tappe";
  return ultimaTappa() === partenza() ? "chiuso" : "ritorno";
}

function chiudiGiro() {
  stato.fase = faseDiChiusura();
  stato.ritornoAggiunto = false;
  mostraMessaggioGiro("");
  aggiornaGiro();
}

function scegliRitorno(id) {
  accoda(id);
  stato.fase = "chiuso";
  stato.ritornoAggiunto = true;
  mostraMessaggioGiro("");
  aggiornaGiro();
}

function cambiaRitorno() {
  stato.tappe = stato.tappe.slice(0, -1);
  stato.ritornoAggiunto = false;
  stato.fase = "ritorno";
  mostraMessaggioGiro("");
  aggiornaGiro();
}

// Si torna ad aggiungere tappe. Se il ritorno era stato scelto, si toglie; le tappe aggiunte col "+" restano.
function annullaRientro() {
  if (stato.ritornoAggiunto) stato.tappe = stato.tappe.slice(0, -1);
  stato.ritornoAggiunto = false;
  stato.fase = "tappe";
  mostraMessaggioGiro("");
  aggiornaGiro();
}

function cambiaRaggio(adatta) {
  stato.raggio = Number(pagina.raggio.value);
  const { dentro } = ritorniAttuali();
  if (!dentro.some((m) => m.id === stato.selezionata)) stato.selezionata = null;
  disegnaPannello();
  disegnaRotte(adatta);
}

function aggiornaTogli() {
  pagina.togli.hidden = !partenza() && !pagina.campo.value;
}

function mostraInvito() {
  const inTreno = stato.mezzo === "treno";
  pagina.titolo.textContent = "Da dove parti?";
  pagina.campo.placeholder = inTreno ? "Partenza: città con stazione" : "Partenza: città o aeroporto";
  disegnaMezzi();
  pagina.buco.hidden = true;
  pagina.filtri.hidden = true;
  pagina.avviso.hidden = true;
  pagina.chiudiGiro.hidden = true;
  pagina.ritorno.hidden = true;
  pagina.riepilogo.hidden = true;
  pagina.azioniRientro.hidden = true;
  pagina.lista.replaceChildren();
  mostraVuoto(inTreno
    ? "Scrivi una città qui sopra, oppure tocca un punto sulla mappa. Sulla mappa ci sono le città più grandi: le altre si trovano scrivendo il nome."
    : "Scrivi una città o un codice qui sopra, oppure tocca un punto sulla mappa.");
}

// Torna all'inizio: nessun giro, tutti gli aeroporti sulla mappa, filtri azzerati.
function ricomincia() {
  stato.tappe = [];
  stato.fase = "tappe";
  stato.ritornoAggiunto = false;
  stato.raggio = impostazioni.raggio;
  stato.da = null; // il mezzo resta quello scelto
  stato.punti = [];
  stato.mete = [];
  stato.selezionata = null;
  stato.filtri = { attive: true, stagionali: impostazioni.stagionali, paese: "", durata: DURATA_INIZIALE };
  pagina.filtroAttive.setAttribute("aria-pressed", "true");
  pagina.filtroStagionali.setAttribute("aria-pressed", String(impostazioni.stagionali));
  pagina.filtroDurata.value = String(DURATA_INIZIALE);
  pagina.campo.value = "";
  mostraMessaggioGiro("");
  chiudiSuggerimenti();
  aggiornaTogli();
  disegnaCatena();
  mostraInvito();
  disegnaPartenze();
  aggiornaMisureMappa();
  mappa.setView(CENTRO_EUROPA, 4);
  pagina.lista.parentElement.scrollTop = 0;
}

function selezionaMeta(codice) {
  stato.selezionata = stato.selezionata === codice ? null : codice;
  disegnaPannello();
  disegnaRotte(false);
}

function aggiornaFiltri() {
  const visibili = filtraMete(stato.mete, stato.filtri);
  if (!visibili.some((m) => m.id === stato.selezionata)) stato.selezionata = null;
  disegnaLista();
  disegnaRotte(true);
}

function alternaFiltro(bottone, chiave) {
  stato.filtri[chiave] = !stato.filtri[chiave];
  bottone.setAttribute("aria-pressed", String(stato.filtri[chiave]));
  aggiornaFiltri();
}

pagina.filtroAttive.addEventListener("click", () => alternaFiltro(pagina.filtroAttive, "attive"));
pagina.filtroStagionali.addEventListener("click", () => alternaFiltro(pagina.filtroStagionali, "stagionali"));
pagina.filtroPaese.addEventListener("change", () => {
  stato.filtri.paese = pagina.filtroPaese.value;
  aggiornaFiltri();
});
pagina.filtroDurata.addEventListener("change", () => {
  stato.filtri.durata = Number(pagina.filtroDurata.value);
  aggiornaFiltri();
});
pagina.mezzoAereo.addEventListener("click", () => scegliMezzo("aereo"));
pagina.mezzoTreno.addEventListener("click", () => scegliMezzo("treno"));
pagina.puntoDa.addEventListener("change", () => {
  if (pagina.puntoDa.value === "+") {
    cercaPiuLontano();
    return;
  }
  aggiornaPartenza(pagina.puntoDa.value);
  ridisegna();
});
pagina.ricomincia.addEventListener("click", ricomincia);
pagina.nuovoViaggio.addEventListener("click", ricomincia);
pagina.chiudiGiro.addEventListener("click", chiudiGiro);
pagina.annullaRientro.addEventListener("click", annullaRientro);
pagina.cambiaRitorno.addEventListener("click", cambiaRitorno);
pagina.raggio.addEventListener("input", () => cambiaRaggio(false));
pagina.raggio.addEventListener("change", () => cambiaRaggio(true));

// ---------------------------------------------------------------- schede

function schedaDaIndirizzo() {
  const scheda = window.location.hash.slice(1);
  return SCHEDE.includes(scheda) ? scheda : "giro";
}

// Le schede usano l'indirizzo (#aiuto): cosi' il tasto Indietro del telefono torna al giro.
function mostraScheda() {
  const attiva = schedaDaIndirizzo();
  for (const scheda of SCHEDE) {
    const aperta = scheda === attiva;
    document.getElementById(`scheda-${scheda}`).setAttribute("aria-selected", String(aperta));
    document.getElementById(`vista-${scheda}`).hidden = !aperta;
  }
  const inGiro = attiva === "giro";
  pagina.ricerca.classList.toggle("nascosta-in-pagina", !inGiro);
  pagina.giro.classList.toggle("nascosta-in-pagina", !inGiro);
  if (inGiro) {
    mappa.invalidateSize({ pan: false });
    if (partenza()) disegnaRotte(true);
  } else {
    document.getElementById(`vista-${attiva}`).scrollTop = 0;
    if (attiva === "informazioni") {
      if (stato.rete) disegnaInformazioni();
      caricaChangelog();
    }
  }
}

function apriScheda(scheda) {
  const indirizzo = scheda === "giro" ? window.location.pathname + window.location.search : `#${scheda}`;
  if (scheda === schedaDaIndirizzo()) return;
  if (scheda === "giro") {
    window.history.pushState(null, "", indirizzo);
    mostraScheda();
  } else {
    window.location.hash = scheda;
  }
}

for (const scheda of SCHEDE) {
  document.getElementById(`scheda-${scheda}`).addEventListener("click", () => apriScheda(scheda));
}
window.addEventListener("hashchange", mostraScheda);
window.addEventListener("popstate", mostraScheda);

function disegnaImpostazioni() {
  pagina.opzioneRaggio.value = impostazioni.raggio;
  pagina.opzioneRaggioTesto.textContent = `Raggio di ritorno predefinito: ${impostazioni.raggio} km`;
  pagina.opzioneStagionali.checked = impostazioni.stagionali;
}

function salvaOpzioni() {
  const riuscito = salvaImpostazioni(memoria, impostazioni);
  pagina.opzioniStato.textContent = riuscito
    ? "Salvato."
    : "Questo browser non permette di salvare: le scelte valgono finché la pagina resta aperta.";
}

pagina.opzioneRaggio.addEventListener("input", () => {
  impostazioni.raggio = Number(pagina.opzioneRaggio.value);
  // Il raggio vale subito, a meno che non si stia gia' scegliendo un ritorno con il proprio cursore.
  if (stato.fase !== "ritorno") stato.raggio = impostazioni.raggio;
  disegnaImpostazioni();
  salvaOpzioni();
});

pagina.opzioneStagionali.addEventListener("change", () => {
  impostazioni.stagionali = pagina.opzioneStagionali.checked;
  stato.filtri.stagionali = impostazioni.stagionali;
  pagina.filtroStagionali.setAttribute("aria-pressed", String(impostazioni.stagionali));
  if (partenza() && stato.fase === "tappe") disegnaPannello();
  salvaOpzioni();
});

// ---------------------------------------------------------------- ricerca

function chiudiSuggerimenti() {
  stato.trovati = [];
  stato.evidenziato = -1;
  pagina.suggerimenti.hidden = true;
  pagina.suggerimenti.replaceChildren();
  pagina.campo.setAttribute("aria-expanded", "false");
  pagina.campo.removeAttribute("aria-activedescendant");
}

function disegnaSuggerimenti() {
  const voci = stato.trovati.map((trovato, i) => {
    const { id, tipo, nome, paese } = trovato;
    const voce = crea("li", "suggerimento");
    voce.id = `suggerimento-${i}`;
    voce.setAttribute("role", "option");
    voce.setAttribute("aria-selected", String(i === stato.evidenziato));
    const testo = crea("span", null, nome);
    const spiega = tipo === "aeroporto" ? stato.dati.aeroporti[id].nome : "Città, in treno";
    testo.append(crea("small", null, `${spiega} · ${nomePaese(paese)}`));
    const segno = crea("span", "codice", tipo === "aeroporto" ? id : undefined);
    if (tipo !== "aeroporto") segno.append(icona("treno"));
    voce.append(segno, testo);
    // pointerdown arriva prima che il campo perda il fuoco e chiuda l'elenco
    voce.addEventListener("pointerdown", (evento) => {
      evento.preventDefault();
      iniziaGiro(id);
    });
    return voce;
  });
  if (!voci.length) {
    voci.push(crea("li", "suggerimento-vuoto", "Nessun posto trovato nell'area."));
  }
  pagina.suggerimenti.replaceChildren(...voci);
  pagina.suggerimenti.hidden = false;
  pagina.campo.setAttribute("aria-expanded", "true");
  if (stato.evidenziato >= 0) {
    pagina.campo.setAttribute("aria-activedescendant", `suggerimento-${stato.evidenziato}`);
    document.getElementById(`suggerimento-${stato.evidenziato}`).scrollIntoView({ block: "nearest" });
  } else {
    pagina.campo.removeAttribute("aria-activedescendant");
  }
}

pagina.togli.addEventListener("click", (evento) => {
  ricomincia();
  // Da tastiera il pulsante sparisce: il fuoco passa al campo. Col dito no, aprirebbe la tastiera.
  if (evento.detail === 0) pagina.campo.focus();
});

pagina.campo.addEventListener("input", () => {
  aggiornaTogli();
  if (!stato.rete) return;
  if (!pagina.campo.value.trim()) {
    chiudiSuggerimenti();
    return;
  }
  stato.trovati = cercaLuoghi(stato.rete, pagina.campo.value, 8, stato.mezzo === "treno");
  stato.evidenziato = -1;
  disegnaSuggerimenti();
});

pagina.campo.addEventListener("focus", () => pagina.campo.select());

pagina.campo.addEventListener("keydown", (evento) => {
  if (evento.key === "Escape") {
    chiudiSuggerimenti();
    return;
  }
  if (!stato.trovati.length) return;
  if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
    evento.preventDefault();
    const passo = evento.key === "ArrowDown" ? 1 : -1;
    stato.evidenziato = (stato.evidenziato + passo + stato.trovati.length) % stato.trovati.length;
    disegnaSuggerimenti();
  } else if (evento.key === "Enter") {
    evento.preventDefault();
    iniziaGiro(stato.trovati[Math.max(stato.evidenziato, 0)].id);
    pagina.campo.blur();
  }
});

pagina.campo.addEventListener("blur", () => {
  chiudiSuggerimenti();
  if (partenza()) pagina.campo.value = testoLuogo(luogo(partenza()));
  aggiornaTogli();
});

// ---------------------------------------------------------------- pannello trascinabile

const FERMATE = [0, 0.45, 0.85]; // 0 = solo il titolo
let fermata = 1;

function schermoLargo() {
  return window.matchMedia("(min-width: 900px)").matches;
}

function altezzaFermata(indice) {
  const contenitore = pagina.pannello.parentElement.clientHeight;
  return Math.max(pagina.maniglia.offsetHeight, contenitore * FERMATE[indice]);
}

function vaiAFermata(indice) {
  fermata = indice;
  pagina.pannello.classList.add("animato");
  pagina.pannello.style.height = `${altezzaFermata(indice)}px`;
}

let trascinamento = null;

pagina.maniglia.addEventListener("pointerdown", (evento) => {
  if (schermoLargo()) return;
  pagina.maniglia.setPointerCapture(evento.pointerId);
  pagina.pannello.classList.remove("animato");
  trascinamento = { y: evento.clientY, altezza: pagina.pannello.offsetHeight, mosso: false };
});

pagina.maniglia.addEventListener("pointermove", (evento) => {
  if (!trascinamento) return;
  const spostamento = trascinamento.y - evento.clientY;
  if (Math.abs(spostamento) > 4) trascinamento.mosso = true;
  if (!trascinamento.mosso) return;
  const massimo = pagina.pannello.parentElement.clientHeight;
  const altezza = Math.min(massimo, Math.max(pagina.maniglia.offsetHeight, trascinamento.altezza + spostamento));
  pagina.pannello.style.height = `${altezza}px`;
});

function fineTrascinamento() {
  if (!trascinamento) return;
  const { mosso } = trascinamento;
  trascinamento = null;
  if (!mosso) {
    vaiAFermata((fermata + 1) % FERMATE.length);
    return;
  }
  const altezza = pagina.pannello.offsetHeight;
  let vicina = 0;
  FERMATE.forEach((_, i) => {
    if (Math.abs(altezzaFermata(i) - altezza) < Math.abs(altezzaFermata(vicina) - altezza)) vicina = i;
  });
  vaiAFermata(vicina);
}

pagina.maniglia.addEventListener("pointerup", fineTrascinamento);
pagina.maniglia.addEventListener("pointercancel", fineTrascinamento);
pagina.maniglia.addEventListener("click", (evento) => {
  // Da tastiera non c'e' pointerdown: Invio e spazio passano alla fermata dopo.
  if (evento.detail === 0 && !schermoLargo()) vaiAFermata((fermata + 1) % FERMATE.length);
});

let eraLargo = schermoLargo();

window.addEventListener("resize", () => {
  if (!schermoLargo()) pagina.pannello.style.height = `${altezzaFermata(fermata)}px`;
  mappa.invalidateSize();
  // Passando da telefono a colonna cambia lo spazio per la mappa: si rifa' l'inquadratura.
  if (schermoLargo() !== eraLargo && partenza()) disegnaRotte(true);
  eraLargo = schermoLargo();
});

// ---------------------------------------------------------------- avvio

function mostraErrore(testo) {
  pagina.titolo.textContent = "Dati non disponibili";
  mostraVuoto(testo);
}

async function avvia() {
  fetch("VERSIONE", { cache: "no-cache" })
    .then((r) => (r.ok ? r.text() : ""))
    .then((testo) => {
      pagina.versione.textContent = testo.trim() ? `v${testo.trim()}` : "";
      if (stato.rete) disegnaInformazioni();
    })
    .catch(() => {});

  disegnaImpostazioni();
  pagina.filtroStagionali.setAttribute("aria-pressed", String(impostazioni.stagionali));
  mostraScheda();

  try {
    const risposta = await fetch(FILE_DATI, { cache: "no-cache" });
    if (!risposta.ok) throw new Error(`Risposta ${risposta.status}`);
    stato.dati = controllaDati(await risposta.json());
  } catch (errore) {
    const locale = window.location.protocol === "file:";
    mostraErrore(locale
      ? "Questa pagina va aperta con Apri_Sito.bat, non con un doppio clic sul file."
      : `Non riesco a leggere i dati: ${errore.message}. Riprova tra poco.`);
    return;
  }

  stato.rete = creaRete(stato.dati);
  mostraInvito();
  disegnaFonti();
  disegnaInformazioni();
  disegnaPartenze();
  await aggiungiTreni();
}

// I treni arrivano dopo e a parte: se il file manca o e' rotto, resta il sito con i soli aerei.
async function aggiungiTreni() {
  let treni = null;
  try {
    const risposta = await fetch(FILE_TRENI, { cache: "no-cache" });
    if (risposta.ok) treni = controllaTreni(await risposta.json());
    if (treni) stato.rete = creaRete(stato.dati, treni);
  } catch {
    treni = null;
  }
  stato.treniMancanti = !treni;
  disegnaFonti();
  disegnaInformazioni();
  // Chi ha gia' iniziato un giro non deve perdere nulla: compare solo il selettore.
  if (partenza()) {
    aggiornaPartenza(stato.da);
    disegnaPannello();
  } else {
    disegnaMezzi();
  }
}

avvia();
