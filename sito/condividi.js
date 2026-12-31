// Il viaggio a parole: le stesse righe per l'itinerario del sito, per l'immagine e per il testo da mandare. Senza pagina.
import { nomePaese, normalizza, testoDurata, testoGiorni, testoKm, testoStato, testoTotale, testoTratte } from "./logica.js";
import { MANO, nomeFermata, nomeTappa, testoFrequenza, veloceDaDire } from "./rete.js";

// Cambia quando cambia il nome del progetto. E' fisso: dal PC, con Apri_Sito.bat, l'indirizzo della pagina non servirebbe a nessuno.
export const INDIRIZZO = "dedavi97.github.io/Dove_Volo";

export function testoCompagnie(meta) {
  if (!meta.compagnie.length) return "Compagnia non indicata";
  return meta.compagnie.map((c) => (c.voli_sett ? `${c.nome} ${c.voli_sett}` : c.nome)).join(" · ");
}

// "Milano" e poi "Malpensa MXP": il nome della citta' non si ripete.
export function descriviTappa(luogo) {
  const citta = nomeTappa(luogo);
  if (luogo.tipo !== "aeroporto") return { citta, dove: "", codice: "" };
  return { citta, dove: luogo.nome.startsWith(citta) ? luogo.nome.slice(citta.length).trim() : luogo.nome, codice: luogo.id };
}

export function descriviTratta(rete, { da, a, mezzo, meta }) {
  if (!mezzo) return { mezzo, tempi: "Tratta da scegliere", avvertenza: "", dettagli: "", giorni: null };
  if (!meta) return { mezzo, tempi: "Questa tratta non è più nei dati.", avvertenza: "", dettagli: "", giorni: null, sparita: true };
  const viaTerra = mezzo !== "aereo";
  const aMano = mezzo === MANO;
  const circa = viaTerra ? "circa " : "";
  const durata = testoDurata(meta.durata);
  const veloce = veloceDaDire(meta);
  return {
    mezzo,
    tempi: aMano
      ? [meta.compagnie[0].nome, durata, `${meta.kmStimati ? "circa " : ""}${testoKm(meta.km)}`].filter(Boolean).join(" · ")
      : `${durata ? circa + durata : "durata non nota"} · ${meta.km ? circa + testoKm(meta.km) : "km non noti"}`,
    avvertenza: testoStato(meta), // si vede sempre
    dettagli: [
      viaTerra ? `${nomeFermata(rete, da.id)} > ${nomeFermata(rete, a.id)}` : `${da.id} > ${a.id}`,
      aMano ? "scritto da te" : testoCompagnie(meta), testoFrequenza(meta),
      aMano && meta.kmStimati ? "distanza in linea d'aria" : "", aMano && !durata ? "durata non indicata" : "",
      veloce ? `il più veloce ${testoDurata(veloce)}` : "",
    ].filter(Boolean).join(" · "),
    giorni: meta.giorni,
  };
}

// Tutto il viaggio in ordine: tappe, tratte e gli spostamenti che `daSegnare` dice di mostrare.
export function righeViaggio(rete, tappe, tratte, daSegnare) {
  const perAltri = (tratta) => ({ ...tratta, dettagli: tratta.dettagli.replace("scritto da te", "scritto a mano") });
  return tappe.flatMap(({ id }, i) => {
    const tappa = { tipo: "tappa", ...descriviTappa(rete.luoghi[id]) };
    if (!i) return [tappa];
    const tratta = tratte[i - 1];
    const { spostamento, mezzo } = tratta;
    const cammino = spostamento && daSegnare(spostamento.da, spostamento.a)
      ? [{ tipo: "spostamento", km: spostamento.km, fino: mezzo === "aereo" ? spostamento.a.id : nomeFermata(rete, spostamento.a.id) }] : [];
    return [...cammino, { tipo: "tratta", ...perAltri(descriviTratta(rete, tratta)) }, tappa];
  });
}

