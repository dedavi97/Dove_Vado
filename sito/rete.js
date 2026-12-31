// Aerei e treni insieme: i luoghi, da dove si riparte, le mete, il giro. Senza mappa e senza pagina.
//
// Un luogo e' un aeroporto (codice IATA) o una citta' con treni (codice del file dei treni). Una tappa del giro e'
//   { id: dove arrivo, mezzo: "aereo" | "treno" | null, da: da dove parto per arrivarci }
// La partenza ha mezzo null. Se ce l'ha una tappa successiva, la tratta e' da scegliere: il sito non la inventa mai.
// `da` puo' essere diverso dalla tappa prima: atterro a Malpensa e prendo il treno a Milano. In mezzo c'e' uno spostamento.
import { cercaAeroporti, contaPartenze, distanzaKm, meteDa, NOMI_ITALIANI, nomeCitta, nomePaese, normalizza, puntiArco } from "./logica.js";

export const TIPO_TRENI = "dove_volo_treni";
export const VERSIONE_TRENI = 1;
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
};

// "DB Regio AG Nordost" e "DB Regio AG Bayern" sono la stessa azienda, e le sigle societarie non servono a nessuno.
function nomeAzienda(nome) {
  return NOMI_AZIENDE[nome] || nome.replace(/^(DB Regio) AG.*/, "$1").replace(/( Management)? (GmbH|AG|AB|A\/S|Zrt\.)( DLB)?$/, "");
}

// Restituisce null se il file manca o non va: il sito funziona solo con gli aerei.
export function controllaTreni(treni) {
  const valido = treni && treni.tipo === TIPO_TRENI && treni.versione_formato === VERSIONE_TRENI
    && treni.citta && treni.mete && treni.aziende && treni.fonti && treni.copertura;
  return valido ? treni : null;
}

