// Il viaggio a parole: le stesse righe per l'itinerario del sito, per l'immagine e per il testo da mandare. Senza pagina.
import { normalizza, testoDurata, testoGiorni, testoKm, testoStato } from "./logica.js";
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

// "dove-volo-torino-bucarest-torino.png"
export function nomeFile(titolo) {
  const pulito = normalizza(titolo).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60).replace(/-$/, "");
  return `dove-volo-${pulito || "viaggio"}.png`;
}
