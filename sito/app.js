// La pagina: legge i dati, disegna mappa, giro e lista, risponde ai tocchi.
import {
  controllaDati, distanzaKm, filtraMete, IMPOSTAZIONI_INIZIALI, leggiChangelog, leggiImpostazioni, meteNascoste, nomePaese, paesiDelleMete, salvaImpostazioni, testoData,
  testoDurata, testoGiorni, testoKm, testoStato, testoTotale, testoTratte, testoVicino,
} from "./logica.js";
import {
  aeroportiCitta, cercaLuoghi, controllaTerra, creaRete, elencoMezzi, gruppiRitorno, luoghiDiPartenza, MANO, meteInsieme, modiDiretti, nomeFermata, nomeTappa, perCheNulla, portanoACasa, puntiDiPartenza, puntiTratta, riepilogoGiro, spostamentoAMano, statisticheGiro, stessaCitta, TERRA, terraDa,
  testoFrequenza, testoLuogo, togliTappa, trattaDaScegliere, veloceDaDire, VICINO_MASSIMO, VICINO_PASSO,
} from "./rete.js";

import { descriviTappa, descriviTratta, nomeFile, righeStatistiche, righeViaggio, testoCompagnie, testoViaggio } from "./condividi.js";
import { creaImmagini } from "./immagine.js";
import { controllaNomi, scegliNomi } from "./nomi.js";
import { aggiungiLuoghi, leggiViaggi, nomeProposto, pulisciNome, percorsoIntero, rimettiViaggio, salvaViaggio, stessoViaggio, togliViaggio, tratteSparite } from "./viaggi.js";

const L = window.L;
const FILE_DATI = "dati/dove_vado.json";
const FILE_TERRA = { treno: "dati/treni.json", autobus: "dati/autobus.json", traghetto: "dati/traghetti.json" };
const MEZZI = ["aereo", ...Object.keys(TERRA)];
const FILE_MAPPA = "sito/mondo.json";
const FILE_NOMI = "sito/nomi.json";
const CENTRO_EUROPA = [50, 14];
// Il mondo intero. Deve restare piu' grande di cio' che mostra un telefono allo zoom minimo:
// se e' piu' piccolo, Leaflet ricentra la mappa sul mezzo di questi limiti e sposta l'inquadratura.
const LIMITI_MAPPA = [[-85, -180], [85, 180]];
const SCHEDE = ["giro", "impostazioni", "aiuto", "informazioni"];
const CREDITI_MAPPA = [
  { nome: "Natural Earth", url: "https://www.naturalearthdata.com/", licenza: "Pubblico dominio", ruolo: "confini e nomi sulla mappa" },
  { nome: "Leaflet", url: "https://leafletjs.com/", licenza: "BSD-2", ruolo: "disegno della mappa" },
  { nome: "Material Symbols", url: "https://fonts.google.com/icons", licenza: "Apache 2.0", ruolo: "icone" },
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
  treno: colore("--treno"),
  autobus: colore("--autobus"),
  traghetto: colore("--traghetto"),
  attivaChiaro: colore("--attiva-chiaro"),
  trenoChiaro: colore("--treno-chiaro"),
  autobusChiaro: colore("--autobus-chiaro"),
  traghettoChiaro: colore("--traghetto-chiaro"),
  stagionale: colore("--stagionale"),
  ritorno: colore("--ritorno"),
  punto: colore("--secondario"),
  giro: colore("--testo"),
  sfondo: colore("--sfondo"),
  terra: colore("--terra"),
  confine: colore("--confine"),
  nomePaese: colore("--nome-paese"),
  nomeCitta: colore("--secondario"),
};

const PIEDI = "M13.5 5.5c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zM9.8 8.9L7 23h2.1l1.8-8 2.1 2v6h2v-7.5l-2.1-2 .6-3C14.8 12 16.8 13 19 13v-2c-1.9 0-3.5-1-4.3-2.4"
  + "l-1-1.6c-.4-.6-1-1-1.7-1-.3 0-.5.1-.8.1L6 8.3V13h2V9.6l1.8-.7";
const FORME = {
  mano: "M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34c-.39-.39-1.02-.39-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z",
  casa: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  piedi: PIEDI,
  aereo: "M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z",
  autobus: "M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6"
    + "c0-3.5-3.58-4-8-4s-8 .5-8 4v10zM7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM16.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 11H6V6h12v5z",
  traghetto: "M20 21c-1.39 0-2.78-.47-4-1.32-2.44 1.71-5.56 1.71-8 0C6.78 20.53 5.39 21 4 21H2v2h2c1.38 0 2.74-.35 4-.99 2.52 1.29 5.48 1.29 8 0 1.26.65 2.62.99 4 .99h2v-2h-2z"
    + "M3.95 19H4c1.6 0 3.02-.88 4-2 .98 1.12 2.4 2 4 2s3.02-.88 4-2c.98 1.12 2.4 2 4 2h.05l1.89-6.68c.08-.26.06-.54-.06-.78s-.34-.42-.6-.5L20 10.62V6c0-1.1-.9-2-2-2h-3V1H9v3H6c-1.1 0-2 .9-2 2v4.62l-1.29.42c-.26.08-.48.26-.6.5s-.15.52-.06.78L3.95 19zM6 6h12v3.97L12 8 6 9.97V6z",
  treno: "M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4z"
    + "M7.5 17a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM11 10H6V6h5v4zm2 0V6h5v4h-5zm3.5 7a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z",
};

const pagina = {
  versione: document.getElementById("versione"),
  ricerca: document.getElementById("ricerca"),
  campo: document.getElementById("partenza"),
  togli: document.getElementById("togli-partenza"),
  suggerimenti: document.getElementById("suggerimenti"),
  giroTotale: document.getElementById("giro-totale"),
  itinerario: document.getElementById("itinerario"),
  domanda: document.getElementById("domanda"),
  cercaMeta: document.getElementById("cerca-meta"),
  strumenti: document.getElementById("strumenti"),
  apriFiltri: document.getElementById("apri-filtri"),
  scorrimento: document.getElementById("scorrimento"),
  ricomincia: document.getElementById("ricomincia"),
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
  ultimaTappa: document.getElementById("ultima-tappa"),
  ultimaTappaCasa: document.getElementById("ultima-tappa-casa"),
  ultimaTappaQuante: document.getElementById("ultima-tappa-quante"),
  azioniRientro: document.getElementById("azioni-rientro"),
  azioniTesta: document.getElementById("azioni-testa"),
  annullaTesta: document.getElementById("annulla-testa"),
  mostraViaggio: document.getElementById("mostra-viaggio"),
  apriCerca: document.getElementById("apri-cerca"),
  annullaRientro: document.getElementById("annulla-rientro"),
  riepilogo: document.getElementById("riepilogo"),
  riepilogoTotale: document.getElementById("riepilogo-totale"),
  statistiche: document.getElementById("statistiche"),
  riepilogoFine: document.getElementById("riepilogo-fine"),
  cambiaRitorno: document.getElementById("cambia-ritorno"),
  pannello: document.getElementById("pannello"),
  maniglia: document.getElementById("maniglia"),
  titolo: document.getElementById("titolo"),
  condividiTesta: document.getElementById("condividi-testa"),
  condividiFondo: document.getElementById("condividi-fondo"),
  foglio: document.getElementById("foglio"),
  foglioPezzi: document.getElementById("foglio-pezzi"),
  foglioAnteprima: document.getElementById("foglio-anteprima"),
  foglioStato: document.getElementById("foglio-stato"),
  foglioInvia: document.getElementById("foglio-invia"),
  foglioScarica: document.getElementById("foglio-scarica"),
  foglioCopiaImmagine: document.getElementById("foglio-copia-immagine"),
  foglioCopiaTesto: document.getElementById("foglio-copia-testo"),
  foglioChiudi: document.getElementById("foglio-chiudi"),
  segna: document.getElementById("segna"),
  salva: document.getElementById("salva"),
  salvaTitolo: document.getElementById("salva-titolo"),
  salvaNome: document.getElementById("salva-nome"),
  salvaNuovo: document.getElementById("salva-nuovo"),
  salvaConferma: document.getElementById("salva-conferma"),
  salvaAnnulla: document.getElementById("salva-annulla"),
  salvaStato: document.getElementById("salva-stato"),
  viaggi: document.getElementById("viaggi"),
  viaggiLista: document.getElementById("viaggi-lista"),
  riepilogoSpariti: document.getElementById("riepilogo-spariti"),
  apriMano: document.getElementById("apri-mano"),
  mano: document.getElementById("mano"),
  manoArrivo: document.getElementById("mano-arrivo"),
  manoTrovati: document.getElementById("mano-trovati"),
  manoNome: document.getElementById("mano-nome"),
  manoOre: document.getElementById("mano-ore"),
  manoMinuti: document.getElementById("mano-minuti"),
  manoKm: document.getElementById("mano-km"),
  manoErrore: document.getElementById("mano-errore"),
  manoAnnulla: document.getElementById("mano-annulla"),
  buco: document.getElementById("buco"),
  bucoTesto: document.getElementById("buco-testo"),
  bucoScelte: document.getElementById("buco-scelte"),
  mezzi: document.getElementById("mezzi"),
  filtroMezzo: [...document.querySelectorAll("[data-mezzo]")],
  mezzoPartenza: [...document.querySelectorAll("[data-parti]")],
  punto: Object.fromEntries(MEZZI.map((mezzo) => [mezzo, document.getElementById(`punto-${mezzo}`)])),
  serve: [...document.querySelectorAll("[data-serve]")],
  filtri: document.getElementById("filtri"),
  filtroAttive: document.getElementById("filtro-attive"),
  filtroStagionali: document.getElementById("filtro-stagionali"),
  filtroPaese: document.getElementById("filtro-paese"),
  avviso: document.getElementById("avviso"),
  vuoto: document.getElementById("vuoto"),
  vuotoAzioni: document.getElementById("vuoto-azioni"),
  lista: document.getElementById("lista"),
  fonti: document.getElementById("fonti"),
  opzioni: [...document.querySelectorAll("[data-opzione]")],
  opzioniIniziali: document.getElementById("opzioni-iniziali"),
  opzioneVicinoTesto: document.getElementById("opzione-vicino-testo"),
  opzioneRaggioTesto: document.getElementById("opzione-raggio-testo"),
  opzioniStato: document.getElementById("opzioni-stato"),
  infoStato: document.getElementById("info-stato"),
  infoFontiAereo: document.getElementById("info-fonti-aereo"),
  infoFontiMappa: document.getElementById("info-fonti-mappa"),
  infoChangelog: document.getElementById("info-changelog"),
};

function filtriIniziali() {
  return { attive: true, stagionali: impostazioni.stagionali, paese: "", durata: impostazioni.durata, mezzo: "", testo: "", versoCasa: false };
}

const perMezzo = (valore) => Object.fromEntries(MEZZI.map((mezzo) => [mezzo, valore()]));

const stato = {
  dati: null,
  rete: null, // aeroporti e citta' con treni, autobus e traghetti insieme, vedi rete.js
  mancanti: [], // i mezzi di terra il cui file non si e' potuto leggere
  tappe: [], // il giro: { id, mezzo, da }. La prima e' la partenza, le mete si cercano dall'ultima
  mezzo: "", // con cosa si parte da casa: decide i punti sulla mappa, "" sono tutti. Poi i mezzi stanno insieme
  da: perMezzo(() => null), // da dove si riparte con ogni mezzo: l'ultima tappa, o un posto vicino
  punti: perMezzo(() => []), // tra cui scegliere
  altri: [], // gli altri aeroporti della citta': i loro voli stanno nella stessa lista
  aeroporti: null, // "tutti" o "uno" se scelto nei filtri, altrimenti decide l'opzione
  daScegliere: null, // la chiave della meta di cui si sta scegliendo l'aeroporto di partenza
  mano: null, // il modulo dello spostamento a mano, se aperto: { indice: la tratta da riempire o null, arrivo: id o null }
  filtriAperti: false,
  cercaAperta: false,
  precedente: null, // il viaggio tolto con Ricomincia, per chi l'ha toccato per sbaglio
  salvato: null, // il viaggio salvato da cui si e' partiti, anche se poi e' cambiato
  tolto: null, // { viaggio, posizione }: l'ultimo tolto dai salvati, per rimetterlo
  raggioVicino: impostazioni.vicino,
  fase: "tappe", // "tappe": si aggiungono tappe; "ritorno": si sceglie come tornare; "chiuso": giro finito
  raggio: impostazioni.raggio,
  ritornoAggiunto: false, // true se l'ultima tappa e' un ritorno scelto con "Scegli"
  mete: [],
  selezionata: null, // la chiave di una meta: "aereo CDG" e "treno CDG" sono due cose diverse
  filtri: filtriIniziali(),
  trovati: [],
  evidenziato: -1,
};

const partenza = () => stato.tappe[0]?.id || null;
const ultimaTappa = () => stato.tappe[stato.tappe.length - 1]?.id || null;
const luogo = (id) => stato.rete.luoghi[id];
const daSegnare = (a, b) => a.id !== b.id && (impostazioni.spostamentiCitta || !stessaCitta(a, b));

function testoMeta(meta) {
  return meta.mezzo !== "aereo" ? meta.citta : `${meta.id} · ${meta.citta}`;
}

// Un aeroporto col suo codice, una stazione o una fermata col nome.
function nomePunto(id, mezzo) {
  return mezzo === "aereo" ? testoLuogo(luogo(id)) : nomeFermata(stato.rete, id);
}