export function creaRete(dati, treni = null, minimoGiorni = MINIMO_GIORNI) {
  const partenze = contaPartenze(dati);
  const luoghi = {};
  for (const [id, a] of Object.entries(dati.aeroporti)) {
    luoghi[id] = { id, tipo: "aeroporto", nome: nomeCitta(a, id), paese: a.paese, lat: a.lat, lon: a.lon, partenze: partenze[id] || 0 };
  }
  // La stazione di un aeroporto e' lo stesso luogo dell'aeroporto: "xCDG" diventa CDG, "aKIR" diventa KIR.
  const luogoDi = {};
  const trenoDi = {};
  const perNome = {};
  for (const [codice, c] of Object.entries(treni?.citta || {})) {
    const iata = c.aeroporto || (codice[0] === "a" ? codice.slice(1) : null);
    const id = iata && luoghi[iata] ? iata : codice;
    luogoDi[codice] = id;
    trenoDi[id] = codice;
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
  const treniDa = {};
  for (const [codice, righe] of Object.entries(treni?.mete || {})) {
    const regolari = righe.filter((riga) => riga[6] >= minimoGiorni);
    if (regolari.length) treniDa[luogoDi[codice]] = regolari;
  }
  // Quanto e' grande una citta' come nodo: voli e treni insieme. Mette Parigi prima di un paesino, e Fiumicino accanto a Roma.
  const nodi = {};
  for (const [codice, vicini] of Object.entries(venduto)) {
    if (luoghi[codice].tipo === "citta") nodi[codice] = vicini.reduce((n, a) => n + luoghi[a].partenze, (treniDa[codice] || []).length);
  }
  for (const l of Object.values(luoghi)) {
    l.importanza = nodi[l.id] ?? Math.max(l.partenze + (treniDa[l.id] || []).length, ...(venduto[l.id] || []).map((c) => nodi[c] || 0));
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
  for (const [da, righe] of Object.entries(treniDa)) righe.forEach((riga) => versi.add(`treno ${da} ${luogoDi[riga[0]]}`));
  return { dati, treni, treniDa, versi, luoghi, luogoDi, trenoDi, venduto, mete: new Map() };
}

// Torino e la stazione del suo aeroporto sono due posti diversi: senza dirlo, in lista si leggerebbe "Torino" due volte.
export function nomeFermata(rete, id) {
  const { nome } = rete.luoghi[id];
  return rete.trenoDi[id]?.[0] === "x" ? `${nome}, aeroporto` : nome;
}

function meteInTreno(rete, id, righe = rete.treniDa[id] || []) {
  const { treni, luoghi } = rete;
  return righe.map(([codice, veloce, frequente, km, aziende, , giorniSu28]) => {
    const luogo = luoghi[rete.luogoDi[codice]];
    const nomi = [...new Set(aziende.map((i) => nomeAzienda(treni.aziende[i])))];
    return {
      id: luogo.id, mezzo: "treno", citta: nomeFermata(rete, luogo.id), paese: luogo.paese, lat: luogo.lat, lon: luogo.lon,
      stato: "attiva", km, durata: frequente, veloce, compagnie: nomi.map((nome) => ({ nome })),
      voliSett: null, giorni: null, periodo: null, stagionaleWiki: false, giorniSu28, abitanti: luogo.abitanti || 0,
    };
  }).filter((m) => m.id !== id)
    .sort((a, b) => b.abitanti - a.abitanti || (a.durata || Infinity) - (b.durata || Infinity) || a.citta.localeCompare(b.citta, "it"));
}

// Le mete dirette da un luogo preciso, con un mezzo.
export function meteDaLuogo(rete, id, mezzo) {
  const chiave = `${mezzo} ${id}`;
  if (!rete.mete.has(chiave)) {
    rete.mete.set(chiave, (mezzo === "treno" ? meteInTreno(rete, id) : meteDa(rete.dati, id))
      .map((m) => ({ ...m, soloAndata: !rete.versi.has(`${mezzo} ${m.id} ${id}`) })));
  }
  return rete.mete.get(chiave);
}

function quanteMete(rete, id, mezzo) {
  return mezzo === "treno" ? (rete.treniDa[id] || []).length : rete.luoghi[id].partenze;
}

// Da dove posso ripartire con un mezzo: il luogo stesso, le citta' o gli aeroporti venduti insieme anche se lontani,
// e quelli entro il raggio. `scelto` e' il punto proposto; gli altri si scelgono dall'elenco.
export function puntiDiPartenza(rete, id, mezzo, raggio = VICINO_KM, proposto = "mete") {
  const qui = rete.luoghi[id];
  const venduti = new Set(rete.venduto[id] || []);
  const punti = [];
  for (const luogo of Object.values(rete.luoghi)) {
    const mete = quanteMete(rete, luogo.id, mezzo);
    if (!mete) continue;
    const distanza = luogo.id === id ? 0 : distanzaKm(qui, luogo);
    if (luogo.id === id || venduti.has(luogo.id) || distanza <= raggio) {
      punti.push({ luogo, distanza, mete, venduto: venduti.has(luogo.id) });
    }
  }
  const gruppo = (p) => (p.luogo.id === id ? 0 : p.venduto ? 1 : 2);
  punti.sort((a, b) => gruppo(a) - gruppo(b) || a.distanza - b.distanza);
  // Dalla stazione di un aeroporto partono pochi treni: si propone la citta', la stazione resta in elenco.
  const stesso = punti.find((p) => p.luogo.id === id);
  const proposti = punti.filter((p) => p.venduto);
  const piuMete = (lista) => lista.reduce((m, p) => (!m || p.mete > m.mete ? p : m), null);
  const treniDaAeroporto = mezzo === "treno" && qui.tipo === "aeroporto";
  const piuVicino = punti.reduce((m, p) => (!m || p.distanza < m.distanza ? p : m), null);
  if (proposto === "vicinanza") return { punti, scelto: piuVicino };
  const scelto = (treniDaAeroporto ? null : stesso) || piuMete(proposti) || stesso || piuMete(punti);
  return { punti, scelto };
}

// Perche' da qui non c'e' nulla con questo mezzo. Mai "nessun treno" dove sono i dati a mancare.
export function perCheNulla(rete, id, mezzo, raggio) {
  if (mezzo === "aereo") return `Nessun aeroporto con voli diretti entro ${raggio} km.`;
  const stato = rete.treni.copertura[rete.luoghi[id].paese];
  if (stato === "senza ferrovie") return "Qui non ci sono ferrovie.";
  if (!stato || stato === "assente") return "Dati dei treni non disponibili per questo paese.";
  return `Nei nostri dati non ci sono stazioni con treni diretti entro ${raggio} km.`;
}

// Aerei e treni in una lista sola. Prima cio' che c'e' adesso, poi le citta' piu' collegate; aereo e treno per Roma vicini.
// `ordine`: "importanza", "durata" o "nome".
export function meteInsieme(rete, da, escluso, ordine = "importanza") {
  const mete = ["aereo", "treno"].flatMap((mezzo) => (da[mezzo] ? meteDaLuogo(rete, da[mezzo], mezzo) : [])
    .filter((m) => m.id !== escluso)
    .map((m) => ({ ...m, da: da[mezzo], chiave: `${mezzo} ${m.id}`, importanza: rete.luoghi[m.id].importanza })));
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

// Una tratta gia' nel viaggio si trova anche se quel treno e' troppo raro per la lista: alzando il minimo non deve sparire.
function trattaNelGiro(rete, da, a, mezzo) {
  const diretta = trattaDiretta(rete, da, a, mezzo);
  if (diretta || mezzo !== "treno") return diretta;
  return meteInTreno(rete, da, rete.treni?.mete[rete.trenoDi[da]] || []).find((m) => m.id === a) || null;
}

// Tutti i modi diretti per andare da un posto a un altro, anche partendo da un aeroporto o una stazione vicini.
// `vicino`: si parte proprio da li' o dalla sua citta' (Milano per Malpensa), e va proposto per primo.
// `a` puo' essere un altro punto della stessa citta': a Zurigo si va in treno in centro, ma il volo arriva a ZRH.
export function modiDiretti(rete, da, a, raggio = VICINO_KM) {
  const arrivi = [a, ...(rete.venduto[a] || [])].filter((id) => id !== da);
  return ["aereo", "treno"].flatMap((mezzo) => puntiDiPartenza(rete, da, mezzo, raggio).punti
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

// I ritorni diretti in gruppi: in aereo a casa, in treno a casa, vicino a casa. `fuori`: oltre il raggio.
export function gruppiRitorno(rete, partenza, mete, raggio) {
  const casa = puntiCasa(rete, partenza);
  const { dentro, fuori } = trovaRitorni(rete, partenza, mete, raggio);
  const diretti = [...dentro, ...fuori].filter((m) => casa.has(m.id));
  return {
    aereo: diretti.filter((m) => m.mezzo === "aereo"),
    treno: diretti.filter((m) => m.mezzo === "treno"),
    vicino: dentro.filter((m) => !casa.has(m.id)),
    fuori: fuori.filter((m) => !casa.has(m.id)),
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
  for (const [da, righe] of Object.entries(rete.treniDa)) {
    for (const [codice, , frequente] of righe) aggiungi(da, rete.luogoDi[codice], "treno", frequente, true);
  }
  return { arrivi, partono };
}

// I ritorni con una tappa in mezzo: `prima` porta in un posto da cui `poi` porta a casa o vicino, tutti e due diretti.
// Per ogni posto resta il modo migliore: attivo adesso, fino a casa, poi il piu' breve. Gli orari non si confrontano.
export function ritorniConTappa(rete, { ultima, da, partenza, mete, raggio, vicino = VICINO_KM, mezzo = "" }) {
  const { arrivi, partono } = versoCasa(rete, partenza, raggio);
  // Ripartire da dove sono gia' sarebbe un ritorno diretto con un giro a vuoto.
  const esclusi = new Set([ultima, da.aereo, da.treno, ...(rete.venduto[ultima] || [])]);
  const origini = [...partono.keys()].filter((id) => !esclusi.has(id)).map((id) => rete.luoghi[id]);
  const migliori = new Map();
  const meglio = (a, b) => a.fermo - b.fermo || a.lontano - b.lontano || a.costo - b.costo || 0;
  const vicini = new Map();
  for (const prima of mete) {
    if (arrivi.has(prima.id) || esclusi.has(prima.id) || (mezzo && prima.mezzo !== mezzo)) continue;
    if (!vicini.has(prima.id)) {
      const stessaCitta = new Set(rete.venduto[prima.id] || []);
      vicini.set(prima.id, origini.map((o) => ({ id: o.id, km: o.id === prima.id ? 0 : distanzaKm(prima, o) }))
        .filter((o) => o.km <= vicino || stessaCitta.has(o.id)));
    }
    for (const { id, km } of vicini.get(prima.id)) {
      for (const poi of partono.get(id)) {
        if (mezzo && poi.mezzo !== mezzo) continue;
        const minuti = prima.durata && poi.durata ? prima.durata + poi.durata : null;
        const proposta = {
          prima, poi, km, minuti,
          fermo: Number(prima.stato !== "attiva" || !poi.attiva),
          lontano: Number(!poi.aCasa),
          costo: (minuti ?? Infinity) + km, // un chilometro di spostamento pesa come un minuto
        };
        const attuale = migliori.get(prima.id);
        if (!attuale || meglio(proposta, attuale) < 0) migliori.set(prima.id, proposta);
      }
    }
  }
  return [...migliori.values()].sort(meglio).map(({ prima, poi, km, minuti }) => ({
    chiave: `via ${prima.id}`, prima, km, minuti, distanza: poi.distanza, aCasa: poi.aCasa,
    poi: { ...trattaDiretta(rete, poi.da, poi.a, poi.mezzo), da: poi.da },
  }));
}

// Londra ha sei aeroporti: in lista basta il ritorno migliore per ogni citta'.
export function unaPerCitta(rete, ritorni) {
  const viste = new Set();
  return ritorni.filter(({ prima }) => {
    const citta = `${nomeTappa(rete.luoghi[prima.id])} ${prima.paese}`;
    return !viste.has(citta) && viste.add(citta);
  });
}

// Ogni tratta con il suo mezzo, gli spostamenti in mezzo, i totali e quanto si arriva lontano dalla partenza.
export function riepilogoGiro(rete, tappe) {
  const tratte = tappe.slice(1).map((tappa, i) => {
    const prima = rete.luoghi[tappe[i].id];
    if (!tappa.mezzo) return { da: prima, a: rete.luoghi[tappa.id], mezzo: null, meta: null, spostamento: null };
    const da = rete.luoghi[tappa.da];
    return {
      da, a: rete.luoghi[tappa.id], mezzo: tappa.mezzo, meta: trattaNelGiro(rete, tappa.da, tappa.id, tappa.mezzo),
      spostamento: prima.id === da.id ? null : { da: prima, a: da, km: distanzaKm(prima, da) },
    };
  });
  const [partenza, ultima] = [tappe[0].id, tappe[tappe.length - 1].id].map((id) => rete.luoghi[id]);
  return {
    tratte,
    kmTotali: tratte.reduce((totale, t) => totale + (t.meta?.km || 0), 0),
    minutiTotali: tratte.reduce((totale, t) => totale + (t.meta?.durata || 0), 0),
    durataCompleta: tratte.every((t) => t.meta?.durata),
    conTreni: tratte.some((t) => t.mezzo === "treno"),
    distanzaFinale: ultima === partenza ? 0 : distanzaKm(partenza, ultima),
  };
}

// In quanti giorni della settimana c'e' una tratta. null se non si sa: una stagionale ferma adesso non ha giorni, e non sono zero.
function giorniASettimana(meta) {
  if (meta.mezzo === "treno") return meta.giorniSu28 >= 26 ? 7 : meta.giorniSu28 / 4;
  return meta.voliSett && meta.giorni ? meta.giorni.filter(Boolean).length : null;
}

// Il viaggio in numeri, oltre ai totali. Cio' che i dati non dicono resta fuori o e' segnato come minimo.
export function statisticheGiro(rete, tappe) {
  const { tratte } = riepilogoGiro(rete, tappe);
  const note = tratte.filter((t) => t.meta);
  const perMezzo = ["aereo", "treno"].map((mezzo) => {
    const sue = tratte.filter((t) => t.mezzo === mezzo);
    return {
      mezzo, tratte: sue.length, conTreni: mezzo === "treno",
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
  const spostamenti = tratte.map((t) => t.spostamento).filter(Boolean);
  return {
    perMezzo,
    paesi: [...new Set(luoghi.map((l) => l.paese))],
    citta: [...new Set(luoghi.map(nomeTappa))].filter((nome) => nome !== casa),
    piuLunga,
    menoFrequente,
    // Se all'aeroporto mancano dei giorni nei dati, i voli possono essere piu' di quelli contati.
    frequenzaParziale: menoFrequente?.mezzo === "aereo" && rete.dati.aeroporti[menoFrequente.da.id]?.settimana_completa === false,
    senzaFrequenza: note.filter((t) => giorniASettimana(t.meta) === null).length,
    spostamenti: { quanti: spostamenti.length, km: spostamenti.reduce((n, s) => n + s.km, 0) },
  };
}

function punteggioCitta(richiesta, luogo) {
  const nomi = [luogo.nome, luogo.nomeOriginale].map(normalizza);
  if (nomi.some((n) => n.startsWith(richiesta))) return 1;
  if (nomi.some((n) => n.includes(` ${richiesta}`))) return 3;
  return nomi.some((n) => n.includes(richiesta)) ? 5 : null;
}

// Aeroporti e citta' con treni, insieme. A parita' vengono prima gli aeroporti, o le citta' se si parte in treno.
export function cercaLuoghi(rete, testo, limite = 8, primaCitta = false) {
  const richiesta = normalizza(testo);
  if (!richiesta) return [];
  const partenze = Object.fromEntries(Object.values(rete.luoghi).map((l) => [l.id, l.partenze]));
  const aeroporti = cercaAeroporti(rete.dati, testo, partenze, limite).map(({ codice, punteggio }) => ({ luogo: rete.luoghi[codice], punteggio }));
  const citta = Object.values(rete.luoghi).filter((l) => l.tipo === "citta")
    .map((luogo) => ({ luogo, punteggio: punteggioCitta(richiesta, luogo) }))
    .filter(({ punteggio }) => punteggio !== null)
    .sort((a, b) => a.punteggio - b.punteggio || b.luogo.abitanti - a.luogo.abitanti)
    .slice(0, limite);
  const insieme = primaCitta ? [...citta, ...aeroporti] : [...aeroporti, ...citta];
  return insieme.sort((a, b) => a.punteggio - b.punteggio).slice(0, limite).map(({ luogo }) => luogo);
}

// "MXP · Milano Malpensa" per un aeroporto, "Milano" per una citta'.
export function testoLuogo(luogo) {
  return luogo.tipo === "aeroporto" ? `${luogo.id} · ${luogo.nome}` : luogo.nome;
}

// Tra dove arrivo e dove riparto c'e' della strada: il sito non sa come si fa, ma lo dice.
export function testoSpostamento({ da, a, km }, mezzo, prima = false) {
  const inizio = prima ? `Parti da ${testoLuogo(da)}` : `Arrivi a ${testoLuogo(da)}`;
  return `${inizio}, ${mezzo === "treno" ? "il treno" : "l'aereo"} parte da ${testoLuogo(a)}: ${km} km da fare per conto tuo.`;
}

// Gli aerei vanno ad arco, i treni dritti: si distinguono anche senza colori.
export function puntiTratta(da, a, mezzo) {
  return mezzo === "treno" ? [[da.lat, da.lon], [a.lat, a.lon]] : puntiArco(da, a);
}

// Quanto spesso passa, per tutti e due i mezzi: "34 voli/sett" o "3 giorni/sett". I treni si contano a giorni.
export function testoFrequenza(meta) {
  if (meta.mezzo !== "treno") return meta.voliSett ? `${meta.voliSett} ${meta.voliSett === 1 ? "volo" : "voli"}/sett` : "";
  const giorni = meta.giorniSu28 >= 26 ? 7 : Math.min(6, Math.round(meta.giorniSu28 / 4));
  return giorni === 1 ? "1 giorno/sett" : `${giorni} giorni/sett`;
}

// Il treno piu' veloce, da dire solo se differisce di oltre mezz'ora da quelli piu' frequenti.
export function veloceDaDire(meta) {
  return meta.mezzo === "treno" && meta.veloce && meta.durata - meta.veloce > 30 ? meta.veloce : null;
}