// Il viaggio in numeri, a righe: { mezzo, nome, testo }. `mezzo` dice quale segno disegnare accanto, "piedi" per gli spostamenti.
export function righeStatistiche(s, quanteTappe) {
  const percorso = ({ da, a }) => `${nomeTappa(da)} > ${nomeTappa(a)}`;
  const nomi = { aereo: "Aereo", treno: "Treno", autobus: "Autobus", traghetto: "Traghetto", [MANO]: "Per conto proprio" };
  const righe = s.perMezzo.length < 2 ? [] : s.perMezzo.map((m) => ( // con un mezzo solo sarebbero i totali ripetuti
    { mezzo: m.mezzo, nome: nomi[m.mezzo], testo: `${testoTratte(m.tratte)} · ${testoTotale(m)}` }));
  const aggiungi = (nome, testo, mezzo = null) => righe.push({ mezzo, nome, testo });
  aggiungi(s.paesi.length === 1 ? "1 paese" : `${s.paesi.length} paesi`, s.paesi.map(nomePaese).join(", "));
  if (s.citta.length) aggiungi(s.citta.length === 1 ? "1 città" : `${s.citta.length} città`, `${s.citta.join(", ")}, oltre alla partenza`);
  if (s.piuLunga && quanteTappe > 2) aggiungi("Tratta più lunga", `${percorso(s.piuLunga)}, ${testoKm(s.piuLunga.meta.km)}`);
  if (s.menoFrequente) {
    aggiungi("Tratta più rara", `${percorso(s.menoFrequente)}, ${testoFrequenza(s.menoFrequente.meta)}${s.frequenzaParziale ? " o più: mancano dei giorni nei dati" : ""}`);
  }
  if (s.senzaFrequenza) aggiungi("Frequenza non nota", `${testoTratte(s.senzaFrequenza)}: controlla bene i giorni prima di partire`);
  if (s.spostamenti.quanti) aggiungi("Spostamenti", `${s.spostamenti.quanti}, in tutto ${testoKm(s.spostamenti.km)}`, "piedi");
  return righe;
}

// Una lista lunga si divide in piu' immagini: le app di messaggi rimpiccioliscono quelle troppo alte e non si leggerebbe niente.
// Si taglia solo su una tappa, che si ripete in cima all'immagine dopo. `misura(righe, prima, ultima)` dice quanto sarebbe alta un'immagine.
export function dividiRighe(righe, misura, massimo) {
  const tappe = righe.flatMap((r, i) => (r.tipo === "tappa" ? [i] : []));
  const fine = tappe.length - 1;
  const dividi = (limite) => {
    const parti = [];
    for (let da = 0; da < fine;) {
      const fetta = (a) => righe.slice(tappe[da], tappe[a] + 1);
      let a = da + 1; // almeno una tratta, anche se e' troppo alta
      while (a < fine && misura(fetta(a + 1), da === 0, a + 1 === fine) <= limite) a += 1;
      parti.push(fetta(a));
      da = a;
    }
    return parti;
  };
  let parti = dividi(massimo);
  // A parita' di immagini si fanno alte uguali, invece di lasciare l'ultima quasi vuota.
  for (let limite = massimo - 40; parti.length > 1 && limite > 0; limite -= 40) {
    const prova = dividi(limite);
    if (prova.length > parti.length) break;
    parti = prova;
  }
  return parti;
}

const NOMI_MEZZI = { aereo: "in aereo", treno: "in treno", autobus: "in autobus", traghetto: "in traghetto", [MANO]: "per conto proprio" };
export const AVVISO = "Controlla ogni tratta prima di prenotare: i dati possono contenere errori.";

// Il viaggio come messaggio: si legge anche dove le immagini non arrivano.
export function testoViaggio({ titolo, righe, totale, fine, indirizzo = INDIRIZZO }) {
  const testo = [titolo, ""];
  let prima = "";
  let tratta = null;
  let numero = 0;
  for (const riga of righe) {
    if (riga.tipo === "spostamento") testo.push(`   (${riga.km} km per conto proprio fino a ${riga.fino})`);
    if (riga.tipo === "tratta") tratta = riga;
    if (riga.tipo !== "tappa") continue;
    if (tratta) {
      numero += 1;
      testo.push(`${numero}. ${prima} > ${riga.citta}, ${NOMI_MEZZI[tratta.mezzo]}`);
      testo.push(`   ${tratta.tempi}`);
      if (tratta.dettagli) testo.push(`   ${tratta.dettagli}`);
      if (tratta.giorni) testo.push(`   ${testoGiorni(tratta.giorni)}`);
      if (tratta.avvertenza) testo.push(`   Attenzione: ${tratta.avvertenza}`);
    }
    prima = riga.citta;
  }
  return [...testo, "", totale, fine, "", AVVISO, `Dove Volo · https://${indirizzo}/`].join("\n");
}

// "dove-volo-torino-bucarest-torino.png"; con la coda "dove-volo-torino-bucarest-torino-lista-1-di-3.png"
export function nomeFile(titolo, coda = "") {
  const pulito = normalizza(titolo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
  return `dove-volo-${pulito || "viaggio"}${coda && `-${coda}`}.png`;
}
