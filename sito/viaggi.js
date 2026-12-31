// I viaggi salvati nel browser. Senza pagina: chi chiama passa la memoria, che puo' mancare o dare errore.
//
// Con ogni viaggio si salvano anche i suoi luoghi (nome, paese, coordinate): se un aggiornamento dei dati ne toglie uno, il viaggio si apre lo stesso.
import { MANO, riepilogoGiro, TERRA } from "./rete.js";

const CHIAVE = "dove_volo_viaggi";
const VERSIONE = 1;
const MEZZI = ["aereo", ...Object.keys(TERRA), MANO];
const FASI = ["tappe", "ritorno", "chiuso"];
const NOME_MASSIMO = 60;

const testo = (valore) => typeof valore === "string" && valore.length > 0;

function valido(v) {
  if (!v || !testo(v.id) || !testo(v.nome) || !FASI.includes(v.fase) || !Array.isArray(v.tappe) || v.tappe.length < 2 || !v.luoghi) return false;
  const noto = (id) => testo(id) && Object.hasOwn(v.luoghi, id) && testo(v.luoghi[id]?.nome) && Number.isFinite(v.luoghi[id].lat) && Number.isFinite(v.luoghi[id].lon);
  return v.tappe.every((t, i) => t && noto(t.id) && (t.mezzo === null || (i > 0 && MEZZI.includes(t.mezzo) && noto(t.da))));
}

function scrivi(memoria, viaggi) {
  try {
    memoria.setItem(CHIAVE, JSON.stringify({ versione: VERSIONE, viaggi }));
    return true;
  } catch {
    return false;
  }
}

// Dal piu' recente. Un viaggio rovinato si salta, gli altri restano.
export function leggiViaggi(memoria) {
  try {
    const letto = JSON.parse(memoria.getItem(CHIAVE));
    return letto?.versione === VERSIONE && Array.isArray(letto.viaggi) ? letto.viaggi.filter(valido) : [];
  } catch {
    return [];
  }
}

// Prima di scrivere si rilegge: un'altra scheda aperta puo' aver salvato nel frattempo. Restituisce il viaggio, o null se non si e' potuto salvare.
export function salvaViaggio(memoria, rete, { id, nome, tappe, fase, ritornoAggiunto, raggio }) {
  const usati = new Set(tappe.flatMap((t) => [t.id, t.da]).filter(Boolean));
  const luoghi = Object.fromEntries([...usati].map((codice) => {
    const { tipo, nome: nomeLuogo, citta, paese, lat, lon, abitanti } = rete.luoghi[codice];
    return [codice, { tipo, nome: nomeLuogo, citta, paese, lat, lon, abitanti }];
  }));
  const viaggio = {
    id: id || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`,
    nome: pulisciNome(nome) || "Viaggio senza nome", tappe, fase, ritornoAggiunto: Boolean(ritornoAggiunto), raggio, luoghi,
  };
  const altri = leggiViaggi(memoria).filter((v) => v.id !== viaggio.id);
  return scrivi(memoria, [viaggio, ...altri]) ? viaggio : null;
}

export function togliViaggio(memoria, id) {
  return scrivi(memoria, leggiViaggi(memoria).filter((v) => v.id !== id));
}

// Per chi l'ha tolto per sbaglio: torna al suo posto.
export function rimettiViaggio(memoria, viaggio, posizione) {
  const viaggi = leggiViaggi(memoria).filter((v) => v.id !== viaggio.id);
  viaggi.splice(posizione, 0, viaggio);
  return scrivi(memoria, viaggi);
}

export function pulisciNome(nome) {
  return String(nome || "").trim().replace(/\s+/g, " ").slice(0, NOME_MASSIMO);
}

export function percorsoIntero(nomi) {
  return nomi.filter((nome, i) => nome !== nomi[i - 1]).join(" > "); // senza ripetere una citta' due volte di fila
}

// "Torino > Bucarest > Tbilisi". Se e' lungo restano l'inizio e la fine.
export function nomeProposto(nomi) {
  const intero = percorsoIntero(nomi);
  return intero.length <= NOME_MASSIMO ? intero : pulisciNome(`${nomi[0]} > … > ${nomi.at(-1)}`);
}

// I luoghi salvati che i dati non hanno piu' si aggiungono alla rete: non ci parte niente, ma il viaggio si disegna.
export function aggiungiLuoghi(rete, viaggi) {
  for (const { luoghi } of viaggi) {
    for (const [id, luogo] of Object.entries(luoghi)) {
      if (!Object.hasOwn(rete.luoghi, id)) rete.luoghi[id] = { nomeOriginale: luogo.nome, ...luogo, id, partenze: 0, importanza: 0, salvato: true };
    }
  }
}

// Le tratte che nei dati non ci sono piu'. Se manca tutto il file di un mezzo non si puo' dire, quindi non si contano.
export function tratteSparite(rete, tappe) {
  return riepilogoGiro(rete, tappe).tratte.filter((t) => t.mezzo && !t.meta && rete.mezzi.includes(t.mezzo)).length;
}

export function stessoViaggio(viaggio, { tappe, fase }) {
  return Boolean(viaggio) && viaggio.fase === fase && JSON.stringify(viaggio.tappe) === JSON.stringify(tappe);
}
