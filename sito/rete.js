// Aerei, treni, autobus e traghetti insieme: i luoghi, da dove si riparte, le mete, il giro. Senza mappa e senza pagina.
//
// Un luogo e' un aeroporto (codice IATA) una citta' con treni, autobus o traghetti (stesso codice in tutti i file) o un porto. Una tappa del giro e'
//   { id: dove arrivo, mezzo: "aereo" | "treno" | "autobus" | "traghetto" | null, da: da dove parto per arrivarci }
// oppure, scritta da chi viaggia, { id, mezzo: "mano", da, nome, durata, km }: durata (minuti) e km possono essere null.
// La partenza ha mezzo null. Se ce l'ha una tappa successiva, la tratta e' da scegliere: il sito non la inventa mai.
// `da` puo' essere diverso dalla tappa prima: atterro a Malpensa e prendo il treno a Milano. In mezzo c'e' uno spostamento.
import { cercaAeroporti, contaPartenze, distanzaKm, meteDa, NOMI_ITALIANI, nomeCitta, nomePaese, normalizza, puntiArco } from "./logica.js";

// I mezzi di terra, traghetti compresi, hanno lo stesso formato e le stesse regole; cambiano il file e le parole.
export const TERRA = {
  treno: { tipo: "dove_volo_treni", tanti: "treni", uno: "il treno", dei: "dei treni" },
  autobus: { tipo: "dove_volo_autobus", tanti: "autobus", uno: "l'autobus", dei: "degli autobus" },
  traghetto: { tipo: "dove_volo_traghetti", tanti: "traghetti", uno: "il traghetto", dei: "dei traghetti" },
};
export const MANO = "mano"; // il mezzo degli spostamenti scritti da chi viaggia: non sta in nessun file
const VERSIONE_TERRA = 1;
export const VICINO_KM = 50; // quanto lontano cercare stazioni e aeroporti
export const VICINO_PASSO = 50;
export const VICINO_MASSIMO = 200;
// Sotto un giorno a settimana (4 su 28) sono deviazioni e corse speciali: Ulm-Udine due volte in un mese non e' un collegamento.
export const MINIMO_GIORNI = 4;

// Nomi doppi nati da un aeroporto condiviso: per la stazione conta la citta' vera.
const NOMI_STAZIONI = {
  "Angelholm/Helsingborg": "Helsingborg", "Karlsruhe/Baden-Baden": "Karlsruhe", "Metz/Nancy": "Metz",
};