function codiceIcona(mezzo) {
  return `<svg class="icona icona-${mezzo}" viewBox="0 0 24 24" aria-hidden="true"><path d="${FORME[mezzo]}"/></svg>`;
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

// Dal basso: confini, nomi, poi archi e punti. I due strati sotto non ricevono tocchi, quindi non li bloccano.
for (const [nome, altezza] of [["confini", 350], ["nomi", 360]]) {
  mappa.createPane(nome).style.zIndex = altezza;
  mappa.getPane(nome).style.pointerEvents = "none";
}

let confiniMappa = null; // servono anche all'immagine da condividere

// Lo sfondo sono i confini dei paesi, salvati nel sito: nessun servizio esterno da cui dipendere.
fetch(FILE_MAPPA)
  .then((r) => (r.ok ? r.json() : null))
  .then((confini) => {
    if (!confini) return;
    confiniMappa = confini;
    L.geoJSON(confini, {
      renderer: L.canvas({ pane: "confini", padding: 0.3 }),
      interactive: false,
      style: { color: COLORI.confine, weight: 1, fillColor: COLORI.terra, fillOpacity: 1 },
    }).addTo(mappa);
  })
  .catch(() => {});

const CARATTERI = { paese: "600 11px Inter, system-ui, sans-serif", citta: "500 12px Inter, system-ui, sans-serif" };

// I nomi si riscrivono quando la mappa si ferma: durante lo zoom spariscono, durante il trascinamento si muovono con lei.
const LivelloNomi = L.Layer.extend({
  onAdd() {
    this._tela = L.DomUtil.create("canvas", "", this.getPane("nomi"));
    this.ridisegna();
  },
  getEvents() {
    return { moveend: this.ridisegna, resize: this.ridisegna, zoomstart: this.nascondi };
  },
  nascondi() {
    this._tela.style.visibility = "hidden";
  },
  carica(nomi) {
    this._nomi = nomi;
    this.ridisegna();
  },
  ridisegna() {
    if (!this._nomi || !this._map) return;
    const { x: larghezza, y: altezza } = this._map.getSize();
    const nitidezza = window.devicePixelRatio || 1;
    const tela = this._tela;
    tela.width = larghezza * nitidezza;
    tela.height = altezza * nitidezza;
    tela.style.width = `${larghezza}px`;
    tela.style.height = `${altezza}px`;
    tela.style.visibility = "";
    L.DomUtil.setPosition(tela, this._map.containerPointToLayerPoint([0, 0]));
    const penna = tela.getContext("2d");
    penna.scale(nitidezza, nitidezza);
    penna.textBaseline = "middle";
    penna.lineJoin = "round";
    penna.lineWidth = 3;
    penna.strokeStyle = COLORI.terra;
    const testo = (nome, tipo) => (tipo === "paese" ? nome.toUpperCase() : nome);
    const usa = (tipo) => {
      penna.font = CARATTERI[tipo];
      penna.letterSpacing = tipo === "paese" ? "1px" : "0px";
    };
    const scelti = scegliNomi(this._nomi, {
      zoom: this._map.getZoom(), larghezza, altezza,
      proietta: (lat, lon) => this._map.latLngToContainerPoint([lat, lon]),
      misura: (nome, tipo) => {
        usa(tipo);
        return penna.measureText(testo(nome, tipo)).width;
      },
      quanti: impostazioni.nomi,
      ...ingombri(),
    });
    for (const { tipo, nome, x, y, punto } of scelti) {
      usa(tipo);
      penna.fillStyle = tipo === "paese" ? COLORI.nomePaese : COLORI.nomeCitta;
      penna.strokeText(testo(nome, tipo), x, y);
      penna.fillText(testo(nome, tipo), x, y);
      if (punto) penna.fillRect(punto.x - 1, punto.y - 1, 2, 2);
    }
  },
});

// Cosa c'e' gia' sulla mappa: i punti delle mete, che i nomi evitano se possono, ed etichette e legenda, dove non vanno mai.
function ingombri() {
  const punti = [];
  const vietati = [];
  const origine = mappa.getContainer().getBoundingClientRect();
  const vieta = (elemento) => {
    const { left, top, right, bottom } = elemento.getBoundingClientRect();
    vietati.push([left - origine.left, top - origine.top, right - origine.left, bottom - origine.top]);
  };
  if (!pagina.legenda.hidden) vieta(pagina.legenda);
  livelloPunti.eachLayer((segno) => {
    if (segno instanceof L.CircleMarker) {
      const { x, y } = mappa.latLngToContainerPoint(segno.getLatLng());
      const raggio = segno.getRadius();
      punti.push([x - raggio, y - raggio, x + raggio, y + raggio]);
    } else if (segno.getElement?.()) {
      vieta(segno.getElement());
    }
  });
  return { punti, vietati };
}

const livelloArchi = L.layerGroup().addTo(mappa);
const livelloPunti = L.layerGroup().addTo(mappa);
const livelloNomi = new LivelloNomi().addTo(mappa);
// Il carattere serve prima di misurare i nomi; se non arriva si usa quello di sistema.
Promise.all([
  fetch(FILE_NOMI).then((r) => (r.ok ? r.json() : null)),
  document.fonts?.load(CARATTERI.citta).catch(() => {}),
]).then(([nomi]) => livelloNomi.carica(controllaNomi(nomi))).catch(() => {}); // senza nomi la mappa funziona lo stesso

// Sulla mappa gli aerei sono tondi, i treni quadrati, gli autobus a rombo e i traghetti a triangolo, come le loro icone: si distinguono anche senza i colori.
const Quadrato = L.CircleMarker.extend({
  _updatePath() {
    const { _renderer: tela, _point: centro } = this;
    const lato = this._radius * 0.8; // a parita' di raggio un quadrato sembra piu' grande di un cerchio
    if (!tela._drawing || this._empty()) return;
    tela._ctx.beginPath();
    tela._ctx.rect(centro.x - lato, centro.y - lato, lato * 2, lato * 2);
    tela._fillStroke(tela._ctx, this);
  },
});

const Rombo = L.CircleMarker.extend({
  _updatePath() {
    const { _renderer: tela, _point: centro } = this;
    const mezza = this._radius * 1.15;
    if (!tela._drawing || this._empty()) return;
    tela._ctx.beginPath();
    tela._ctx.moveTo(centro.x, centro.y - mezza);
    tela._ctx.lineTo(centro.x + mezza, centro.y);
    tela._ctx.lineTo(centro.x, centro.y + mezza);
    tela._ctx.lineTo(centro.x - mezza, centro.y);
    tela._ctx.closePath();
    tela._fillStroke(tela._ctx, this);
  },
});

const Triangolo = L.CircleMarker.extend({
  _updatePath() {
    const { _renderer: tela, _point: centro } = this;
    const lato = this._radius * 1.2;
    if (!tela._drawing || this._empty()) return;
    tela._ctx.beginPath();
    tela._ctx.moveTo(centro.x, centro.y - lato);
    tela._ctx.lineTo(centro.x + lato, centro.y + lato * 0.8);
    tela._ctx.lineTo(centro.x - lato, centro.y + lato * 0.8);
    tela._ctx.closePath();
    tela._fillStroke(tela._ctx, this);
  },
});

function segnaposto(posto, mezzo, opzioni) {
  const Forma = { treno: Quadrato, autobus: Rombo, traghetto: Triangolo }[mezzo] || L.CircleMarker;
  return new Forma([posto.lat, posto.lon], { renderer: disegno, ...opzioni });
}

const coloreChiaro = (mezzo) => COLORI[`${mezzo}Chiaro`] || COLORI.attivaChiaro;

function coloreMeta(meta) {
  if (meta.stato !== "attiva") return COLORI.stagionale;
  return COLORI[meta.mezzo] || COLORI.attiva;
}

function puntoCliccabile(posto, mezzo, opzioni, azione) {
  const punto = segnaposto(posto, mezzo, opzioni);
  punto.on("click", azione);
  return punto;
}

function etichettaFissa(aeroporto, testo) {
  return L.tooltip({ permanent: true, direction: "auto", offset: [6, 0], className: "etichetta" })
    .setLatLng([aeroporto.lat, aeroporto.lon])
    .setContent(testo);
}

// I porti si mostrano tutti: sono poche centinaia. Con treni e autobus solo le citta' grandi, di partenza sopra i 50.000 abitanti: 2.400 punti sarebbero illeggibili. Le altre si cercano.
function disegnaPartenze() {
  livelloArchi.clearLayers();
  livelloPunti.clearLayers();
  for (const { luogo: posto, mezzo } of luoghiDiPartenza(stato.rete, stato.mezzo, impostazioni.abitanti)) {
    const mezzi = posto.tipo === "aeroporto" ? "" : ` · ${elencoMezzi(stato.rete, posto.id)}`;
    puntoCliccabile(posto, mezzo, {
      radius: 3, stroke: false, fillOpacity: 0.85,
      fillColor: stato.mezzo ? coloreChiaro(mezzo) : COLORI[mezzo] || COLORI.attiva, // tutti insieme, i colori chiari si confondono
    }, () => iniziaGiro(posto.id, false)).bindTooltip(testoLuogo(posto) + (stato.mezzo ? "" : mezzi), { className: "etichetta" })
      .addTo(livelloPunti);
  }
  livelloNomi.ridisegna();
}

function disegnaCerchioCasa() {
  if (!stato.raggio) return;
  const { lat, lon } = luogo(partenza());
  L.circle([lat, lon], {
    renderer: disegno, interactive: false, radius: stato.raggio * 1000,
    color: COLORI.ritorno, weight: 1.5, fillColor: COLORI.ritorno, fillOpacity: 0.1,
  }).addTo(livelloArchi);
}

// Cercando l'ultima tappa: il ritorno si vede solo per la meta toccata. Tutti insieme non si leggerebbero.
function disegnaPoiCasa(meta) {
  const { poi, km } = ritornoDa(meta);
  const da = luogo(poi.da);
  const linea = (punti, peso, tratteggio) => L.polyline(punti, {
    renderer: disegno, interactive: false, color: COLORI.ritorno, weight: peso, opacity: 1, dashArray: tratteggio,
  }).addTo(livelloArchi);
  if (km) linea(puntiTratta(meta, da, "treno"), 1, null);
  const punti = puntiTratta(da, poi, poi.mezzo);
  linea(punti, 3, poi.stato === "attiva" ? null : "4 6");
  iconaTratta(punti, da, poi, poi.mezzo, "icona-mappa-ritorno");
}

function disegnaMete(visibili) {
  if (stato.filtri.versoCasa) disegnaCerchioCasa();
  for (const meta of visibili) {
    const scelta = meta.chiave === stato.selezionata;
    const stagionale = meta.stato !== "attiva";
    L.polyline(puntiTratta(luogo(meta.da), meta, meta.mezzo), {
      renderer: disegno,
      interactive: false,
      color: coloreMeta(meta),
      weight: scelta ? 3 : 1,
      opacity: scelta ? 1 : 0.28, // tutti i mezzi insieme sono centinaia: contano i punti
      dashArray: stagionale ? "4 6" : null,
    }).addTo(livelloArchi);
    puntoCliccabile(meta, meta.mezzo, {
      radius: scelta ? 6 : 4,
      stroke: false,
      fillColor: coloreMeta(meta),
      fillOpacity: 1,
    }, () => aggiungiTappa(meta))
      .bindTooltip(testoMeta(meta), { className: "etichetta" })
      .addTo(livelloPunti);
  }
}

function disegnaRitorni({ dentro, fuori }) {
  disegnaCerchioCasa();
  const unoScelto = Boolean(stato.selezionata);
  // Oltre il raggio non si torna: punti spenti, senza linea.
  for (const meta of fuori) {
    segnaposto(meta, meta.mezzo, { radius: 2.5, stroke: false, fillColor: coloreChiaro(meta.mezzo), fillOpacity: 0.35 })
      .bindTooltip(testoMeta(meta), { className: "etichetta" }).addTo(livelloPunti);
  }
  for (const meta of dentro) {
    const scelta = meta.chiave === stato.selezionata;
    L.polyline(puntiTratta(luogo(meta.da), meta, meta.mezzo), {
      renderer: disegno, interactive: false, color: COLORI.ritorno, weight: scelta ? 4 : 2.5, opacity: scelta || !unoScelto ? 1 : 0.25,
      dashArray: meta.stato === "attiva" ? null : "4 6",
    }).addTo(livelloArchi);
    puntoCliccabile(meta, meta.mezzo, {
      radius: scelta ? 7 : 5, stroke: false, fillColor: COLORI.ritorno, fillOpacity: 1,
    }, () => scegliRitorno(meta))
      .bindTooltip(testoMeta(meta), { className: "etichetta" })
      .addTo(livelloPunti);
  }
}

function iconaTratta(punti, da, a, mezzo, classe = "") {
  const centro = punti.length > 2 ? punti[Math.floor(punti.length / 2)] : [(da.lat + a.lat) / 2, (da.lon + a.lon) / 2];
  L.marker(centro, {
    interactive: false, keyboard: false,
    icon: L.divIcon({ className: `icona-mappa icona-mappa-${mezzo} ${classe}`.trim(), html: codiceIcona(mezzo), iconSize: [22, 22] }),
  }).addTo(livelloPunti);
}

// Il giro va disegnato per ultimo: bianco e spesso, sopra alle linee delle mete. In mezzo a ogni tratta c'e' l'icona del mezzo.
function disegnaGiro() {
  const linea = (punti, peso, opacita) => L.polyline(punti, {
    renderer: disegno, interactive: false, color: COLORI.giro, weight: peso, opacity: opacita,
  }).addTo(livelloArchi);
  stato.tappe.slice(1).forEach((tappa, i) => {
    if (!tappa.mezzo) return; // da scegliere: nessuna linea
    const [prima, da, a] = [stato.tappe[i].id, tappa.da, tappa.id].map(luogo);
    if (prima !== da) linea(puntiTratta(prima, da, "treno"), 1, 0.7); // lo spostamento per conto proprio
    const punti = puntiTratta(da, a, tappa.mezzo);
    linea(punti, 3, 1);
    iconaTratta(punti, da, a, tappa.mezzo);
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
  let mostrate = [];
  const intero = trattaDaScegliere(stato.tappe) < 0;
  if (stato.fase === "tappe" && intero) {
    mostrate = meteVisibili();
    disegnaMete(mostrate);
  } else if (stato.fase === "ritorno") {
    const ritorni = ritorniAttuali();
    mostrate = ritorni.dentro;
    disegnaRitorni(ritorni);
  }
  disegnaGiro();

  const scelta = mostrate.find((m) => m.chiave === stato.selezionata);
  if (scelta) {
    if (stato.fase === "tappe" && stato.filtri.versoCasa) disegnaPoiCasa(scelta);
    etichettaFissa(scelta, testoMeta(scelta)).addTo(livelloPunti);
  }

  if (adatta) inquadra(mostrate);
  livelloNomi.ridisegna(); // anche se la mappa non si muove, i punti sono cambiati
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

// Se il posto e' fuori vista o sotto al pannello lo mette al centro, cosi' si vede cosa c'e' intorno. Lo zoom non cambia.
function portaInVista(posto) {
  const { paddingTopLeft, paddingBottomRight } = marginiMappa();
  const libero = L.bounds(paddingTopLeft, mappa.getSize().subtract(paddingBottomRight));
  const punto = mappa.latLngToContainerPoint([posto.lat, posto.lon]);
  if (!libero.contains(punto)) mappa.panBy(punto.subtract(libero.getCenter()));
}

function spazioOccupatoDalPannello() {
  return schermoLargo() ? 0 : altezzaFermata(fermata); // l'altezza d'arrivo, non quella a meta' animazione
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

// Sotto alla domanda i due modi di uscirne: ricominciare o tornare a casa.
function disegnaTestata() {
  const { fase, tappe } = stato;
  const intero = trattaDaScegliere(tappe) < 0;
  pagina.azioniTesta.hidden = !tappe.length;
  pagina.ricomincia.textContent = tappe.length < 2 ? "Cambia partenza" : "↻ Ricomincia";
  pagina.chiudiGiro.hidden = Boolean(stato.mano) || fase !== "tappe" || tappe.length < 2 || !intero;
  pagina.condividiTesta.hidden = fase !== "chiuso" || !intero;
  pagina.segna.hidden = tappe.length < 2;
  pagina.segna.setAttribute("aria-pressed", String(stessoViaggio(stato.salvato, stato)));
  pagina.annullaTesta.hidden = fase !== "ritorno";
  pagina.cambiaRitorno.hidden = fase !== "chiuso";
  pagina.giroTotale.hidden = tappe.length < 2 || fase === "chiuso"; // a viaggio completo i totali sono nel riepilogo
  if (!pagina.giroTotale.hidden) pagina.giroTotale.textContent = testoGiroInBreve();
}

// "Itinerario" serve solo se sta sopra, fuori vista. La freccia dice se toccando si va su o si torna alle mete.
function disegnaMostraViaggio() {
  const inizio = stato.tappe.length > 1 ? inizioPannello() : 0;
  pagina.mostraViaggio.hidden = !inizio;
  pagina.mostraViaggio.setAttribute("aria-expanded", String(pagina.scorrimento.scrollTop < inizio - 40));
}

function testoGiroInBreve() {
  const riepilogo = riepilogoGiro(stato.rete, stato.tappe);
  return `${testoTratte(riepilogo.tratte.length)} · ${testoTotale(riepilogo)}`;
}

// "terra": almeno un mezzo oltre all'aereo.
function haMezzo(serve) {
  const mezzi = stato.rete?.mezzi || [];
  return serve === "terra" ? mezzi.length > 1 : mezzi.includes(serve);
}

function disegnaLegenda() {
  pagina.legenda.hidden = stato.fase === "chiuso" || !stato.tappe.length;
  pagina.legendaAttiva.hidden = stato.fase !== "tappe";
  pagina.legenda.querySelectorAll("[data-serve]").forEach((voce) => { voce.hidden = stato.fase !== "tappe" || !haMezzo(voce.dataset.serve); });
  pagina.legendaStagionale.hidden = stato.fase !== "tappe";
  pagina.legendaDentro.hidden = stato.fase !== "ritorno" && !stato.filtri.versoCasa;
  pagina.legendaFuori.hidden = stato.fase !== "ritorno";
  pagina.legendaGiro.hidden = stato.tappe.length < 2;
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

function testoSoloAndata(meta) {
  return meta.soloAndata ? "solo andata nei dati" : "";
}

function nomiCompagnie(meta, quante) {
  const nomi = meta.compagnie.map((c) => c.nome);
  return nomi.length > quante ? `${nomi.slice(0, quante).join(", ")} +${nomi.length - quante}` : nomi.join(", ") || "Compagnia non indicata";
}

// Aereo tondo e blu, treno quadrato e rosa, autobus rombo e giallo, traghetto triangolo e rosso: stessa grandezza e stesso posto, in lista e nell'itinerario.
function tessera(mezzo) {
  const forma = crea("span", `tessera tessera-${mezzo}`);
  forma.append(icona(mezzo));
  return forma;
}

function segnoMeta(meta) {
  const segno = crea("span", "segno");
  segno.setAttribute("role", "img");
  segno.setAttribute("aria-label", `in ${meta.mezzo}`);
  segno.append(tessera(meta.mezzo), crea("span", "codice", { treno: "Treno", autobus: "Bus", traghetto: "Nave" }[meta.mezzo] || meta.id));
  return segno;
}

// Due righe per scegliere; il resto compare toccando la meta. Le avvertenze invece si vedono sempre.
function rigaMeta(meta, casa = null, ritorno = null) {
  const scelta = meta.chiave === stato.selezionata && meta.chiave !== stato.daScegliere; // i dettagli sono gia' divisi per aeroporto
  const viaTerra = meta.mezzo !== "aereo";
  const riga = crea("button", `meta${scelta ? "" : " meta-stretta"}${meta.stato === "attiva" ? "" : " stagionale"}${casa ? " ritorno-riga" : ""}`);
  riga.type = "button";
  riga.dataset.chiave = meta.chiave;
  riga.setAttribute("aria-expanded", String(scelta));
  riga.addEventListener("click", () => selezionaMeta(meta.chiave));

  const centro = crea("span", "meta-centro");
  const nome = crea("span", "meta-nome", meta.citta);
  nome.append(crea("span", "meta-paese", ` · ${nomePaese(meta.paese)}`));
  centro.append(nome);
  if (casa) centro.append(crea("span", "meta-vicino", testoVicino(meta.distanza, casa)));
  const durata = testoDurata(meta.durata);
  const breve = [testoPartenze(meta), durata && viaTerra ? `circa ${durata}` : durata, nomiCompagnie(meta, 2)].filter(Boolean).join(" · ");
  centro.append(crea("span", "meta-dettagli", breve));
  const avvertenze = [testoStato(meta), testoSoloAndata(meta)].filter(Boolean).join(" · ");
  if (avvertenze) centro.append(crea("span", "meta-avvertenza", avvertenze));
  if (scelta) {
    const veloce = veloceDaDire(meta);
    const altro = [
      meta.partenze ? "" : `Da ${nomePunto(meta.da, meta.mezzo)}`,
      meta.km ? `${viaTerra ? "circa " : ""}${testoKm(meta.km)}` : "",
      veloce ? `il più veloce ${testoDurata(veloce)}` : "",
      meta.voliSett || meta.compagnie.length > 2 ? testoCompagnie(meta) : "",
    ].filter(Boolean).join(" · ");
    centro.append(crea("span", "meta-dettagli", altro));
    if (meta.giorni) centro.append(pallini(meta.giorni));
  }
  riga.append(segnoMeta(meta), centro);
  if (testoFrequenza(meta)) riga.append(crea("span", "meta-voli", testoFrequenza(meta)));
  if (ritorno) riga.append(...testoPoiCasa(meta, ritorno));
  if (ritorno && scelta) riga.append(dettaglioPoiCasa(meta, ritorno));

  const azione = crea("button", casa ? "scegli" : "aggiungi", casa ? "Scegli" : "+");
  azione.type = "button";
  azione.setAttribute("aria-label", casa ? `Torna a ${meta.citta} in ${meta.mezzo}` : `Vai a ${meta.citta} in ${meta.mezzo}`);
  azione.addEventListener("click", () => (casa ? scegliRitorno(meta) : aggiungiTappa(meta)));

  const voce = crea("li", "riga-meta");
  voce.append(riga, azione);
  if (stato.daScegliere === meta.chiave) voce.append(sceltaAeroporto(meta, casa));
  return voce;
}

// "da ORY o CDG": solo quando la lista mette insieme piu' aeroporti.
function testoPartenze(meta) {
  if (meta.mezzo !== "aereo" || !stato.altri.length) return "";
  const da = (meta.partenze || [meta]).map((m) => m.da);
  return `da ${da.join(", ").replace(/, (?=[^,]*$)/, " o ")}`;
}

function sceltaAeroporto(meta, casa) {
  const blocco = crea("div", "scegli-da");
  blocco.append(crea("p", null, `Da quale aeroporto parti per ${meta.citta}?`));
  for (const partenza of meta.partenze) {
    const km = partenza.da === ultimaTappa() ? 0 : distanzaKm(luogo(ultimaTappa()), luogo(partenza.da));
    const bottone = crea("button", "scegli-da-voce");
    bottone.type = "button";
    const dettagli = [km ? `a ${km} km` : luogo(ultimaTappa()).tipo === "aeroporto" ? "dove arrivi" : "", testoDurata(partenza.durata), nomiCompagnie(partenza, 2), testoStato(partenza)];
    bottone.append(crea("span", "codice", partenza.da), crea("span", null, luogo(partenza.da).nome), crea("span", "meta-voli", testoFrequenza(partenza)),
      crea("span", "meta-dettagli", dettagli.filter(Boolean).join(" · ")));
    bottone.addEventListener("click", () => (casa ? scegliRitorno(partenza) : aggiungiTappa(partenza)));
    blocco.append(bottone);
  }
  return blocco;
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

const siRiparte = () => Object.values(stato.da).some(Boolean);

// Cio' che i limiti nelle Opzioni tolgono va detto: altrimenti sembra un buco nei dati.
function frasiNascoste() {
  const { filtri } = stato;
  const mie = stato.mete.filter((m) => !filtri.mezzo || m.mezzo === filtri.mezzo);
  if (stato.fase === "ritorno") {
    const { piccole } = ritorniAttuali();
    return piccole ? [`${piccole === 1 ? "Nascosto un ritorno" : `Nascosti ${piccole} ritorni`} in autobus verso città ${sottoSoglia()}: il limite è in Opzioni.`] : [];
  }
  const { lunghe, piccole } = meteNascoste(filtri.versoCasa ? mie.filter(ritornoDa) : mie, filtri);
  return [
    piccole && `${piccole === 1 ? "Nascosta una meta" : `Nascoste ${piccole} mete`} in autobus ${sottoSoglia()}: le trovi con la ricerca, e il limite è in Opzioni.`,
    lunghe && `${lunghe === 1 ? "Un collegamento nascosto" : `${lunghe} collegamenti nascosti`} via terra perché oltre le ${filtri.durata} ore: il limite è in Opzioni.`,
  ].filter(Boolean);
}

const sottoSoglia = () => `sotto i ${impostazioni.abitantiAutobus.toLocaleString("it-IT")} abitanti`;

// Da dove partono i mezzi se non proprio da qui, e perche' eventualmente non ce ne sono.
function disegnaAvviso() {
  const frasi = [];
  const vale = (mezzo) => !stato.filtri.mezzo || stato.filtri.mezzo === mezzo; // con "Aerei" i treni non interessano
  if (siRiparte()) {
    for (const mezzo of stato.rete.mezzi.filter(vale)) {
      const da = stato.da[mezzo];
      const nome = { aereo: "Gli aerei", treno: "I treni", autobus: "Gli autobus", traghetto: "I traghetti" }[mezzo];
      if (!da && mezzo === "traghetto" && !stato.filtri.mezzo) continue; // nell'entroterra non serve dirlo a ogni tappa
      if (!da) {
        frasi.push(perCheNulla(stato.rete, ultimaTappa(), mezzo, stato.raggioVicino));
      } else if (daSegnare(luogo(ultimaTappa()), luogo(da))) {
        const { distanza } = stato.punti[mezzo].find((p) => p.luogo.id === da);
        frasi.push(`${nome} partono da ${nomePunto(da, mezzo)}, a ${distanza} km da qui.`);
      }
    }
    if (vale("aereo") && stato.da.aereo && [stato.da.aereo, ...stato.altri].some((a) => !stato.dati.aeroporti[a].settimana_completa) && stato.mete.some((m) => m.voliSett)) {
      frasi.push("Qui manca qualche giorno nei dati dei voli: possono essere più di così.");
    }
    if (vale("treno") && stato.da.treno && stato.rete.terra.treno.file.copertura[luogo(stato.da.treno).paese] !== "buona") {
      frasi.push("I dati dei treni di questo paese sono parziali.");
    }
    frasi.push(...frasiNascoste());
  }
  pagina.avviso.hidden = !frasi.length;
  pagina.avviso.textContent = frasi.join(" ");
}

const perContoMio = { nome: "Ci vado per conto mio", azione: () => apriMano() };

function mostraNessunaPartenza() {
  const azioni = stato.raggioVicino < VICINO_MASSIMO
    ? [{ nome: `Cerca entro ${stato.raggioVicino + VICINO_PASSO} km`, azione: cercaPiuLontano }] : [];
  azioni.push(perContoMio);
  mostraVuoto(stato.rete.mezzi.filter((m) => m !== "traghetto").map((m) => perCheNulla(stato.rete, ultimaTappa(), m, stato.raggioVicino)).join(" "), azioni);
}

function riempiPunti(campo, mezzo) {
  const scelte = stato.punti[mezzo].map(({ luogo: punto, distanza }) => (
    [punto.id, `${nomePunto(punto.id, mezzo)}${distanza ? ` · ${distanza} km` : ""}`]
  ));
  const insieme = mezzo === "aereo" ? tuttiGliAeroporti() : [];
  if (insieme.length > 1) scelte.unshift(["*", `Tutti gli aeroporti della città · ${insieme.length}`]);
  if (!scelte.length) scelte.push(["", "Nessuna qui vicino"]);
  if (stato.raggioVicino < VICINO_MASSIMO) scelte.push(["+", `Cerca entro ${stato.raggioVicino + VICINO_PASSO} km...`]);
  campo.replaceChildren(...scelte.map(([valore, nome]) => {
    const opzione = crea("option", null, nome);
    opzione.value = valore;
    return opzione;
  }));
  campo.value = mezzo === "aereo" && stato.altri.length ? "*" : stato.da[mezzo] || "";
}

// I filtri stanno chiusi: il pulsante dice quanti sono accesi, cosi' una lista corta non sembra un buco nei dati.
function disegnaFiltri() {
  const { filtri } = stato;
  const accesi = [filtri.paese, !filtri.attive, !filtri.stagionali].filter(Boolean).length;
  pagina.apriFiltri.textContent = accesi ? `Filtri · ${accesi}` : "Filtri";
  pagina.apriFiltri.setAttribute("aria-expanded", String(stato.filtriAperti));
  pagina.filtri.hidden = !stato.filtriAperti;
  for (const mezzo of stato.rete.mezzi) riempiPunti(pagina.punto[mezzo], mezzo);
}

// Tutti, o un mezzo solo: sempre in vista sopra la lista, con quante mete ci sono per ognuno.
function disegnaMezzi(quante) {
  pagina.serve.filter((e) => !pagina.legenda.contains(e)).forEach((e) => { e.hidden = !haMezzo(e.dataset.serve); });
  pagina.filtroMezzo.forEach((bottone) => {
    const { mezzo } = bottone.dataset;
    if (bottone.hidden) return;
    bottone.setAttribute("aria-pressed", String(mezzo === stato.filtri.mezzo));
    bottone.querySelector(".quante").textContent = quante(mezzo);
  });
}

// La ricerca sta dietro alla lente; dove c'e' posto, cioe' alla prima tappa, e' gia' aperta.
function disegnaCerca() {
  const spazio = pagina.ultimaTappa.hidden;
  pagina.apriCerca.hidden = spazio;
  pagina.apriCerca.setAttribute("aria-expanded", String(stato.cercaAperta));
  pagina.cercaMeta.hidden = !spazio && !stato.cercaAperta;
  pagina.strumenti.classList.toggle("strumenti-larghi", spazio);
}

// "Ultima tappa": ha senso con un viaggio gia' iniziato, e non se si e' gia' a casa.
function disegnaUltimaTappa() {
  const { versoCasa } = stato.filtri;
  pagina.ultimaTappa.hidden = stato.tappe.length < 2 || ultimaTappa() === partenza();
  pagina.ultimaTappa.setAttribute("aria-pressed", String(versoCasa));
  pagina.ritorno.hidden = !versoCasa;
  disegnaRaggio();
  disegnaCerca();
  if (pagina.ultimaTappa.hidden) return;
  pagina.ultimaTappaCasa.textContent = `poi diretto a ${nomeTappa(luogo(partenza()))}`;
  pagina.ultimaTappaQuante.textContent = meteVisibili({ ...stato.filtri, versoCasa: true }).length;
}

function disegnaLista() {
  const { versoCasa } = stato.filtri;
  const visibili = meteVisibili();
  disegnaUltimaTappa();
  const attive = stato.mete.filter((m) => m.mezzo === "aereo" && m.stato === "attiva").length;
  const stagionali = stato.mete.filter((m) => m.stato !== "attiva").length;
  pagina.cercaMeta.placeholder = `Cerca tra ${visibili.length} mete`;
  pagina.filtroAttive.textContent = `Voli attivi ${attive}`;
  pagina.filtroStagionali.textContent = `Stagionali ${stagionali}`;
  disegnaMezzi((mezzo) => meteVisibili({ ...stato.filtri, mezzo }).length);
  pagina.lista.replaceChildren(...visibili.map((m) => rigaMeta(m, null, versoCasa ? ritornoDa(m) : null)));
  if (!siRiparte()) mostraNessunaPartenza();
  else if (visibili.length) mostraVuoto("");
  else if (versoCasa && !stato.filtri.testo && !stato.filtri.paese) mostraVuoto("Nessuna di queste mete ha poi un diretto verso casa: prova ad allargare il raggio.");
  else mostraVuoto(stato.mete.length ? "Nessuna meta con questa ricerca o questi filtri." : "Da qui nessuna meta diretta.", [perContoMio]);
}

let ritorniCalcolati = { chiave: null };

const chiaveRitorni = () => JSON.stringify([
  stato.tappe, stato.da, stato.altri, stato.raggio, impostazioni.vicino, impostazioni.minimoGiorni, impostazioni.abitantiAutobus, stato.rete.mezzi,
]);

// I gruppi. Si ricalcolano solo se cambia qualcosa: lista e mappa li chiedono piu' volte di seguito.
function ritorniAttuali(mezzo = stato.filtri.mezzo) {
  const chiave = chiaveRitorni();
  if (ritorniCalcolati.chiave !== chiave) ritorniCalcolati = { chiave };
  ritorniCalcolati[mezzo || "tutti"] ||= calcolaRitorni(mezzo);
  return ritorniCalcolati[mezzo || "tutti"];
}

function calcolaRitorni(mezzo) {
  const gruppi = gruppiRitorno(stato.rete, partenza(), stato.mete.filter((m) => !mezzo || m.mezzo === mezzo), stato.raggio);
  return { ...gruppi, dentro: [...Object.values(gruppi.diretti).flat(), ...gruppi.vicino] };
}

let casaCalcolata = { chiave: null };

// Per ogni meta come da li' si torna a casa; niente se non si puo'.
function ritornoDa(meta) {
  const chiave = chiaveRitorni();
  if (casaCalcolata.chiave !== chiave) {
    casaCalcolata = {
      chiave,
      ritorni: portanoACasa(stato.rete, {
        ultima: ultimaTappa(), da: stato.da, partenza: partenza(), mete: stato.mete, raggio: stato.raggio, vicino: impostazioni.vicino, altri: stato.altri,
      }),
    };
  }
  return casaCalcolata.ritorni.get(meta.id);
}

// Le mete con i filtri accesi. Con "Ultima tappa" solo quelle da cui si torna, e senza stagionali nemmeno il ritorno puo' esserlo.
function meteVisibili(filtri = stato.filtri) {
  const visibili = filtraMete(stato.mete, filtri);
  if (!filtri.versoCasa) return visibili;
  return visibili.filter((meta) => {
    const ritorno = ritornoDa(meta);
    return ritorno && (filtri.stagionali || ritorno.poi.stato === "attiva");
  });
}

// Perche' un gruppo e' vuoto. Dove i dati mancano lo dice, invece di far credere che i treni non ci siano.
function perCheSenzaRitorno(mezzo, casa) {
  if (!stato.da[mezzo]) return perCheNulla(stato.rete, ultimaTappa(), mezzo, stato.raggioVicino);
  if (mezzo === "aereo") return `Nei nostri dati nessun volo diretto per ${casa}.`;
  const copertura = stato.rete.terra[mezzo].file.copertura[luogo(partenza()).paese];
  if (mezzo !== "traghetto" && (!copertura || copertura === "assente")) return `Dati ${TERRA[mezzo].dei} non disponibili per il paese di partenza.`;
  return `Nei nostri dati nessun ${mezzo} diretto per ${casa}.`;
}

// Il titolo di un gruppo. Vuoto resta in vista, spento, con il motivo.
function titoloGruppo(nome, quanti, spiega) {
  const voce = crea("li", quanti ? "gruppo" : "gruppo gruppo-vuoto");
  const titolo = crea("h3", null, nome);
  if (quanti) titolo.append(crea("span", "quante", ` ${quanti}`));
  voce.append(titolo);
  if (spiega) voce.append(crea("p", null, spiega));
  return voce;
}

// Cercando l'ultima tappa, sotto a ogni meta: come da li' si torna a casa. Ogni pezzo va a capo intero.
function testoPoiCasa(meta, ritorno) {
  const { poi, km, aCasa, distanza } = ritorno;
  const durata = testoDurata(poi.durata);
  const pezzo = (...parti) => {
    const testo = crea("span", "pezzo");
    testo.append(...parti);
    return testo;
  };
  const riga = crea("span", "meta-casa");
  riga.append(
    pezzo(icona("casa"), crea("strong", null, `poi ${aCasa ? nomeTappa(luogo(partenza())) : poi.citta}`), aCasa ? "" : ` (a ${testoKm(distanza)})`),
    pezzo(icona(poi.mezzo), crea("span", "nascosto", `in ${poi.mezzo} `), durata ? `${poi.mezzo === "aereo" ? "" : "circa "}${durata}` : "durata non nota"),
  );
  if (testoFrequenza(poi)) riga.append(pezzo(testoFrequenza(poi)));
  if (km && daSegnare(luogo(meta.id), luogo(poi.da))) riga.append(pezzo(icona("piedi"), `${km} km`)); // si riparte da un altro posto
  const stagione = testoStato(poi);
  return stagione ? [riga, crea("span", "meta-avvertenza ritorno-avvertenza", `Il ritorno è ${stagione}`)] : [riga];
}

// Le due tratte come una linea: da dove sono, la meta, casa. Con lo spostamento, se si riparte da un altro posto.
function dettaglioPoiCasa(meta, ritorno) {
  const { poi, km } = ritorno;
  const linea = crea("span", "striscia");
  for (const tratta of [meta, poi]) {
    const pezzo = crea("span", `striscia-tratta striscia-${tratta.mezzo}${tratta.stato === "attiva" ? "" : " striscia-stagionale"}`);
    const targhetta = crea("span", "striscia-targhetta");
    targhetta.append(icona(tratta.mezzo), testoDurata(tratta.durata) || "?");
    pezzo.append(targhetta);
    linea.append(crea("span", "striscia-punto"), pezzo);
  }
  linea.append(crea("span", "striscia-punto striscia-casa"));
  const nomi = crea("span", "striscia-nomi");
  nomi.append(
    crea("span", null, nomeTappa(luogo(ultimaTappa()))),
    crea("span", "striscia-meta", nomeTappa(luogo(meta.id))),
    crea("span", "striscia-arrivo", ritorno.aCasa ? nomeTappa(luogo(partenza())) : poi.citta),
  );
  const capi = [poi.da, poi.id].map((id) => (poi.mezzo === "aereo" ? id : nomeFermata(stato.rete, id))).join(" > ");
  const blocco = crea("span", "poi-casa");
  blocco.append(linea, nomi);
  if (km) {
    const cammino = crea("span", "meta-dettagli meta-cammino", `${km} km `);
    cammino.append(icona("piedi"), ` fino a ${nomePunto(poi.da, poi.mezzo)}`);
    blocco.append(cammino);
  }
  blocco.append(crea("span", "meta-dettagli", ["Ritorno", capi, nomiCompagnie(poi, 3)].filter(Boolean).join(" · ")));
  if (poi.giorni) blocco.append(pallini(poi.giorni));
  return blocco;
}

// In fondo a "Torna a casa": chi vuole passare ancora da un posto torna alla lista delle mete, con il filtro acceso.
function voceAMano(casa) {
  const voce = titoloGruppo("Torni per conto tuo?", 0, `Noleggio, passaggio, bici: scrivi tu come arrivi a ${casa}.`);
  voce.className = "gruppo";
  const bottone = crea("button", "azione azione-neutra", "Aggiungi uno spostamento tuo");
  bottone.type = "button";
  bottone.addEventListener("click", () => apriMano());
  voce.append(bottone);
  return voce;
}

function voceUltimaTappa(casa) {
  const quante = meteVisibili({ ...stato.filtri, testo: "", paese: "", versoCasa: true }).length;
  const voce = titoloGruppo("Prima ancora una tappa?", 0, quante
    ? `Da qui raggiungi ${quante === 1 ? "una meta che ha" : `${quante} mete che hanno`} poi un diretto per ${casa} o vicino.`
    : `Da qui nessuna meta ha poi un diretto per ${casa} o entro ${stato.raggio} km.`);
  if (!quante) return voce;
  voce.className = "gruppo";
  const bottone = crea("button", "azione azione-neutra", "Scegli un'ultima tappa");
  bottone.type = "button";
  bottone.addEventListener("click", cercaUltimaTappa);
  voce.append(bottone);
  return voce;
}

function disegnaRaggio() {
  const casa = nomeTappa(luogo(partenza()));
  const quanto = stato.raggio ? `o entro ${stato.raggio} km` : "e basta";
  pagina.raggioTesto.textContent = stato.fase === "ritorno" ? `Fino a ${casa}, ${quanto}` : `Poi un diretto per ${casa}, ${quanto}`;
  pagina.raggio.value = stato.raggio;
}

function disegnaListaRitorni() {
  const { diretti, vicino } = ritorniAttuali();
  const casa = nomeTappa(luogo(partenza()));
  const { mezzo } = stato.filtri;
  pagina.titolo.textContent = `Come torni a ${casa}?`;
  disegnaRaggio();
  disegnaMezzi((m) => ritorniAttuali(m).dentro.length);
  if (!siRiparte()) {
    mostraNessunaPartenza();
    return;
  }
  const gruppi = [
    // Senza porti vicini il gruppo dei traghetti non serve nemmeno vuoto.
    ...stato.rete.mezzi.filter((m) => (mezzo ? m === mezzo : m !== "traghetto" || stato.da[m]))
      .map((m) => [{ aereo: "Volo diretto", treno: "Treno diretto", autobus: "Autobus diretto", traghetto: "Traghetto diretto" }[m], diretti[m], perCheSenzaRitorno(m, casa)]),
    ["Vicino a casa", vicino, `Nessun collegamento diretto entro ${stato.raggio} km: prova ad allargare il raggio.`],
  ];
  // Prima come si torna davvero, in fondo i gruppi vuoti con il motivo.
  pagina.lista.replaceChildren(
    ...gruppi.filter(([, mete]) => mete.length).flatMap(([nome, mete]) => [titoloGruppo(nome, mete.length), ...mete.map((meta) => rigaMeta(meta, casa))]),
    voceUltimaTappa(casa),
    voceAMano(casa),
    ...gruppi.filter(([, mete]) => !mete.length).map(([nome, , motivo]) => titoloGruppo(nome, 0, motivo)),
  );
  mostraVuoto("");
}

// L'itinerario: una citta' sotto l'altra, e in mezzo come ci si arriva.
// "Milano" e poi "Malpensa MXP": il nome della citta' non si ripete.
function voceTappa({ id }, i) {
  const { citta, dove, codice } = descriviTappa(luogo(id));
  const voce = crea("li", "tappa");
  const nome = crea("div", "tappa-testo");
  nome.append(crea("span", "tappa-nome", citta));
  if (codice) nome.append(crea("span", "tappa-dove", dove), crea("span", "tappa-codice codice", codice));
  const togli = crea("button", "tappa-togli", "×");
  togli.type = "button";
  togli.setAttribute("aria-label", `Togli ${citta} dal viaggio`);
  togli.addEventListener("click", () => rimuoviTappa(i));
  voce.append(nome, togli);
  return voce;
}

// Tra dove arrivo e dove riparto: i chilometri e un omino, perche' come si fanno il sito non lo sa.
function voceSpostamento({ a, km }, mezzo) {
  const voce = crea("li", "spostamento");
  const omino = crea("span", "omino");
  omino.setAttribute("role", "img");
  omino.setAttribute("aria-label", "per conto tuo");
  omino.title = "Per conto tuo";
  omino.append(icona("piedi"));
  voce.append(crea("span", null, `${km} km`), omino, crea("span", "spostamento-dove", `fino a ${nomePunto(a.id, mezzo)}`));
  return voce;
}

function voceTratta(tratta) {
  const { mezzo, tempi, avvertenza, dettagli, giorni, sparita } = descriviTratta(stato.rete, tratta);
  const voce = crea("li", mezzo ? "tratta" : "tratta tratta-buco");
  if (!mezzo || sparita) {
    voce.append(...(mezzo ? [tessera(mezzo)] : []), crea("span", "tratta-dettagli", tempi));
    return voce;
  }
  // Una riga sola; il resto si apre toccandola. A viaggio finito e' tutto aperto, perche' e' il momento di leggerlo.
  const blocco = crea("details");
  blocco.open = stato.fase === "chiuso";
  const sommario = crea("summary");
  sommario.append(tessera(mezzo), crea("span", "nascosto", mezzo === MANO ? "per conto tuo" : `in ${mezzo}`), crea("span", "tratta-tempi", tempi));
  if (avvertenza) sommario.append(crea("span", "meta-avvertenza", avvertenza));
  const testo = crea("div", "tratta-resto");
  testo.append(crea("span", "tratta-dettagli", dettagli));
  if (giorni) testo.append(pallini(giorni));
  blocco.append(sommario, testo);
  voce.append(blocco);
  return voce;
}

function disegnaItinerario() {
  const riepilogo = riepilogoGiro(stato.rete, stato.tappe);
  const voci = stato.tappe.flatMap((tappa, i) => {
    if (!i) return [voceTappa(tappa, i)];
    const tratta = riepilogo.tratte[i - 1];
    const { spostamento } = tratta;
    const cammino = spostamento && daSegnare(spostamento.da, spostamento.a) ? [voceSpostamento(tratta.spostamento, tratta.mezzo)] : [];
    return [...cammino, voceTratta(tratta), voceTappa(tappa, i)];
  });
  pagina.itinerario.replaceChildren(...voci);
  const chiuso = stato.fase === "chiuso";
  pagina.riepilogo.hidden = !chiuso;
  if (!chiuso) return;
  const [casa, fine] = [partenza(), ultimaTappa()].map((id) => nomeTappa(luogo(id)));
  pagina.riepilogoTotale.replaceChildren(
    crea("span", null, testoTratte(riepilogo.tratte.length)),
    crea("span", null, testoTotale(riepilogo)),
  );
  disegnaStatistiche();
  const sparite = tratteSparite(stato.rete, stato.tappe);
  pagina.riepilogoSpariti.hidden = !sparite;
  pagina.riepilogoSpariti.textContent = `${testoSparite(sparite)} Controlla prima di partire.`;
  pagina.riepilogoFine.textContent = riepilogo.distanzaFinale === 0
    ? `Torni a ${casa}.`
    : `Torni a ${fine}, a ${testoKm(riepilogo.distanzaFinale)} da ${casa === fine ? "dove sei partito" : casa}.`;
}

function disegnaStatistiche() {
  const righe = righeStatistiche(statisticheGiro(stato.rete, stato.tappe, impostazioni.spostamentiCitta), stato.tappe.length);
  pagina.statistiche.replaceChildren(...righe.map(({ mezzo, nome, testo }) => {
    const riga = crea("div", "statistica");
    const titolo = crea("dt", null, mezzo === MANO ? "Per conto tuo" : nome);
    if (mezzo) titolo.prepend(mezzo === "piedi" ? icona("piedi") : tessera(mezzo));
    riga.append(titolo, crea("dd", null, testo));
    return riga;
  }));
}

// Una domanda alla volta, sotto all'itinerario: dove vai, come torni, o quale tratta manca.
function disegnaPannello() {
  const { fase } = stato;
  const intero = trattaDaScegliere(stato.tappe) < 0;
  const chiede = fase !== "chiuso" && intero;
  pagina.titolo.textContent = fase === "chiuso" ? "Il tuo viaggio, completo" : "Il tuo viaggio";
  pagina.mezzi.hidden = true;
  pagina.itinerario.hidden = false;
  pagina.ricerca.hidden = true;
  pagina.azioniRientro.hidden = fase !== "chiuso";
  pagina.domanda.hidden = !chiede;
  pagina.ritorno.hidden = fase !== "ritorno" || !intero;
  pagina.strumenti.hidden = fase !== "tappe";
  pagina.ultimaTappa.hidden = true;
  pagina.filtri.hidden = true;
  pagina.avviso.hidden = true;
  pagina.lista.replaceChildren();
  mostraVuoto("");
  disegnaItinerario();
  disegnaLegenda();
  disegnaBuco();
  pagina.mano.hidden = !stato.mano;
  if (stato.mano) {
    pagina.titolo.textContent = `Come prosegui da ${nomeTappa(luogo(partenzaAMano()))}?`;
    for (const parte of [pagina.buco, pagina.domanda, pagina.ritorno]) parte.hidden = true;
    return;
  }
  if (!chiede) return;
  disegnaAvviso();
  if (fase === "ritorno") {
    disegnaListaRitorni();
  } else {
    pagina.titolo.textContent = `Dove vai da ${nomeTappa(luogo(ultimaTappa()))}?`;
    disegnaFiltri();
    disegnaLista();
  }
}

// Dopo aver tolto una tappa: i modi diretti per riempire il buco, scelti da chi viaggia e mai dal sito.
function disegnaBuco() {
  const indice = trattaDaScegliere(stato.tappe);
  pagina.buco.hidden = indice < 0;
  if (indice < 0) return;
  const [da, a] = [luogo(stato.tappe[indice - 1].id), luogo(stato.tappe[indice].id)];
  const modi = modiDiretti(stato.rete, da.id, a.id, impostazioni.vicino)
    .sort((x, y) => (y.vicino - x.vicino) || (x.meta.durata || Infinity) - (y.meta.durata || Infinity)).slice(0, 4);
  pagina.bucoTesto.textContent = modi.length
    ? `Come vai da ${nomeTappa(da)} a ${nomeTappa(a)}?`
    : `Da ${nomeTappa(da)} a ${nomeTappa(a)} nei nostri dati non c'è nulla di diretto.`;
  const scelte = modi.map((modo) => {
    const bottone = crea("button", "azione azione-neutra buco-scelta");
    bottone.type = "button";
    const durata = testoDurata(modo.meta.durata);
    const nome = (posto) => (modo.mezzo === "aereo" ? posto.id : nomeFermata(stato.rete, posto.id));
    const arrivo = modo.a.id === a.id ? "" : ` a ${nome(modo.a)}`;
    bottone.append(icona(modo.mezzo), `Da ${nome(modo.da)}${modo.distanza ? ` (${modo.distanza} km)` : ""}${arrivo}${durata ? ` · ${durata}` : ""}`);
    bottone.addEventListener("click", () => {
      stato.tappe = stato.tappe.map((t, i) => (i === indice ? { id: modo.a.id, mezzo: modo.mezzo, da: modo.da.id } : t));
      aggiornaGiro();
    });
    return bottone;
  });
  const taglia = crea("button", "azione azione-neutra", stato.tappe.length - indice > 1 ? `Togli ${nomeTappa(a)} e il resto` : `Togli ${nomeTappa(a)}`);
  taglia.type = "button";
  taglia.addEventListener("click", () => {
    stato.tappe = stato.tappe.slice(0, indice);
    if (stato.fase !== "tappe") stato.fase = faseDiChiusura();
    aggiornaGiro();
  });
  const mano = crea("button", "azione azione-neutra buco-scelta");
  mano.type = "button";
  mano.append(icona(MANO), "Per conto mio");
  mano.addEventListener("click", () => apriMano(indice));
  pagina.bucoScelte.replaceChildren(...scelte, mano, taglia);
}

// ---------------------------------------------------------------- spostamento a mano

const partenzaAMano = () => (stato.mano.indice === null ? ultimaTappa() : stato.tappe[stato.mano.indice - 1].id);

// Lo spostamento lo scrive chi viaggia: arrivo e nome, il resto se lo sa. `indice` c'e' se riempie una tratta rimasta vuota.
function apriMano(indice = null) {
  const arrivo = indice !== null ? stato.tappe[indice].id : stato.fase === "ritorno" ? partenza() : null;
  stato.mano = { indice, arrivo };
  stato.selezionata = null;
  for (const campo of [pagina.manoNome, pagina.manoOre, pagina.manoMinuti, pagina.manoKm]) campo.value = "";
  pagina.manoArrivo.value = arrivo ? testoLuogo(luogo(arrivo)) : "";
  pagina.manoArrivo.disabled = indice !== null;
  pagina.manoErrore.hidden = true;
  pagina.manoTrovati.hidden = true;
  disegnaTestata();
  disegnaPannello();
  pagina.scorrimento.scrollTop = inizioPannello();
  disegnaMostraViaggio();
  disegnaRotte(false);
}

function chiudiMano() {
  stato.mano = null;
  if (!schermoLargo()) vaiAFermata(1);
  disegnaTestata();
  disegnaPannello();
  pagina.scorrimento.scrollTop = inizioPannello();
  disegnaMostraViaggio();
  disegnaRotte(false);
}

function scegliArrivoAMano(id) {
  if (stato.mano.indice !== null || id === partenzaAMano()) return;
  stato.mano.arrivo = id;
  pagina.manoArrivo.value = testoLuogo(luogo(id));
  pagina.manoTrovati.hidden = true;
  pagina.manoErrore.hidden = true;
}

function cercaArrivoAMano() {
  stato.mano.arrivo = null;
  pagina.manoErrore.hidden = true;
  const testo = pagina.manoArrivo.value.trim();
  const trovati = testo ? cercaLuoghi(stato.rete, testo, 6, "").filter(({ id }) => id !== partenzaAMano()).slice(0, 5) : [];
  pagina.manoTrovati.hidden = !testo;
  pagina.manoTrovati.replaceChildren(...trovati.map(({ id, tipo, nome, paese }) => {
    const bottone = crea("button", "suggerimento mano-trovato");
    bottone.type = "button";
    const segno = crea("span", "codice", tipo === "aeroporto" ? id : undefined);
    if (tipo !== "aeroporto") segno.append(icona(terraDa(stato.rete, id)[0] || "casa"));
    const scritta = crea("span", null, nome);
    scritta.append(crea("small", null, `${tipo === "aeroporto" ? "Aeroporto" : id.startsWith("p-") ? "Porto" : "Città"} · ${nomePaese(paese)}`));
    bottone.append(segno, scritta);
    bottone.addEventListener("click", () => {
      scegliArrivoAMano(id);
      pagina.manoNome.focus();
    });
    const voce = crea("li");
    voce.append(bottone);
    return voce;
  }));
  if (testo && !trovati.length) pagina.manoTrovati.append(crea("li", "suggerimento-vuoto", "Nessun posto trovato: prova con la città più vicina."));
}

function confermaMano(evento) {
  evento.preventDefault();
  const { indice, arrivo } = stato.mano;
  if (!arrivo) {
    pagina.manoErrore.hidden = false;
    pagina.manoArrivo.focus();
    return;
  }
  const durata = Number(pagina.manoOre.value) * 60 + Number(pagina.manoMinuti.value);
  const tappa = spostamentoAMano(partenzaAMano(), arrivo, { nome: pagina.manoNome.value, durata, km: Number(pagina.manoKm.value) });
  document.activeElement?.blur();
  if (!schermoLargo()) vaiAFermata(1);
  if (indice !== null) {
    stato.tappe = stato.tappe.map((t, i) => (i === indice ? tappa : t));
    aggiornaGiro();
    return;
  }
  stato.tappe = [...stato.tappe, tappa];
  if (stato.fase === "ritorno") {
    stato.fase = "chiuso";
    stato.ritornoAggiunto = true;
  }
  aggiornaGiro(stato.fase === "chiuso");
}

// ---------------------------------------------------------------- condividere

const testoSparite = (quante) => `${contaSparite(quante)}, e i totali non ${quante === 1 ? "la" : "le"} contano.`;

const TITOLO_MASSIMO = 110;

// Tutto cio' che finisce nelle immagini e nel testo.
function viaggioDaCondividere() {
  const { rete, tappe, dati } = stato;
  const riepilogo = riepilogoGiro(rete, tappe);
  const sparite = tratteSparite(rete, tappe);
  const [proposto, intero] = [nomeProposto, percorsoIntero].map((f) => f(nomiTappe(tappe)));
  const [casa, arrivo] = [partenza(), ultimaTappa()].map((id) => nomeTappa(luogo(id)));
  const lontano = riepilogo.distanzaFinale ? `, a ${testoKm(riepilogo.distanzaFinale)} ${casa === arrivo ? "dalla partenza" : `da ${casa}`}` : "";
  return {
    rete, tappe, tratte: riepilogo.tratte.map((t) => (t.spostamento && !daSegnare(t.spostamento.da, t.spostamento.a) ? { ...t, spostamento: null } : t)),
    righe: righeViaggio(rete, tappe, riepilogo.tratte, daSegnare),
    // Il nome scelto da chi l'ha salvato, altrimenti il percorso intero: nell'immagine c'e' posto.
    // Oltre le tre righe circa resta "Torino > … > Torino".
    titolo: stato.salvato && stato.salvato.nome !== proposto ? stato.salvato.nome : intero.length > TITOLO_MASSIMO ? proposto : intero,
    numeri: righeStatistiche(statisticheGiro(rete, tappe, impostazioni.spostamentiCitta), tappe.length),
    totale: `${testoTratte(riepilogo.tratte.length)} · ${testoTotale(riepilogo)}`,
    fine: `Ritorno a ${arrivo}${lontano}.`,
    spariti: sparite ? testoSparite(sparite) : "",
    nota: `Dati del ${testoData(dati.aggiornato)}, da fonti pubbliche elencate nel sito.`
      + (tappe.some((t) => t.mezzo === "traghetto") ? " Traghetti: anche © OpenStreetMap contributors." : ""),
    confini: confiniMappa, nomi: livelloNomi._nomi || null, forme: FORME,
    colori: { ...COLORI, aereo: COLORI.attiva, mano: colore("--mano"), superficie: colore("--superficie"), bordo: colore("--bordo") },
  };
}

const PEZZI = {
  viaggio: "mappa e itinerario", mappa: "la mappa", lista: "l'itinerario", statistiche: "le statistiche", testo: "il viaggio scritto",
};
let foglioAperto = null; // { viaggio, testo, pezzo, file: [], indirizzi: [], daCopiare }

function apriFoglio() {
  const viaggio = viaggioDaCondividere();
  foglioAperto = { viaggio, testo: testoViaggio(viaggio), pezzo: null, file: [], indirizzi: [], daCopiare: 0 };
  pagina.foglio.showModal();
  scegliPezzo("viaggio");
}

function liberaImmagini() {
  foglioAperto.indirizzi.forEach((indirizzo) => URL.revokeObjectURL(indirizzo));
  Object.assign(foglioAperto, { file: [], indirizzi: [], daCopiare: 0 });
  pagina.foglioAnteprima.replaceChildren();
}

// Le immagini si preparano subito: il telefono lascia condividere solo nell'istante del tocco, senza attese.
async function scegliPezzo(pezzo) {
  const foglio = foglioAperto;
  if (foglio.pezzo === pezzo) return;
  foglio.pezzo = pezzo;
  liberaImmagini();
  for (const bottone of pagina.foglioPezzi.children) bottone.setAttribute("aria-pressed", String(bottone.dataset.pezzo === pezzo));
  for (const bottone of [pagina.foglioInvia, pagina.foglioScarica, pagina.foglioCopiaImmagine, pagina.foglioCopiaTesto]) bottone.hidden = true;
  pagina.foglioAnteprima.scrollTop = 0;
  if (pezzo === "testo") {
    pagina.foglioAnteprima.append(crea("pre", null, foglio.testo));
    pagina.foglioStato.textContent = "";
    pagina.foglioInvia.hidden = !navigator.share;
    pagina.foglioCopiaTesto.hidden = false;
    return;
  }
  pagina.foglioStato.textContent = "Preparo l'immagine...";
  const { titolo } = foglio.viaggio;
  try {
    const immagini = await creaImmagini(foglio.viaggio, pezzo);
    if (foglioAperto !== foglio || foglio.pezzo !== pezzo) return; // chiuso, o scelto altro nel frattempo
    const quante = immagini.length;
    foglio.file = immagini.map((immagine, i) => {
      const coda = [pezzo === "viaggio" ? "" : pezzo, quante > 1 ? `${i + 1}-di-${quante}` : ""].filter(Boolean).join("-");
      return new File([immagine], nomeFile(titolo, coda), { type: "image/png" });
    });
    foglio.indirizzi = foglio.file.map((file) => URL.createObjectURL(file));
    pagina.foglioAnteprima.replaceChildren(...foglio.indirizzi.map((indirizzo, i) => {
      const immagine = crea("img");
      immagine.src = indirizzo;
      immagine.alt = `${titolo}: ${PEZZI[pezzo]}${quante > 1 ? `, ${i + 1} di ${quante}` : ""}`;
      return immagine;
    }));
    pagina.foglioStato.textContent = quante > 1 ? `Il viaggio è lungo: sono ${quante} immagini, così si legge bene.` : "";
    pagina.foglioScarica.textContent = quante > 1 ? `Scarica ${quante} immagini` : "Scarica immagine";
    pagina.foglioScarica.hidden = false;
    pagina.foglioInvia.hidden = !navigator.canShare?.({ files: foglio.file });
    pagina.foglioCopiaImmagine.hidden = window.matchMedia("(pointer: coarse)").matches || !window.ClipboardItem || !navigator.clipboard?.write;
    scriviCopia();
  } catch {
    if (foglioAperto === foglio && foglio.pezzo === pezzo) pagina.foglioStato.textContent = "Non riesco a preparare l'immagine: puoi mandare il testo.";
  }
}

// Negli appunti sta un'immagine sola: se sono di piu' si copiano una alla volta.
function scriviCopia() {
  const { file, daCopiare } = foglioAperto;
  pagina.foglioCopiaImmagine.textContent = file.length > 1 ? `Copia la ${daCopiare + 1} di ${file.length}` : "Copia immagine";
}

function svuotaFoglio() {
  liberaImmagini();
  foglioAperto = null;
}

async function inviaFoglio() {
  const { pezzo, file, testo, viaggio: { titolo } } = foglioAperto;
  try {
    await navigator.share(pezzo === "testo" ? { text: testo, title: titolo } : { files: file, title: titolo });
  } catch (errore) {
    if (errore.name === "AbortError") return;
    pagina.foglioStato.textContent = `Non riesco a condividere da qui: ${pezzo === "testo" ? "copia il testo e mandalo" : "scarica l'immagine e mandala"} tu.`;
  }
}

async function scaricaFoglio() {
  const { file, indirizzi } = foglioAperto;
  for (const [i, indirizzo] of indirizzi.entries()) {
    if (i) await new Promise((fatto) => { setTimeout(fatto, 300); }); // tutti insieme, il browser ne tiene uno solo
    const link = crea("a");
    link.href = indirizzo;
    link.download = file[i].name;
    link.click();
  }
  pagina.foglioStato.textContent = file.length > 1 ? "Immagini scaricate." : "Immagine scaricata.";
}

async function copiaTesto() {
  try {
    await navigator.clipboard.writeText(foglioAperto.testo);
    pagina.foglioStato.textContent = "Testo copiato: ora incollalo dove vuoi.";
  } catch {
    pagina.foglioStato.textContent = "Questo browser non permette di copiare.";
  }
}

async function copiaImmagine() {
  const foglio = foglioAperto;
  const { file, daCopiare } = foglio;
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": file[daCopiare] })]);
    if (foglioAperto !== foglio || foglio.file !== file) return;
    pagina.foglioStato.textContent = file.length > 1 ? `Copiata la ${daCopiare + 1} di ${file.length}: incollala, poi copia la prossima.` : "Immagine copiata: ora incollala dove vuoi.";
    foglio.daCopiare = (daCopiare + 1) % file.length;
    scriviCopia();
  } catch {
    pagina.foglioStato.textContent = "Questo browser non permette di copiare.";
  }
}

// ---------------------------------------------------------------- viaggi salvati

const nomiTappe = (tappe) => tappe.map(({ id }) => nomeTappa(luogo(id)));

// Il nome proposto e' il percorso. Un viaggio gia' salvato si puo' aggiornare, o tenere e salvarne un altro.
function apriSalva() {
  pagina.salvaNome.value = stato.salvato?.nome || nomeProposto(nomiTappe(stato.tappe));
  pagina.salvaTitolo.textContent = stato.salvato ? "Viaggio salvato" : "Salva il viaggio";
  pagina.salvaNuovo.hidden = !stato.salvato || stessoViaggio(stato.salvato, stato);
  pagina.salvaConferma.textContent = stato.salvato ? "Aggiorna" : "Salva";
  pagina.salva.hidden = false;
  pagina.salvaStato.hidden = true;
  if (!schermoLargo() && fermata === 0) vaiAFermata(1);
  pagina.scorrimento.scrollTop = 0;
}

function chiudiSalva() {
  if (!pagina.salva.hidden && !schermoLargo()) vaiAFermata(1);
  pagina.salva.hidden = true;
  pagina.salvaStato.hidden = true;
}

function confermaSalva(comeNuovo) {
  const { tappe, fase, ritornoAggiunto, raggio } = stato;
  const nome = pulisciNome(pagina.salvaNome.value) || nomeProposto(nomiTappe(tappe));
  const viaggio = salvaViaggio(memoria, stato.rete, { id: comeNuovo ? null : stato.salvato?.id, nome, tappe, fase, ritornoAggiunto, raggio });
  document.activeElement?.blur();
  if (viaggio) {
    stato.salvato = viaggio;
    chiudiSalva();
  }
  pagina.salvaStato.textContent = viaggio
    ? "Salvato. Lo ritrovi nella prima schermata."
    : "Questo browser non permette di salvare: forse stai navigando in privato, o lo spazio è finito.";
  pagina.salvaStato.hidden = false;
  disegnaTestata();
}

function apriViaggio(viaggio) {
  const { tappe, fase, ritornoAggiunto, raggio } = viaggio;
  Object.assign(stato, { tappe, fase, ritornoAggiunto, salvato: viaggio, precedente: null, tolto: null });
  stato.raggio = Number.isFinite(raggio) ? Math.min(400, Math.max(0, raggio)) : impostazioni.raggio;
  aggiornaGiro();
}

const contaSparite = (quante) => (quante === 1 ? "Una tratta non è più nei dati" : `${quante} tratte non sono più nei dati`);

function vocePerRimettere() {
  const voce = crea("li", "viaggio viaggio-tolto");
  const rimetti = crea("button", "azione azione-neutra", "Rimetti");
  rimetti.type = "button";
  rimetti.addEventListener("click", () => {
    const { viaggio, posizione } = stato.tolto;
    if (rimettiViaggio(memoria, viaggio, posizione)) stato.tolto = null;
    disegnaViaggi();
  });
  voce.append(crea("span", "viaggio-nome", `Tolto: ${stato.tolto.viaggio.nome}`), rimetti);
  return voce;
}

function disegnaViaggi() {
  const viaggi = leggiViaggi(memoria);
  const voci = viaggi.map((viaggio, posizione) => {
    const riepilogo = riepilogoGiro(stato.rete, viaggio.tappe);
    const sparite = tratteSparite(stato.rete, viaggio.tappe);
    const apri = crea("button", "viaggio-apri");
    apri.type = "button";
    const dettagli = [testoTratte(riepilogo.tratte.length), testoTotale(riepilogo), viaggio.fase === "chiuso" ? "" : "da finire"];
    apri.append(crea("span", "viaggio-nome", viaggio.nome), crea("span", "meta-dettagli", dettagli.filter(Boolean).join(" · ")));
    if (sparite) apri.append(crea("span", "meta-avvertenza", contaSparite(sparite)));
    apri.addEventListener("click", () => apriViaggio(viaggio));
    const togli = crea("button", "tappa-togli", "×");
    togli.type = "button";
    togli.setAttribute("aria-label", `Togli ${viaggio.nome} dai viaggi salvati`);
    togli.addEventListener("click", () => {
      if (!togliViaggio(memoria, viaggio.id)) return;
      stato.tolto = { viaggio, posizione };
      disegnaViaggi();
    });
    const voce = crea("li", "viaggio");
    voce.append(apri, togli);
    return voce;
  });
  if (stato.tolto) voci.splice(stato.tolto.posizione, 0, vocePerRimettere());
  pagina.viaggi.hidden = !voci.length;
  pagina.viaggiLista.replaceChildren(...voci);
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
    `Dati aggiornati al ${testoData(dati.aggiornato)}. Possono contenere errori: controlla sempre con la compagnia prima di prenotare. `
      + (stato.mancanti.length ? `I dati ${stato.mancanti.map((m) => TERRA[m].dei).join(" e ")} ora non sono disponibili: il sito funziona con gli altri mezzi. ` : ""),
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
  const delleCitta = (fonte) => fonte.nome === "GeoNames"; // serve a tutti i mezzi, non solo agli aerei
  const voci = (fonti) => fonti.map((fonte) => voce(fonte, spiegazioni[fonte.nome] || "dati del sito"));
  pagina.infoFontiAereo.replaceChildren(...voci(dati.fonti.filter((fonte) => !delleCitta(fonte))));
  pagina.infoFontiMappa.replaceChildren(
    ...voci(dati.fonti.filter(delleCitta)),
    ...CREDITI_MAPPA.map((credito) => voce(credito, credito.ruolo)),
  );
  for (const mezzo of Object.keys(TERRA)) {
    const file = stato.rete.terra[mezzo]?.file;
    document.getElementById(`info-${mezzo}`).hidden = !file;
    if (file) document.getElementById(`info-fonti-${mezzo}`).replaceChildren(...vociFontiTerra(file, mezzo, voce));
  }
}

function vociFontiTerra({ fonti }, mezzo, voce) {
  const orari = (f) => `orari ${TERRA[mezzo].dei}, presi il ${testoData(f.data)}${f.tramite ? `, tramite ${f.tramite.nome}` : ""}`;
  const tramiti = new Map(fonti.filter((f) => f.tramite).map((f) => [f.tramite.nome, f.tramite]));
  return [
    ...[...tramiti.values()].map((t) => {
      const riga = crea("li");
      riga.append(linkEsterno(t.nome, t.url), ": raccolta di orari aperti da cui arrivano alcune delle fonti qui sotto");
      return riga;
    }),
    ...fonti.map((f) => voce({ ...f, licenza: f.licenza.startsWith("non indicata") ? `licenza ${f.licenza}` : f.licenza }, orari(f))),
  ];
}

let changelogCaricato = false;

function caricaChangelog() {
  if (changelogCaricato) return;
  changelogCaricato = true;
  fetch("CHANGELOG.md", { cache: "no-cache" })
    .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
    .then((testo) => {
      pagina.infoChangelog.replaceChildren(...leggiChangelog(testo).map(({ titolo, frase, voci }, i) => {
        const versione = crea("details", "dettagli");
        versione.open = i === 0;
        const elenco = crea("ul");
        elenco.append(...voci.map((v) => crea("li", null, v)));
        versione.append(crea("summary", null, titolo), ...(frase ? [crea("p", null, frase)] : []), elenco);
        return versione;
      }));
    })
    .catch(() => {
      changelogCaricato = false;
      pagina.infoChangelog.replaceChildren(crea("p", "pagina-nota", "Non riesco a leggere le novità: riprova tra poco."));
    });
}

// ---------------------------------------------------------------- azioni

// Gli aeroporti della citta' da cui parte almeno un volo.
function tuttiGliAeroporti() {
  const citta = new Set(aeroportiCitta(stato.rete, ultimaTappa()));
  return stato.punti.aereo.map((p) => p.luogo.id).filter((id) => citta.has(id));
}

// Da dove si riparte con ogni mezzo. Un punto scelto a mano resta finche' e' ancora tra quelli possibili.
function aggiornaPartenza(preferiti = {}) {
  for (const mezzo of stato.rete.mezzi) {
    const { punti, scelto } = puntiDiPartenza(stato.rete, ultimaTappa(), mezzo, stato.raggioVicino, impostazioni.puntoProposto);
    stato.punti[mezzo] = punti;
    stato.da[mezzo] = punti.some((p) => p.luogo.id === preferiti[mezzo]) ? preferiti[mezzo] : scelto?.luogo.id || null;
  }
  // Chi parte da casa ha scelto il suo aeroporto; chi arriva e' in una citta', e riparte da tutti i suoi.
  const tutti = stato.aeroporti ? stato.aeroporti === "tutti" : impostazioni.aeroportiCitta && (stato.tappe.length > 1 || luogo(ultimaTappa()).tipo === "citta");
  const insieme = tuttiGliAeroporti();
  stato.altri = tutti && insieme.includes(stato.da.aereo) ? insieme.filter((a) => a !== stato.da.aereo) : [];
  stato.mete = meteInsieme(stato.rete, stato.da, ultimaTappa(), impostazioni.ordine, stato.altri);
}

// Ridisegna tutto dopo un cambio del giro: le mete sono sempre quelle dell'ultima tappa.
// Aggiungendo una tappa lo zoom resta quello scelto da chi guarda (`inquadraTutto` false).
function aggiornaGiro(inquadraTutto = true) {
  chiudiSalva();
  pagina.viaggi.hidden = true;
  stato.mano = null;
  stato.raggioVicino = impostazioni.vicino;
  stato.aeroporti = null;
  stato.filtriAperti = false;
  stato.cercaAperta = false;
  stato.filtri.versoCasa = false;
  stato.filtri.testo = "";
  if (!impostazioni.ricordaMezzo) stato.filtri.mezzo = ""; // un filtro dimenticato sembrerebbe un buco nei dati
  pagina.cercaMeta.value = "";
  aggiornaPartenza();
  pagina.campo.value = testoLuogo(luogo(partenza()));
  chiudiSuggerimenti();
  aggiornaTogli();
  ridisegna(inquadraTutto);
  pagina.scorrimento.scrollTop = inizioPannello();
  disegnaMostraViaggio();
}

// Da telefono si parte dalle mete, e l'itinerario e' subito sopra. Su uno schermo alto, se ci stanno, si vedono tutti e due.
function inizioPannello() {
  if (stato.fase === "chiuso") return 0;
  const { offsetTop } = [pagina.mano, pagina.buco].find((parte) => !parte.hidden) || pagina.domanda;
  return schermoLargo() && offsetTop < pagina.scorrimento.clientHeight * 0.45 ? 0 : offsetTop;
}

function ridisegna(inquadraTutto = true) {
  stato.selezionata = null;
  stato.daScegliere = null;
  stato.filtri.paese = "";
  disegnaTestata();
  disegnaFiltroPaese();
  disegnaPannello();
  aggiornaMisureMappa();
  disegnaRotte(inquadraTutto);
  if (!inquadraTutto) portaInVista(luogo(ultimaTappa()));
}

function scegliPartenzaIn(mezzo) {
  stato.mezzo = mezzo;
  mostraInvito();
  disegnaPartenze();
}

function cercaPiuLontano() {
  stato.raggioVicino += VICINO_PASSO;
  aggiornaPartenza({ ...stato.da });
  ridisegna();
}

// Una nuova partenza dal campo di ricerca inizia un giro nuovo.
function iniziaGiro(id, inquadraTutto = true) {
  stato.tappe = [{ id, mezzo: null, da: null }];
  stato.salvato = null;
  stato.tolto = null;
  stato.fase = "tappe";
  stato.ritornoAggiunto = false;
  aggiornaGiro(inquadraTutto);
}

// Se la partenza era un aeroporto e la prima tratta parte da un altro posto, il giro parte da li':
// chi esce di casa per prendere il treno o l'autobus a Torino non passa prima da Caselle.
function accoda(meta) {
  const prime = stato.tappe.length === 1 && luogo(partenza()).tipo === "aeroporto"
    ? [{ id: meta.da, mezzo: null, da: null }] : stato.tappe;
  stato.tappe = [...prime, { id: meta.id, mezzo: meta.mezzo, da: meta.da }];
}

// Se per quella meta si vola da piu' aeroporti della citta', prima si sceglie quale: il sito non lo decide.
function chiediAeroporto(meta) {
  if (!meta.partenze) return false;
  const aperta = stato.daScegliere === meta.chiave;
  stato.daScegliere = aperta ? null : meta.chiave;
  stato.selezionata = stato.daScegliere;
  const { scrollTop } = pagina.scorrimento;
  disegnaPannello();
  pagina.scorrimento.scrollTop = scrollTop;
  disegnaRotte(false);
  if (aperta) return true;
  if (!schermoLargo() && fermata === 0) vaiAFermata(1);
  const scelta = pagina.lista.querySelector(".scegli-da"); // da telefono lo spazio e' poco: la domanda dice gia' per dove
  if (schermoLargo()) scelta.parentElement.scrollIntoView({ block: "nearest" });
  else scelta.scrollIntoView({ block: "start" });
  return true;
}

function aggiungiTappa(meta) {
  if (stato.mano) { // col modulo aperto, toccare la mappa sceglie dove si arriva
    scegliArrivoAMano(meta.id);
    return;
  }
  if (chiediAeroporto(meta)) return;
  accoda(meta);
  aggiornaGiro(false);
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
  aggiornaGiro();
}

function scegliRitorno(meta) {
  if (stato.mano) {
    scegliArrivoAMano(meta.id);
    return;
  }
  if (chiediAeroporto(meta)) return;
  accoda(meta);
  stato.fase = "chiuso";
  stato.ritornoAggiunto = true;
  aggiornaGiro();
}

function cambiaRitorno() {
  stato.tappe = stato.tappe.slice(0, -1);
  stato.ritornoAggiunto = false;
  stato.fase = "ritorno";
  aggiornaGiro();
}

// Si torna ad aggiungere tappe. Se il ritorno era stato scelto, si toglie; le tappe aggiunte col "+" restano.
function annullaRientro() {
  if (stato.ritornoAggiunto) stato.tappe = stato.tappe.slice(0, -1);
  stato.ritornoAggiunto = false;
  stato.fase = "tappe";
  aggiornaGiro();
}

// Da "Torna a casa" alla lista delle mete, solo con quelle da cui poi si torna.
function cercaUltimaTappa() {
  const { mezzo } = stato.filtri;
  stato.fase = "tappe";
  aggiornaGiro(false);
  stato.filtri.mezzo = mezzo;
  attivaUltimaTappa(true);
}

function attivaUltimaTappa(accesa) {
  stato.filtri.versoCasa = accesa;
  disegnaLegenda();
  aggiornaFiltri();
}

function cambiaRaggio(adatta) {
  stato.raggio = Number(pagina.raggio.value);
  if (!(stato.fase === "ritorno" ? ritorniAttuali().dentro : meteVisibili()).some((m) => m.chiave === stato.selezionata)) stato.selezionata = null;
  disegnaPannello();
  disegnaRotte(adatta);
}

function aggiornaTogli() {
  pagina.togli.hidden = !partenza() && !pagina.campo.value;
}

function mostraInvito() {
  const tutti = !stato.mezzo && haMezzo("terra"); // con i soli aerei "Tutti" non vuol dire niente
  const viaTerra = Boolean(TERRA[stato.mezzo]);
  pagina.titolo.textContent = "Da dove parti?";
  pagina.campo.placeholder = tutti ? "Partenza: città, aeroporto o porto" : viaTerra ? `Partenza: ${stato.mezzo === "traghetto" ? "porto o città" : "città"} con ${TERRA[stato.mezzo].tanti}` : "Partenza: città o aeroporto";
  pagina.mezzi.hidden = !haMezzo("terra");
  pagina.mezzoPartenza.forEach((bottone) => {
    bottone.hidden = !haMezzo(bottone.dataset.parti || "terra");
    bottone.setAttribute("aria-pressed", String(bottone.dataset.parti === stato.mezzo));
  });
  pagina.ricerca.hidden = false;
  for (const parte of [pagina.condividiTesta, pagina.segna, pagina.mano, pagina.buco, pagina.itinerario, pagina.domanda, pagina.mostraViaggio]) parte.hidden = true;
  pagina.filtri.hidden = true;
  pagina.avviso.hidden = true;
  pagina.ritorno.hidden = true;
  pagina.riepilogo.hidden = true;
  pagina.azioniRientro.hidden = true;
  pagina.lista.replaceChildren();
  disegnaViaggi();
  const nomi = nomiTappe(stato.precedente?.tappe || []);
  const riprendi = nomi.length && { nome: `Riprendi ${(nomi.length > 3 ? [nomi[0], "…", nomi[nomi.length - 1]] : nomi).join(" > ")}`, azione: riprendiViaggio };
  mostraVuoto(tutti
    ? "Scrivi un posto qui sopra, oppure tocca un punto sulla mappa. Se una città ha più mezzi vedi un segno solo, ma partendo da lì li trovi tutti."
    : stato.mezzo === "traghetto"
    ? "Scrivi un porto o una città qui sopra, oppure tocca un punto sulla mappa."
    : viaTerra ? "Scrivi una città qui sopra, oppure tocca un punto sulla mappa. Sulla mappa ci sono le città più grandi: le altre si trovano scrivendo il nome." : "Scrivi una città o un codice qui sopra, oppure tocca un punto sulla mappa.", riprendi ? [riprendi] : []);
}

function riprendiViaggio() {
  Object.assign(stato, stato.precedente);
  aggiornaGiro();
}

// Torna all'inizio: nessun giro, tutti gli aeroporti sulla mappa, filtri azzerati.
function ricomincia() {
  const { tappe, fase, ritornoAggiunto, raggio, salvato } = stato;
  // Se e' salvato cosi' com'e' si ritrova tra i viaggi: "Riprendi" sarebbe un doppione.
  stato.precedente = tappe.length > 1 && !stessoViaggio(salvato, stato) ? { tappe, fase, ritornoAggiunto, raggio, salvato } : null;
  stato.salvato = null;
  chiudiSalva();
  stato.tappe = [];
  stato.mano = null;
  stato.fase = "tappe";
  stato.ritornoAggiunto = false;
  stato.raggio = impostazioni.raggio;
  stato.da = perMezzo(() => null);
  stato.punti = perMezzo(() => []);
  stato.altri = [];
  stato.filtriAperti = false;
  stato.cercaAperta = false;
  stato.mete = [];
  stato.selezionata = null;
  stato.filtri = filtriIniziali();
  pagina.filtroAttive.setAttribute("aria-pressed", "true");
  pagina.filtroStagionali.setAttribute("aria-pressed", String(impostazioni.stagionali));
  pagina.campo.value = "";
  chiudiSuggerimenti();
  aggiornaTogli();
  disegnaTestata();
  disegnaLegenda();
  mostraInvito();
  disegnaPartenze();
  aggiornaMisureMappa();
  mappa.setView(CENTRO_EUROPA, 4);
  pagina.scorrimento.scrollTop = 0;
}

function selezionaMeta(chiave) {
  stato.selezionata = stato.selezionata === chiave ? null : chiave;
  stato.daScegliere = null;
  const { scrollTop } = pagina.scorrimento; // ridisegnando la lista si tornerebbe in cima
  disegnaPannello();
  pagina.scorrimento.scrollTop = scrollTop;
  disegnaRotte(false);
}

function aggiornaFiltri() {
  const visibili = meteVisibili();
  if (!visibili.some((m) => m.chiave === stato.selezionata)) stato.selezionata = null;
  disegnaAvviso();
  disegnaFiltri();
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
pagina.mezzoPartenza.forEach((bottone) => bottone.addEventListener("click", () => scegliPartenzaIn(bottone.dataset.parti)));
pagina.filtroMezzo.forEach((bottone) => bottone.addEventListener("click", () => {
  stato.filtri.mezzo = bottone.dataset.mezzo;
  if (stato.fase === "ritorno") cambiaRaggio(true);
  else aggiornaFiltri();
}));
pagina.ultimaTappa.addEventListener("click", () => attivaUltimaTappa(!stato.filtri.versoCasa));
pagina.apriCerca.addEventListener("click", () => {
  stato.cercaAperta = !stato.cercaAperta;
  if (!stato.cercaAperta && stato.filtri.testo) { // chiusa ma ancora attiva sembrerebbe un buco nei dati
    stato.filtri.testo = "";
    pagina.cercaMeta.value = "";
    aggiornaFiltri();
  }
  disegnaCerca();
  if (stato.cercaAperta) pagina.cercaMeta.focus();
});
pagina.mostraViaggio.addEventListener("click", () => {
  const inVista = pagina.mostraViaggio.getAttribute("aria-expanded") === "true";
  if (!schermoLargo() && fermata === 0) vaiAFermata(1);
  pagina.scorrimento.scrollTo({ top: inVista ? inizioPannello() : 0, behavior: "smooth" });
});
pagina.scorrimento.addEventListener("scroll", disegnaMostraViaggio, { passive: true });
pagina.apriFiltri.addEventListener("click", () => {
  stato.filtriAperti = !stato.filtriAperti;
  disegnaFiltri();
});
pagina.cercaMeta.addEventListener("input", () => {
  stato.filtri.testo = pagina.cercaMeta.value;
  aggiornaFiltri();
});
for (const [mezzo, campo] of Object.entries(pagina.punto)) {
  campo.addEventListener("change", () => {
    if (campo.value === "+") {
      cercaPiuLontano();
      return;
    }
    if (mezzo === "aereo") stato.aeroporti = campo.value === "*" ? "tutti" : "uno";
    aggiornaPartenza(campo.value === "*" ? { ...stato.da } : { ...stato.da, [mezzo]: campo.value });
    ridisegna();
  });
}
for (const bottone of [pagina.condividiTesta, pagina.condividiFondo]) bottone.addEventListener("click", apriFoglio);
pagina.foglioPezzi.addEventListener("click", (evento) => {
  const { pezzo } = evento.target.dataset;
  if (pezzo) scegliPezzo(pezzo);
});
pagina.foglioInvia.addEventListener("click", inviaFoglio);
pagina.foglioScarica.addEventListener("click", scaricaFoglio);
pagina.foglioCopiaImmagine.addEventListener("click", copiaImmagine);
pagina.foglioCopiaTesto.addEventListener("click", copiaTesto);
pagina.foglioChiudi.addEventListener("click", () => pagina.foglio.close());
pagina.foglio.addEventListener("close", svuotaFoglio);
pagina.segna.addEventListener("click", () => (pagina.salva.hidden ? apriSalva() : chiudiSalva()));
pagina.salva.addEventListener("submit", (evento) => {
  evento.preventDefault();
  confermaSalva(false);
});
pagina.salvaNuovo.addEventListener("click", () => confermaSalva(true));
pagina.salvaAnnulla.addEventListener("click", chiudiSalva);
pagina.apriMano.addEventListener("click", () => apriMano());
pagina.mano.addEventListener("submit", confermaMano);
pagina.manoAnnulla.addEventListener("click", chiudiMano);
pagina.manoArrivo.addEventListener("input", cercaArrivoAMano);
// Da telefono la tastiera copre meta' schermo: il pannello sale. Non riscende da solo, o il modulo ballerebbe tra un campo e l'altro.
for (const modulo of [pagina.mano, pagina.salva]) {
  modulo.addEventListener("focusin", ({ target }) => {
    if (target.matches("input") && !schermoLargo() && fermata !== 2) vaiAFermata(2);
  });
}
pagina.ricomincia.addEventListener("click", ricomincia);
pagina.chiudiGiro.addEventListener("click", chiudiGiro);
pagina.annullaRientro.addEventListener("click", annullaRientro);
pagina.annullaTesta.addEventListener("click", annullaRientro);
pagina.cambiaRitorno.addEventListener("click", cambiaRitorno);
pagina.raggio.addEventListener("input", () => cambiaRaggio(false));
pagina.raggio.addEventListener("change", () => cambiaRaggio(true));

// ---------------------------------------------------------------- schede

function schedaDaIndirizzo() {
  const scheda = window.location.hash.slice(1);
  return SCHEDE.includes(scheda) ? scheda : "giro";
}

// Le schede usano l'indirizzo (#aiuto): cosi' il tasto Indietro del telefono torna al giro.
let vistaMappa = null; // centro e zoom salvati uscendo dal giro: una mappa nascosta perde le misure e scivola via

function mostraScheda() {
  const attiva = schedaDaIndirizzo();
  const inGiro = attiva === "giro";
  const affianco = schermoLargo(); // c'e' posto: la mappa resta, e le altre schede prendono il posto del pannello
  if (!inGiro && !affianco && !document.getElementById("vista-giro").hidden) {
    vistaMappa = { centro: mappa.getCenter(), zoom: mappa.getZoom() };
  }
  for (const scheda of SCHEDE) {
    const aperta = scheda === attiva;
    document.getElementById(`scheda-${scheda}`).setAttribute("aria-selected", String(aperta));
    document.getElementById(`vista-${scheda}`).hidden = !aperta && !(scheda === "giro" && affianco);
  }
  pagina.pannello.classList.toggle("coperto", !inGiro);
  if (inGiro) {
    mappa.invalidateSize({ pan: false });
    if (vistaMappa) mappa.setView(vistaMappa.centro, vistaMappa.zoom, { animate: false });
    vistaMappa = null;
    if (partenza()) disegnaRotte(false);
    else if (stato.rete) disegnaPartenze();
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
// La casetta porta alla prima schermata da qualunque punto. Il viaggio in corso non si perde: c'e' "Riprendi", o e' tra i salvati.
document.getElementById("home").addEventListener("click", () => {
  apriScheda("giro");
  if (!stato.rete) return;
  if (!schermoLargo()) vaiAFermata(1);
  if (partenza()) {
    ricomincia();
    return;
  }
  mappa.setView(CENTRO_EUROPA, 4); // gia' li': "Riprendi" deve restare
  pagina.scorrimento.scrollTop = 0;
});
window.addEventListener("hashchange", mostraScheda);
window.addEventListener("popstate", mostraScheda);

function disegnaImpostazioni() {
  for (const campo of pagina.opzioni) {
    const valore = impostazioni[campo.dataset.opzione];
    if (campo.type === "checkbox") campo.checked = valore;
    else campo.value = String(valore);
  }
  pagina.opzioneRaggioTesto.textContent = `Raggio di ritorno predefinito: ${impostazioni.raggio} km`;
  pagina.opzioneVicinoTesto.textContent = `Distanza tra stazione e aeroporto: ${impostazioni.vicino} km`;
}

function valoreCampo(campo) {
  if (campo.type === "checkbox") return campo.checked;
  return typeof IMPOSTAZIONI_INIZIALI[campo.dataset.opzione] === "number" ? Number(campo.value) : campo.value;
}

function rifaiRete(file = Object.fromEntries(Object.entries(stato.rete.terra).map(([mezzo, t]) => [mezzo, t.file]))) {
  stato.rete = creaRete(stato.dati, file, impostazioni.minimoGiorni, impostazioni.abitantiAutobus);
  // I luoghi dei viaggi salvati, se i dati non li hanno piu'.
  aggiungiLuoghi(stato.rete, [...leggiViaggi(memoria), stato.salvato, stato.tolto?.viaggio, stato.precedente?.salvato].filter(Boolean));
}

// Le opzioni valgono subito, anche a viaggio iniziato: le tappe non cambiano mai. La mappa si ridisegna tornando al giro.
function applicaImpostazioni(nuove) {
  const cambiate = Object.keys(nuove).filter((chiave) => nuove[chiave] !== impostazioni[chiave]);
  Object.assign(impostazioni, nuove);
  const cambia = (...chiavi) => chiavi.some((chiave) => cambiate.includes(chiave));
  const riuscito = salvaImpostazioni(memoria, impostazioni);
  pagina.opzioniStato.textContent = riuscito
    ? "Salvato."
    : "Questo browser non permette di salvare: le scelte valgono finché la pagina resta aperta.";
  disegnaImpostazioni();

  if (cambia("durata")) stato.filtri.durata = impostazioni.durata;
  if (cambia("stagionali")) {
    stato.filtri.stagionali = impostazioni.stagionali;
    pagina.filtroStagionali.setAttribute("aria-pressed", String(impostazioni.stagionali));
  }
  // Il raggio vale subito, a meno che non si stia gia' scegliendo un ritorno con il proprio cursore.
  if (cambia("raggio") && stato.fase !== "ritorno" && !stato.filtri.versoCasa) stato.raggio = impostazioni.raggio;
  if (cambia("vicino")) stato.raggioVicino = impostazioni.vicino;
  if (!stato.rete) return;
  if (cambia("minimoGiorni", "abitantiAutobus")) rifaiRete();
  if (!partenza()) {
    if (schermoLargo()) disegnaPartenze(); // la mappa e' li' accanto: l'effetto si vede subito
    return;
  }
  if (cambia("aeroportiCitta")) stato.aeroporti = null;
  aggiornaPartenza(cambia("vicino", "puntoProposto") ? {} : { ...stato.da });
  stato.selezionata = null;
  disegnaFiltroPaese();
  disegnaPannello();
  if (schermoLargo()) disegnaRotte(false);
}

for (const campo of pagina.opzioni) {
  campo.addEventListener(campo.type === "range" ? "input" : "change", () => {
    applicaImpostazioni({ [campo.dataset.opzione]: valoreCampo(campo) });
  });
}
pagina.opzioniIniziali.addEventListener("click", () => applicaImpostazioni({ ...IMPOSTAZIONI_INIZIALI }));

// ---------------------------------------------------------------- ricerca

function chiudiSuggerimenti() {
  stato.trovati = [];
  stato.evidenziato = -1;
  pagina.suggerimenti.hidden = true;
  pagina.suggerimenti.replaceChildren();
  pagina.campo.setAttribute("aria-expanded", "false");
  pagina.campo.removeAttribute("aria-activedescendant");
}

// Prima il campo si chiude e il pannello scende: l'inquadratura della mappa conta su quell'altezza.
function scegliTrovato(id) {
  pagina.campo.blur();
  iniziaGiro(id);
}

function disegnaSuggerimenti() {
  const voci = stato.trovati.map((trovato, i) => {
    const { id, tipo, nome, paese } = trovato;
    const voce = crea("li", "suggerimento");
    voce.id = `suggerimento-${i}`;
    voce.setAttribute("role", "option");
    voce.setAttribute("aria-selected", String(i === stato.evidenziato));
    const testo = crea("span", null, nome);
    const spiega = tipo === "aeroporto" ? stato.dati.aeroporti[id].nome : `${id.startsWith("p-") ? "Porto" : "Città"}, in ${elencoMezzi(stato.rete, id)}`;
    testo.append(crea("small", null, `${spiega} · ${nomePaese(paese)}`));
    const segno = crea("span", "codice", tipo === "aeroporto" ? id : undefined);
    if (tipo !== "aeroporto") segno.append(icona(stato.rete.terra[stato.mezzo]?.da[id] ? stato.mezzo : terraDa(stato.rete, id)[0] || "treno"));
    voce.append(segno, testo);
    // Il campo non deve perdere il fuoco, o l'elenco si chiude prima del clic. Con "click" si puo' anche scorrere col dito.
    voce.addEventListener("pointerdown", (evento) => evento.preventDefault());
    voce.addEventListener("click", () => scegliTrovato(id));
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
  stato.trovati = cercaLuoghi(stato.rete, pagina.campo.value, 8, stato.mezzo);
  stato.evidenziato = -1;
  disegnaSuggerimenti();
});

// Da telefono la tastiera copre meta' schermo: il pannello sale, cosi' si vedono i risultati.
pagina.campo.addEventListener("focus", () => {
  pagina.campo.select();
  if (!schermoLargo()) vaiAFermata(2);
});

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
    scegliTrovato(stato.trovati[Math.max(stato.evidenziato, 0)].id);
  }
});

pagina.campo.addEventListener("blur", () => {
  chiudiSuggerimenti();
  if (partenza()) pagina.campo.value = testoLuogo(luogo(partenza()));
  aggiornaTogli();
  if (!schermoLargo()) vaiAFermata(1);
});

// ---------------------------------------------------------------- pannello trascinabile

const FERMATE = [0, 0.5, 0.9]; // 0 = solo il titolo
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
  if (schermoLargo() !== eraLargo) {
    mostraScheda();
    if (partenza()) disegnaRotte(true);
  }
  eraLargo = schermoLargo();
  if (partenza()) disegnaMostraViaggio();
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

  rifaiRete({});
  mostraInvito();
  disegnaFonti();
  disegnaInformazioni();
  disegnaPartenze();
  await aggiungiTerra();
}

async function leggiTerra(mezzo) {
  try {
    const risposta = await fetch(FILE_TERRA[mezzo], { cache: "no-cache" });
    return risposta.ok ? controllaTerra(await risposta.json(), mezzo) : null;
  } catch {
    return null;
  }
}

// Treni, autobus e traghetti arrivano dopo e a parte: se un file manca o e' rotto, resta il sito con gli altri mezzi.
async function aggiungiTerra() {
  const letti = await Promise.all(Object.keys(TERRA).map(async (mezzo) => [mezzo, await leggiTerra(mezzo)]));
  stato.mancanti = letti.filter(([, file]) => !file).map(([mezzo]) => mezzo);
  rifaiRete(Object.fromEntries(letti));
  disegnaFonti();
  disegnaInformazioni();
  // Chi ha gia' iniziato un viaggio non perde nulla: si aggiungono gli altri mezzi.
  if (partenza()) {
    aggiornaPartenza({ ...stato.da });
    disegnaPannello();
    disegnaRotte(false);
  } else {
    mostraInvito();
    disegnaPartenze();
  }
}

avvia();