const NOMI_AZIENDE = {
  "TRENITALIA": "Trenitalia", "Italo - Nuovo Trasporto Viaggiatori": "Italo", "SNCF VOYAGEURS": "SNCF",
  "OEBB Personenverkehr AG Kundenservice": "ÖBB", "Österreichische Bundesbahnen": "ÖBB", "ÖBB-Personenverkehr AG": "ÖBB",
  "Schweizerische Bundesbahnen SBB": "SBB", "CFF": "SBB", "SBB GmbH": "SBB", "MÁV Személyszállítási Zrt.": "MÁV",
  "RENFE OPERADORA": "Renfe", "Ceske Drahy": "ČD", "Železničná spoločnosť Slovensko, a.s.": "ZSSK",
  "TCDD Taşımacılık A.Ş.": "TCDD", "Iarnród Éireann / Irish Rail": "Irish Rail", "Dänische Staatsbahnen": "DSB",
  "Nederlandse Spoorwegen": "NS", "CP - Comboios de Portugal": "CP", "OUIGO Espana": "Ouigo", "FlixTrain-de": "FlixTrain",
  "STUDENT AGENCY k.s.": "RegioJet", "Société Nationale des Chemins de fer Français": "SNCF", "VD-EXPRESS": "VD Express",
  "LA VELOZ, S.A.": "La Veloz", "AUTOCARES SAMAR, S.A.": "Samar", "Ferrovie Della Calabria S.R.L.": "Ferrovie della Calabria",
  "ARST SpA - Trasporti Regionali Della Sardegna": "ARST", "Lietuvos transporto saugos administracija": "Autobus lituani",
};
const SIGLE = /,? (spol\. s r\. ?o\.|s\. ?r\. ?o\.|a\. ?s\.|k\.s\.|d\.o\.o\.|d\.d\.|S\.R\.L\.?|S\.r\.l\.|S\.P\.A\.|s\.p\.a\.|s\.c\.p\.a\.|SL|S\.L|SAU|SA|Oy|OÜ|UAB|Limited)$/;
// In Ucraina molte linee sono di singole persone, scritte con nome, cognome e patronimico: a chi viaggia non dicono niente.
const PERSONA = /^\p{Lu}[\p{Lu}'’-]+ \p{Lu}[\p{Lu}'’]+ \p{Lu}[\p{Lu}'’]+(ИЧ|ВНА)$/u;

// "DB Regio AG Nordost" e "DB Regio AG Bayern" sono la stessa azienda, e le sigle societarie non servono a nessuno.
export function nomeAzienda(nome) {
  if (PERSONA.test(nome)) return "Operatore locale";
  return NOMI_AZIENDE[nome] || nome.replace(/^(DB Regio) AG.*/, "$1").replace(/( Management)? (GmbH|AG|AB|A\/S|Zrt\.)( DLB)?$/, "").replace(SIGLE, "");
}

// Restituisce null se il file manca o non va: il sito funziona con gli altri mezzi.
export function controllaTerra(file, mezzo) {
  const valido = file && file.tipo === TERRA[mezzo].tipo && file.versione_formato === VERSIONE_TERRA
    && file.citta && file.mete && file.aziende && file.fonti && file.copertura;
  return valido ? file : null;
}

// `file`: { treno, autobus, traghetto }, ognuno puo' mancare. `abitantiAutobus`: sotto questa soglia una citta' si vede in autobus solo cercandola.
export function creaRete(dati, file = {}, minimoGiorni = MINIMO_GIORNI, abitantiAutobus = 0) {
  const mezzi = ["aereo", ...Object.keys(TERRA).filter((mezzo) => file[mezzo])];
  const partenze = contaPartenze(dati);
  const luoghi = {};
  for (const [id, a] of Object.entries(dati.aeroporti)) {
    luoghi[id] = { id, tipo: "aeroporto", nome: nomeCitta(a, id), paese: a.paese, lat: a.lat, lon: a.lon, partenze: partenze[id] || 0 };
  }
  // La stazione di un aeroporto e' lo stesso luogo dell'aeroporto: "xCDG" diventa CDG, "aKIR" diventa KIR.
  const luogoDi = {};
  const codiceDi = {};
  const perNome = {};
  for (const [codice, c] of Object.entries(Object.assign({}, ...Object.keys(TERRA).map((mezzo) => file[mezzo]?.citta)))) {
    const iata = c.aeroporto || (codice[0] === "a" ? codice.slice(1) : null);
    const id = iata && luoghi[iata] ? iata : codice;
    luogoDi[codice] = id;
    codiceDi[id] = codice;
    if (id !== codice) continue;
    const nome = NOMI_STAZIONI[c.nome] || NOMI_ITALIANI[c.nome] || c.nome;
    luoghi[id] = {
      id, tipo: "citta", nome, nomeOriginale: c.nome, paese: c.paese, lat: c.lat, lon: c.lon, abitanti: c.abitanti || 0, partenze: 0,
    };
    (perNome[nome] ||= []).push(luoghi[id]);
  }
  for (const omonime of Object.values(perNome)) {
    if (new Set(omonime.map((c) => c.paese)).size > 1) omonime.forEach((c) => { c.nome = `${c.nome} (${nomePaese(c.paese)})`; });
  }
  // Con quali citta' e' venduto ogni aeroporto: Beauvais e' Parigi anche a 69 km.
  const venduto = {};
  for (const [codice, c] of Object.entries(dati.citta || {})) {
    if (!luoghi[codice]) continue;
    for (const a of c.aeroporti) {
      (venduto[a] ||= []).push(codice);
      (venduto[codice] ||= []).push(a);
    }
  }
  // Per ogni mezzo di terra il suo file e le righe che partono da ogni luogo. Senza frequenza nota (null) una riga resta.
  const terra = Object.fromEntries(mezzi.slice(1).map((mezzo) => {
    const da = {};
    for (const [codice, righe] of Object.entries(file[mezzo].mete)) {
      const regolari = righe.filter((riga) => riga[6] === null || riga[6] >= minimoGiorni);
      if (regolari.length) da[luogoDi[codice]] = regolari;
    }
    return [mezzo, { file: file[mezzo], da }];
  }));
  const viaTerra = (id) => Object.values(terra).reduce((n, { da }) => n + (da[id] || []).length, 0);
  // Quanto e' grande una citta' come nodo: tutti i mezzi insieme. Mette Parigi prima di un paesino, e Fiumicino accanto a Roma.
  const nodi = {};
  for (const [codice, vicini] of Object.entries(venduto)) {
    if (luoghi[codice].tipo === "citta") nodi[codice] = vicini.reduce((n, a) => n + luoghi[a].partenze, viaTerra(codice));
  }
  for (const l of Object.values(luoghi)) {
    l.importanza = nodi[l.id] ?? Math.max(l.partenze + viaTerra(l.id), ...(venduto[l.id] || []).map((c) => nodi[c] || 0));
  }
  // Il nome della tappa e' la citta': chi atterra a Malpensa e' a Milano. Tra due vale la piu' vicina, quindi BGY e' Bergamo.
  const vicinanza = {};
  for (const c of Object.values(dati.citta || {})) {
    for (const a of c.aeroporti) {
      const km = distanzaKm(luoghi[a], c);
      if (km < (vicinanza[a] ?? Infinity) && !luoghi[a].nome.includes("(")) {
        vicinanza[a] = km;
        luoghi[a].citta = NOMI_ITALIANI[c.nome] || c.nome;
      }
    }
  }
  // Quasi tutto va e torna: chi non lo fa va detto, prima che qualcuno ci costruisca un viaggio.
  const versi = new Set(dati.rotte.filter((x) => x.stato !== "nascosta").map((x) => `aereo ${x.da} ${x.a}`));
  for (const [mezzo, { da: partono }] of Object.entries(terra)) {
    for (const [da, righe] of Object.entries(partono)) righe.forEach((riga) => versi.add(`${mezzo} ${da} ${luogoDi[riga[0]]}`));
  }
  return { dati, mezzi, terra, versi, luoghi, luogoDi, codiceDi, venduto, abitantiAutobus, mete: new Map() };
}

// Gli autobus arrivano in migliaia di paesi: sotto la soglia non si propongono. Gli aeroporti si', perche' da li' si riparte.
function piccola(rete, luogo, mezzo) {
  return mezzo === "autobus" && luogo.tipo === "citta" && luogo.abitanti < rete.abitantiAutobus;
}

// Con quali mezzi di terra si parte da un luogo.
export function terraDa(rete, id) {
  return Object.keys(rete.terra).filter((mezzo) => rete.terra[mezzo].da[id]);
}

// I posti da cui partire da mostrare sulla mappa. `mezzo` vuoto: tutti insieme, ognuno una volta sola.
// Una citta' con piu' mezzi prende il segno del piu' raro: i porti sono pochi, e sotto a un treno sparirebbero.
// I porti si mostrano sempre; di stazioni e fermate solo quelle in citta' sopra la soglia di abitanti.
export function luoghiDiPartenza(rete, mezzo, soglia = 0) {
  return Object.values(rete.luoghi).flatMap((luogo) => {
    const daQui = terraDa(rete, luogo.id);
    const abbastanza = (luogo.abitanti || 0) >= soglia;
    if (mezzo === "aereo") return luogo.partenze ? [{ luogo, mezzo }] : [];
    if (mezzo) return daQui.includes(mezzo) && (mezzo === "traghetto" || abbastanza) ? [{ luogo, mezzo }] : [];
    if (luogo.partenze) return [{ luogo, mezzo: "aereo" }];
    if (daQui.includes("traghetto")) return [{ luogo, mezzo: "traghetto" }];
    return daQui.length && abbastanza ? [{ luogo, mezzo: daQui[0] }] : [];
  });
}

// "treno, autobus e traghetto"
export function elencoMezzi(rete, id) {
  return terraDa(rete, id).join(", ").replace(/, (?=[^,]*$)/, " e ");
}

// Torino e la stazione del suo aeroporto sono due posti diversi: senza dirlo, in lista si leggerebbe "Torino" due volte.
export function nomeFermata(rete, id) {
  const { nome } = rete.luoghi[id];
  return rete.codiceDi[id]?.[0] === "x" ? `${nome} aeroporto` : nome;
}

function meteViaTerra(rete, id, mezzo, righe = rete.terra[mezzo]?.da[id] || []) {
  const { luoghi } = rete;
  return righe.map(([codice, veloce, frequente, km, aziende, , giorniSu28, estiva]) => {
    const luogo = luoghi[rete.luogoDi[codice]];
    const nomi = [...new Set(aziende.map((i) => nomeAzienda(rete.terra[mezzo].file.aziende[i])))];
    return {
      id: luogo.id, mezzo, citta: nomeFermata(rete, luogo.id), paese: luogo.paese, lat: luogo.lat, lon: luogo.lon,
      stato: estiva ? "stagionale" : "attiva", km, durata: frequente, veloce, compagnie: nomi.map((nome) => ({ nome })),
      voliSett: null, giorni: null, periodo: null, stagionaleWiki: false, giorniSu28, abitanti: luogo.abitanti || 0,
      piccola: piccola(rete, luogo, mezzo),
    };
  }).filter((m) => m.id !== id)
    .sort((a, b) => b.abitanti - a.abitanti || (a.durata || Infinity) - (b.durata || Infinity) || a.citta.localeCompare(b.citta, "it"));
}

// Le mete dirette da un luogo preciso, con un mezzo.
export function meteDaLuogo(rete, id, mezzo) {
  const chiave = `${mezzo} ${id}`;
  if (!rete.mete.has(chiave)) {
    rete.mete.set(chiave, (mezzo === "aereo" ? meteDa(rete.dati, id) : meteViaTerra(rete, id, mezzo))
      .map((m) => ({ ...m, soloAndata: !rete.versi.has(`${mezzo} ${m.id} ${id}`) })));
  }
  return rete.mete.get(chiave);
}

function quanteMete(rete, id, mezzo) {
  return mezzo === "aereo" ? rete.luoghi[id].partenze : (rete.terra[mezzo]?.da[id] || []).length;
}

// Tutti gli aeroporti della citta' in cui ci si trova, dovunque si sia atterrati: da Orly anche Charles de Gaulle e Beauvais.
export function aeroportiCitta(rete, id) {
  const citta = rete.dati.citta || {};
  const sue = citta[id] ? [citta[id]] : Object.values(citta).filter((c) => c.aeroporti.includes(id));
  return [...new Set(sue.flatMap((c) => c.aeroporti))].filter((a) => rete.luoghi[a]);
}

// Da dove posso ripartire con un mezzo: il luogo stesso, le citta' o gli aeroporti venduti insieme anche se lontani,
// e quelli entro il raggio. `scelto` e' il punto proposto; gli altri si scelgono dall'elenco.
export function puntiDiPartenza(rete, id, mezzo, raggio = VICINO_KM, proposto = "mete") {
  const qui = rete.luoghi[id];
  const venduti = new Set([...(rete.venduto[id] || []), ...(mezzo === "aereo" ? aeroportiCitta(rete, id) : [])].filter((v) => v !== id));
  const punti = [];
  for (const luogo of Object.values(rete.luoghi)) {
    const mete = quanteMete(rete, luogo.id, mezzo);
    if (!mete) continue;
    const distanza = luogo.id === id ? 0 : distanzaKm(qui, luogo);
    if (luogo.id === id || venduti.has(luogo.id) || (distanza <= raggio && !piccola(rete, luogo, mezzo))) {
      punti.push({ luogo, distanza, mete, venduto: venduti.has(luogo.id) });
    }
  }
  const gruppo = (p) => (p.luogo.id === id ? 0 : p.venduto ? 1 : 2);
  punti.sort((a, b) => gruppo(a) - gruppo(b) || a.distanza - b.distanza);
  // Dalla stazione di un aeroporto partono pochi treni e autobus: si propone la citta', la stazione resta in elenco.
  const stesso = punti.find((p) => p.luogo.id === id);
  const proposti = punti.filter((p) => p.venduto);
  const piuMete = (lista) => lista.reduce((m, p) => (!m || p.mete > m.mete ? p : m), null);
  const terraDaAeroporto = mezzo !== "aereo" && qui.tipo === "aeroporto";
  const piuVicino = punti.reduce((m, p) => (!m || p.distanza < m.distanza ? p : m), null);
  if (proposto === "vicinanza") return { punti, scelto: piuVicino };
  const scelto = (terraDaAeroporto ? null : stesso) || piuMete(proposti) || stesso || piuMete(punti);
  return { punti, scelto };
}

// Perche' da qui non c'e' nulla con questo mezzo. Mai "nessun treno" dove sono i dati a mancare.
export function perCheNulla(rete, id, mezzo, raggio) {
  if (mezzo === "aereo") return `Nessun aeroporto con voli diretti entro ${raggio} km.`;
  const stato = rete.terra[mezzo].file.copertura[rete.luoghi[id].paese];
  if (mezzo === "traghetto") return `Nei nostri dati non ci sono porti con traghetti diretti entro ${raggio} km.`; // molti paesi non hanno il mare
  if (stato === "senza ferrovie") return "Qui non ci sono ferrovie.";
  if (!stato || stato === "assente") return `Dati ${TERRA[mezzo].dei} non disponibili per questo paese.`;
  return `Nei nostri dati non ci sono ${mezzo === "treno" ? "stazioni con treni" : "fermate con autobus"} diretti entro ${raggio} km.`;
}

// I voli da piu' aeroporti della stessa citta', con ogni meta una volta sola. Dove c'e' scelta, `partenze` ha un volo per aeroporto
// e la riga li riassume: il sito dice da dove si parte, ma sceglie chi viaggia.
function unisciPartenze(rete, aeroporti) {
  const perMeta = new Map();
  for (const da of aeroporti) {
    for (const m of meteDaLuogo(rete, da, "aereo")) perMeta.set(m.id, [...(perMeta.get(m.id) || []), { ...m, da }]);
  }
  return [...perMeta.values()].map((tutte) => {
    // Se da un aeroporto si vola adesso, quelli dove e' fermo non cambiano la riga, ma restano tra cui scegliere.
    const attive = tutte.filter((m) => m.stato === "attiva");
    const valide = attive.length ? attive : tutte;
    if (tutte.length === 1) return tutte[0];
    const compagnie = new Map();
    for (const c of valide.flatMap((m) => m.compagnie)) {
      const nota = compagnie.get(c.nome);
      compagnie.set(c.nome, nota ? { ...nota, voli_sett: (nota.voli_sett || 0) + (c.voli_sett || 0) || null } : c);
    }
    const durate = valide.map((m) => m.durata).filter(Boolean);
    return {
      ...valide[0], partenze: tutte, durata: durate.length ? Math.min(...durate) : null,
      compagnie: [...compagnie.values()].sort((a, b) => (b.voli_sett || 0) - (a.voli_sett || 0)),
      voliSett: valide.reduce((n, m) => n + (m.voliSett || 0), 0) || null,
      giorni: valide.reduce((g, m) => (g && m.giorni ? g.map((v, i) => v || m.giorni[i]) : g || m.giorni), null),
      stagionaleWiki: valide.every((m) => m.stagionaleWiki), soloAndata: tutte.every((m) => m.soloAndata),
    };
  });
}

// Tutti i mezzi in una lista sola. Prima cio' che c'e' adesso, poi le citta' piu' collegate; aereo e treno per Roma vicini.
// `ordine`: "importanza", "durata" o "nome". `altri`: gli altri aeroporti da cui si puo' ripartire.
export function meteInsieme(rete, da, escluso, ordine = "importanza", altri = []) {
  const qui = new Set([escluso, ...altri, ...(altri.length ? [da.aereo] : [])]); // da Orly a Charles de Gaulle non si va in volo
  const mete = rete.mezzi.flatMap((mezzo) => (mezzo === "aereo" && altri.length ? unisciPartenze(rete, [da.aereo, ...altri]) : da[mezzo] ? meteDaLuogo(rete, da[mezzo], mezzo) : [])
    .filter((m) => !qui.has(m.id))
    .map((m) => ({
      da: da[mezzo], ...m, chiave: `${mezzo} ${m.id}`,
      // La navetta per l'aeroporto della citta' in cui sono non e' un viaggio: resta, ma in fondo.
      importanza: rete.venduto[da[mezzo]]?.includes(m.id) || stessaCitta(rete.luoghi[da[mezzo]], rete.luoghi[m.id]) ? 0 : rete.luoghi[m.id].importanza,
    })));
  const criterio = {
    importanza: (a, b) => b.importanza - a.importanza,
    durata: (a, b) => (a.durata || Infinity) - (b.durata || Infinity) || 0, // senza durata in fondo
    nome: () => 0,
  }[ordine];
  return mete.sort((a, b) => (a.stato !== "attiva") - (b.stato !== "attiva")
    || criterio(a, b) || a.citta.localeCompare(b.citta, "it") || (a.durata || Infinity) - (b.durata || Infinity));
}

// Il nome della citta' in cui ci si trova, senza l'aeroporto.
export function nomeTappa(luogo) {
  return luogo.citta || luogo.nome;
}

export function trattaDiretta(rete, da, a, mezzo) {
  return meteDaLuogo(rete, da, mezzo).find((m) => m.id === a) || null;
}

// Una tratta gia' nel viaggio si trova anche se quel treno o autobus e' troppo raro per la lista: alzando il minimo non deve sparire.
function trattaNelGiro(rete, da, a, mezzo) {
  const diretta = trattaDiretta(rete, da, a, mezzo);
  if (diretta || !rete.terra[mezzo]) return diretta;
  return meteViaTerra(rete, da, mezzo, rete.terra[mezzo].file.mete[rete.codiceDi[da]] || []).find((m) => m.id === a) || null;
}

// Uno spostamento scritto a mano: noleggio, passaggio, bici. Senza km vale la distanza in linea d'aria; la durata, se manca, resta vuota.
export function spostamentoAMano(da, a, { nome, durata = null, km = null }) {
  const pulito = String(nome || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const positivo = (n) => (Number.isFinite(n) && n > 0 ? Math.round(n) : null);
  return { id: a, mezzo: MANO, da, nome: pulito || "Per conto mio", durata: positivo(durata), km: positivo(km) };
}

function metaAMano(rete, { id, da, nome, durata, km }) {
  const luogo = rete.luoghi[id];
  return {
    id, mezzo: MANO, citta: luogo.nome, paese: luogo.paese, lat: luogo.lat, lon: luogo.lon, stato: "attiva",
    km: km || distanzaKm(rete.luoghi[da], luogo), kmStimati: !km, durata, veloce: null, compagnie: [{ nome }],
    voliSett: null, giorni: null, periodo: null, stagionaleWiki: false, giorniSu28: null,
  };
}

// Tutti i modi diretti per andare da un posto a un altro, anche partendo da un aeroporto o una stazione vicini.
// `vicino`: si parte proprio da li' o dalla sua citta' (Milano per Malpensa), e va proposto per primo.
// `a` puo' essere un altro punto della stessa citta': a Zurigo si va in treno in centro, ma il volo arriva a ZRH.
export function modiDiretti(rete, da, a, raggio = VICINO_KM) {
  const arrivi = [a, ...(rete.venduto[a] || [])].filter((id) => id !== da);
  return rete.mezzi.flatMap((mezzo) => puntiDiPartenza(rete, da, mezzo, raggio).punti
    .flatMap((p) => arrivi.map((id) => ({
      mezzo, da: p.luogo, a: rete.luoghi[id], distanza: p.distanza, vicino: p.luogo.id === da || p.venduto,
      meta: trattaDiretta(rete, p.luogo.id, id, mezzo),
    })))
    .filter((m) => m.meta && !arrivi.includes(m.da.id)));
}

export function trattaDaScegliere(tappe) {
  return tappe.findIndex((t, i) => i > 0 && !t.mezzo);
}

// Toglie una tappa e tiene tutte le altre. Dove si e' aperto un buco la tratta resta da scegliere.
export function togliTappa(tappe, indice) {
  const giro = [];
  for (let i = 0; i < tappe.length; i++) {
    if (i === indice) continue;
    const precedente = giro[giro.length - 1];
    if (precedente && tappe[i].id === precedente.id) continue; // A > B > A senza B: resta una A sola
    const uguale = precedente && tappe[i - 1].id === precedente.id;
    giro.push(uguale ? tappe[i] : { id: tappe[i].id, mezzo: null, da: null });
  }
  return giro;
}

// Le mete che riportano vicino alla partenza, divise tra dentro e fuori dal raggio.
export function trovaRitorni(rete, partenza, mete, raggio) {
  const casa = rete.luoghi[partenza];
  const conDistanza = mete
    .map((m) => ({ ...m, distanza: m.id === partenza ? 0 : distanzaKm(casa, m) }))
    .sort((a, b) => a.distanza - b.distanza || (b.voliSett || 0) - (a.voliSett || 0));
  return { dentro: conDistanza.filter((m) => m.distanza <= raggio), fuori: conDistanza.filter((m) => m.distanza > raggio) };
}

// "A casa" vuol dire la partenza, o un altro punto della stessa citta': partendo da Milano, tornare a Linate e' tornare a casa.
function puntiCasa(rete, partenza) {
  return new Set([partenza, ...(rete.venduto[partenza] || [])]);
}

// I ritorni diretti in gruppi: a casa con ogni mezzo, vicino a casa. `fuori`: oltre il raggio. A casa si torna anche se e' un paesino;
// degli altri posti piccoli in autobus si dice solo quanti sono.
export function gruppiRitorno(rete, partenza, mete, raggio) {
  const casa = puntiCasa(rete, partenza);
  const { dentro, fuori } = trovaRitorni(rete, partenza, mete, raggio);
  const diretti = [...dentro, ...fuori].filter((m) => casa.has(m.id));
  const vicini = dentro.filter((m) => !casa.has(m.id));
  return {
    diretti: Object.fromEntries(rete.mezzi.map((mezzo) => [mezzo, diretti.filter((m) => m.mezzo === mezzo)])),
    vicino: vicini.filter((m) => !m.piccola),
    piccole: vicini.filter((m) => m.piccola).length,
    fuori: fuori.filter((m) => !casa.has(m.id) && !m.piccola),
  };
}

// I collegamenti che finiscono a casa o entro il raggio, raccolti per luogo da cui partono.
function versoCasa(rete, partenza, raggio) {
  const casa = puntiCasa(rete, partenza);
  const qui = rete.luoghi[partenza];
  const arrivi = new Map();
  for (const l of Object.values(rete.luoghi)) {
    const distanza = l.id === partenza ? 0 : distanzaKm(qui, l);
    if (casa.has(l.id) || distanza <= raggio) arrivi.set(l.id, { distanza, aCasa: casa.has(l.id) });
  }
  const partono = new Map();
  const aggiungi = (da, a, mezzo, durata, attiva) => {
    if (!arrivi.has(a) || arrivi.has(da)) return;
    if (!partono.has(da)) partono.set(da, []);
    partono.get(da).push({ da, a, mezzo, durata, attiva, ...arrivi.get(a) });
  };
  for (const r of rete.dati.rotte) if (r.stato !== "nascosta") aggiungi(r.da, r.a, "aereo", r.durata_min, r.stato === "attiva");
  for (const [mezzo, { da: daLuogo }] of Object.entries(rete.terra)) {
    for (const [da, righe] of Object.entries(daLuogo)) {
      for (const [codice, , frequente, , , , , estiva] of righe) {
        const a = rete.luogoDi[codice];
        if (casa.has(a) || !piccola(rete, rete.luoghi[a], mezzo)) aggiungi(da, a, mezzo, frequente, !estiva);
      }
    }
  }
  return { arrivi, partono };
}

// Le mete da cui poi si torna a casa, o entro il raggio, con un altro collegamento diretto: per ogni luogo il ritorno migliore,
// cioe' attivo adesso, proprio fino a casa, poi il piu' comodo. E' una condizione, non un ordine: le mete restano come sono.
export function portanoACasa(rete, { ultima, da, partenza, mete, raggio, vicino = VICINO_KM, altri = [] }) {
  const { arrivi, partono } = versoCasa(rete, partenza, raggio);
  // Ripartire da dove sono gia' sarebbe un ritorno diretto con un giro a vuoto.
  const esclusi = new Set([ultima, ...Object.values(da), ...altri, ...(rete.venduto[ultima] || [])]);
  const origini = [...partono.keys()].filter((id) => !esclusi.has(id)).map((id) => rete.luoghi[id]);
  const meglio = (a, b) => a.fermo - b.fermo || a.lontano - b.lontano || a.costo - b.costo || 0;
  const ritorni = new Map();
  for (const { id: meta } of mete) {
    if (arrivi.has(meta) || esclusi.has(meta) || ritorni.has(meta)) continue;
    const stessaCitta = new Set(rete.venduto[meta] || []);
    let migliore = null;
    for (const origine of origini) {
      // Un grado di latitudine sono 111 km: scartare cosi' i lontani evita milioni di calcoli.
      if (!stessaCitta.has(origine.id) && Math.abs(rete.luoghi[meta].lat - origine.lat) * 111 > vicino + 1) continue;
      const km = origine.id === meta ? 0 : distanzaKm(rete.luoghi[meta], origine);
      if (km > vicino && !stessaCitta.has(origine.id)) continue;
      for (const poi of partono.get(origine.id)) {
        if (km && !stessaCitta.has(origine.id) && piccola(rete, origine, poi.mezzo)) continue;
        const proposta = {
          poi, km, fermo: Number(!poi.attiva), lontano: Number(!poi.aCasa),
          costo: (poi.durata || Infinity) + km, // un chilometro di spostamento pesa come un minuto
        };
        if (!migliore || meglio(proposta, migliore) < 0) migliore = proposta;
      }
    }
    if (!migliore) continue;
    const { poi, km } = migliore;
    ritorni.set(meta, {
      km, distanza: poi.distanza, aCasa: poi.aCasa, poi: { ...trattaDiretta(rete, poi.da, poi.a, poi.mezzo), da: poi.da },
    });
  }
  return ritorni;
}

// Atterrare a Malpensa e ripartire da Milano non e' uno spostamento: in mezzo c'e' la visita a Milano. Da Trieste a Udine si'.
export function stessaCitta(a, b) {
  return a.paese === b.paese && nomeTappa(a) === nomeTappa(b);
}

// Ogni tratta con il suo mezzo, gli spostamenti in mezzo, i totali e quanto si arriva lontano dalla partenza.
export function riepilogoGiro(rete, tappe) {
  const tratte = tappe.slice(1).map((tappa, i) => {
    const prima = rete.luoghi[tappe[i].id];
    if (!tappa.mezzo) return { da: prima, a: rete.luoghi[tappa.id], mezzo: null, meta: null, spostamento: null };
    const da = rete.luoghi[tappa.da];
    return {
      da, a: rete.luoghi[tappa.id], mezzo: tappa.mezzo, meta: tappa.mezzo === MANO ? metaAMano(rete, tappa) : trattaNelGiro(rete, tappa.da, tappa.id, tappa.mezzo),
      spostamento: prima.id === da.id ? null : { da: prima, a: da, km: distanzaKm(prima, da), interno: stessaCitta(prima, da) },
    };
  });
  const [partenza, ultima] = [tappe[0].id, tappe[tappe.length - 1].id].map((id) => rete.luoghi[id]);
  return {
    tratte,
    kmTotali: tratte.reduce((totale, t) => totale + (t.meta?.km || 0), 0),
    minutiTotali: tratte.reduce((totale, t) => totale + (t.meta?.durata || 0), 0),
    durataCompleta: tratte.every((t) => t.meta?.durata),
    viaTerra: tratte.some((t) => t.mezzo && t.mezzo !== "aereo"),
    distanzaFinale: ultima === partenza ? 0 : distanzaKm(partenza, ultima),
  };
}

// In quanti giorni della settimana c'e' una tratta. null se non si sa: una stagionale ferma adesso non ha giorni, e non sono zero.
function giorniASettimana(meta) {
  if (meta.mezzo !== "aereo") return meta.giorniSu28 === null ? null : meta.giorniSu28 >= 26 ? 7 : meta.giorniSu28 / 4;
  return meta.voliSett && meta.giorni ? meta.giorni.filter(Boolean).length : null;
}

// Il viaggio in numeri, oltre ai totali. Cio' che i dati non dicono resta fuori o e' segnato come minimo.
export function statisticheGiro(rete, tappe, ancheInterni = false) {
  const { tratte } = riepilogoGiro(rete, tappe);
  const note = tratte.filter((t) => t.meta);
  const perMezzo = ["aereo", ...Object.keys(TERRA), MANO].map((mezzo) => {
    const sue = tratte.filter((t) => t.mezzo === mezzo);
    return {
      mezzo, tratte: sue.length, viaTerra: mezzo !== "aereo",
      kmTotali: sue.reduce((n, t) => n + (t.meta?.km || 0), 0),
      minutiTotali: sue.reduce((n, t) => n + (t.meta?.durata || 0), 0),
      durataCompleta: sue.every((t) => t.meta?.durata),
    };
  }).filter((m) => m.tratte);

  // Anche i posti da cui si riparte: atterrare a Trieste e prendere il treno a Udine vuol dire passare da Udine.
  const luoghi = [rete.luoghi[tappe[0].id], ...tratte.flatMap((t) => [t.da, t.a])];
  const casa = nomeTappa(luoghi[0]);
  const piuLunga = note.reduce((m, t) => ((t.meta.km || 0) > (m?.meta.km || 0) ? t : m), null);
  const conGiorni = note.map((t) => ({ ...t, giorni: giorniASettimana(t.meta) })).filter((t) => t.giorni !== null && t.giorni < 7);
  const menoFrequente = conGiorni.reduce((m, t) => (!m || t.giorni < m.giorni ? t : m), null);
  const spostamenti = tratte.map((t) => t.spostamento).filter((s) => s && (ancheInterni || !s.interno));
  return {
    perMezzo,
    paesi: [...new Set(luoghi.map((l) => l.paese))],
    citta: [...new Set(luoghi.map(nomeTappa))].filter((nome) => nome !== casa),
    piuLunga,
    menoFrequente,
    // Se all'aeroporto mancano dei giorni nei dati, i voli possono essere piu' di quelli contati.
    frequenzaParziale: menoFrequente?.mezzo === "aereo" && rete.dati.aeroporti[menoFrequente.da.id]?.settimana_completa === false,
    senzaFrequenza: note.filter((t) => t.mezzo !== MANO && giorniASettimana(t.meta) === null).length,
    spostamenti: { quanti: spostamenti.length, km: spostamenti.reduce((n, s) => n + s.km, 0) },
  };
}

function punteggioCitta(richiesta, luogo) {
  const nomi = [luogo.nome, luogo.nomeOriginale].map(normalizza);
  if (nomi.some((n) => n.startsWith(richiesta))) return 1;
  if (nomi.some((n) => n.includes(` ${richiesta}`))) return 3;
  return nomi.some((n) => n.includes(richiesta)) ? 5 : null;
}

// Aeroporti e citta' con treni o autobus, insieme. A parita' vengono prima gli aeroporti, o le citta' se si parte via terra;
// con `mezzo` vuoto, cioe' "Tutti", i posti piu' collegati: cercando "mila" Malpensa prima di Milas.
export function cercaLuoghi(rete, testo, limite = 8, mezzo = "aereo") {
  const richiesta = normalizza(testo);
  if (!richiesta) return [];
  const partenze = Object.fromEntries(Object.values(rete.luoghi).map((l) => [l.id, l.partenze]));
  const aeroporti = cercaAeroporti(rete.dati, testo, partenze, limite).map(({ codice, punteggio }) => ({ luogo: rete.luoghi[codice], punteggio }));
  const citta = Object.values(rete.luoghi).filter((l) => l.tipo === "citta" && !l.salvato) // da un luogo sparito dai dati non si parte
    .map((luogo) => ({ luogo, punteggio: punteggioCitta(richiesta, luogo) }))
    .filter(({ punteggio }) => punteggio !== null)
    .sort((a, b) => a.punteggio - b.punteggio || b.luogo.abitanti - a.luogo.abitanti)
    .slice(0, limite);
  const insieme = mezzo !== "aereo" ? [...citta, ...aeroporti] : [...aeroporti, ...citta];
  const collegati = (a, b) => (mezzo ? 0 : b.luogo.importanza - a.luogo.importanza);
  return insieme.sort((a, b) => a.punteggio - b.punteggio || collegati(a, b)).slice(0, limite).map(({ luogo }) => luogo);
}

// "MXP · Milano Malpensa" per un aeroporto, "Milano" per una citta'.
export function testoLuogo(luogo) {
  return luogo.tipo === "aeroporto" ? `${luogo.id} · ${luogo.nome}` : luogo.nome;
}

// Tra dove arrivo e dove riparto c'e' della strada: il sito non sa come si fa, ma lo dice.
export function testoSpostamento({ da, a, km }, mezzo, prima = false) {
  const inizio = prima ? `Parti da ${testoLuogo(da)}` : `Arrivi a ${testoLuogo(da)}`;
  return `${inizio}, ${TERRA[mezzo]?.uno || "l'aereo"} parte da ${testoLuogo(a)}: ${km} km da fare per conto tuo.`;
}

// Gli aerei vanno ad arco, i treni dritti, gli autobus appena curvi dall'altra parte e i traghetti meno curvi degli aerei: cosi' non si coprono.
export function puntiTratta(da, a, mezzo) {
  if (mezzo === "autobus") return puntiArco(da, a, 12, -0.06);
  if (mezzo === "traghetto") return puntiArco(da, a, 12, 0.07);
  return mezzo === "treno" || mezzo === MANO ? [[da.lat, da.lon], [a.lat, a.lon]] : puntiArco(da, a);
}

// Quanto spesso passa: "34 voli/sett" o "3 giorni/sett". Gli altri si contano a giorni. Vuoto se non si sa, mai zero.
export function testoFrequenza(meta) {
  if (meta.mezzo === "aereo") return meta.voliSett ? `${meta.voliSett} ${meta.voliSett === 1 ? "volo" : "voli"}/sett` : "";
  if (meta.giorniSu28 === null) return "";
  const giorni = meta.giorniSu28 >= 26 ? 7 : Math.min(6, Math.round(meta.giorniSu28 / 4));
  return giorni === 1 ? "1 giorno/sett" : `${giorni} giorni/sett`;
}

// Il treno o autobus piu' veloce, da dire solo se differisce di oltre mezz'ora da quelli piu' frequenti.
export function veloceDaDire(meta) {
  return meta.mezzo !== "aereo" && meta.veloce && meta.durata - meta.veloce > 30 ? meta.veloce : null;
}
