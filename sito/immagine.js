// Le immagini da condividere: la mappa con sotto l'itinerario come sul sito, oppure un pezzo solo (mappa, lista, statistiche).
// Si disegna da capo e non si fotografa la pagina: cosi' e' uguale da telefono e da PC, e la mappa inquadra sempre tutto il viaggio.
import { AVVISO, dividiRighe, INDIRIZZO } from "./condividi.js";
import { scegliNomi } from "./nomi.js";
import { nomeTappa, puntiTratta } from "./rete.js";

const LARGO = 540;
const MARGINE = 24;
const MAPPA_ALTA = 400;
const MAPPA_DA_SOLA = 600;
const ALTO_MASSIMO = 1450; // oltre si divide: e' poco piu' alta di uno schermo di telefono, e si legge anche rimpicciolita
const PIXEL_MASSIMI = 16e6; // oltre, i telefoni Apple restituiscono un'immagine vuota
const ZOOM_MASSIMO = 7;
const TAPPE_FITTE = 10; // da qui in su, sulla mappa segni piu' piccoli e solo i nomi e le icone che ci stanno
const INTER = "Inter, system-ui, sans-serif";
const font = (peso, corpo) => `${peso} ${corpo}px ${INTER}`;
const CODICE = '600 13px "JetBrains Mono", ui-monospace, monospace';

// I caratteri vanno chiesti prima: un canvas non li aspetta.
export function caricaCaratteri() {
  const servono = [400, 500, 600, 700].map((peso) => font(peso, 16)).concat(CODICE);
  return Promise.all(servono.map((f) => document.fonts?.load(f).catch(() => {})));
}

const poligoni = (geo) => {
  if (!geo) return [];
  if (geo.type === "FeatureCollection") return geo.features.flatMap(poligoni);
  if (geo.type === "Feature") return poligoni(geo.geometry);
  if (geo.type === "GeometryCollection") return geo.geometries.flatMap(poligoni);
  return geo.type === "Polygon" ? [geo.coordinates] : geo.type === "MultiPolygon" ? geo.coordinates : [];
};

// ---------------------------------------------------------------- forme

function tracciaForma(penna, mezzo, x, y, raggio) {
  const punti = {
    autobus: [[0, -1.12], [1.12, 0], [0, 1.12], [-1.12, 0]],
    traghetto: [[0, -1.15], [1.15, 0.85], [-1.15, 0.85]],
    mano: [[-0.55, -0.95], [0.55, -0.95], [1.1, 0], [0.55, 0.95], [-0.55, 0.95], [-1.1, 0]],
  }[mezzo];
  penna.beginPath();
  if (punti) {
    punti.forEach(([dx, dy], i) => penna[i ? "lineTo" : "moveTo"](x + dx * raggio, y + dy * raggio));
    penna.closePath();
  } else if (mezzo === "treno") {
    penna.roundRect(x - raggio * 0.92, y - raggio * 0.92, raggio * 1.84, raggio * 1.84, raggio * 0.45);
  } else {
    penna.arc(x, y, raggio, 0, Math.PI * 2);
  }
}

function icona(penna, forma, x, y, lato, colore) {
  penna.save();
  penna.translate(x - lato / 2, y - lato / 2);
  penna.scale(lato / 24, lato / 24);
  penna.fillStyle = colore;
  penna.fill(new Path2D(forma));
  penna.restore();
}

const latoIcona = (mezzo, raggio) => raggio * ({ traghetto: 0.95, autobus: 1.05, mano: 1.1 }[mezzo] || 1.25);
const giuIcona = (mezzo, raggio) => (mezzo === "traghetto" ? raggio * 0.28 : 0);

// ---------------------------------------------------------------- mappa

const mercatore = ([lat, lon]) => {
  const seno = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180);
  return [(lon + 180) / 360, 0.5 - Math.log((1 + seno) / (1 - seno)) / (4 * Math.PI)];
};

// Quanto ingrandire e dove, perche' tutti i punti stiano nel riquadro. Restituisce la funzione che da' i pixel.
export function inquadratura(punti, largo, alto, bordo = 46) {
  const posti = punti.map(mercatore);
  const [xs, ys] = [0, 1].map((i) => posti.map((p) => p[i]));
  const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const scala = Math.min((largo - bordo * 2) / (x1 - x0 || 1e-9), (alto - bordo * 2) / (y1 - y0 || 1e-9), 256 * 2 ** ZOOM_MASSIMO);
  const proietta = (lat, lon) => {
    const [x, y] = mercatore([lat, lon]);
    return { x: largo / 2 + (x - (x0 + x1) / 2) * scala, y: alto / 2 + (y - (y0 + y1) / 2) * scala };
  };
  return { proietta, zoom: Math.log2(scala / 256) };
}

const siToccano = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// Le etichette delle tappe: intorno al punto, dove non coprono altre etichette, altri punti o le icone. Con `soloLibere` quelle senza posto saltano.
function piazzaEtichette(penna, tappe, occupati, largo, alto, soloLibere) {
  penna.font = font(600, 13);
  return tappe.flatMap(({ nome, x, y }) => {
    const l = penna.measureText(nome).width + 14;
    const posti = [[x + 10, y - 11], [x - 10 - l, y - 11], [x - l / 2, y - 32], [x - l / 2, y + 10], [x + 8, y + 8], [x - 8 - l, y + 8], [x + 8, y - 30], [x - 8 - l, y - 30]]
      .map(([a, b]) => [Math.max(4, Math.min(largo - l - 4, a)), Math.max(4, Math.min(alto - 26, b))])
      .map(([a, b]) => [a, b, a + l, b + 22]);
    const coperti = (r) => occupati.filter((o) => siToccano(r, o)).length;
    const riquadro = posti.reduce((m, r) => (coperti(r) < coperti(m) ? r : m));
    if (soloLibere && coperti(riquadro)) return [];
    occupati.push(riquadro);
    return [{ nome, riquadro }];
  });
}

// Un punto ogni 12 pixel circa lungo la linea.
function campiona(pixel) {
  return pixel.slice(1).flatMap((b, i) => {
    const a = pixel[i];
    const passi = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 12));
    return Array.from({ length: passi }, (_, k) => ({ x: a.x + ((b.x - a.x) * k) / passi, y: a.y + ((b.y - a.y) * k) / passi }));
  });
}

function disegnaMappa(penna, { rete, tappe, tratte, confini, nomi, colori, forme }, largo, alto) {
  const linee = tratte.filter((t) => t.mezzo).map((t) => ({ mezzo: t.mezzo, punti: puntiTratta(t.da, t.a, t.mezzo), spostamento: t.spostamento }));
  const posti = tappe.map(({ id }) => rete.luoghi[id]);
  const { proietta, zoom } = inquadratura([...posti.map((p) => [p.lat, p.lon]), ...linee.flatMap((l) => l.punti)], largo, alto);
  penna.fillStyle = colori.sfondo;
  penna.fillRect(0, 0, largo, alto);
  penna.fillStyle = colori.terra;
  penna.strokeStyle = colori.confine;
  penna.lineWidth = 1;
  penna.beginPath();
  for (const poligono of poligoni(confini)) {
    for (const anello of poligono) {
      anello.forEach(([lon, lat], i) => {
        const { x, y } = proietta(lat, lon);
        penna[i ? "lineTo" : "moveTo"](x, y);
      });
      penna.closePath();
    }
  }
  penna.fill("evenodd");
  penna.stroke();

  const sulFoglio = linee.map((l) => ({ ...l, pixel: l.punti.map(([lat, lon]) => proietta(lat, lon)) }));
  const fitta = tappe.length >= TAPPE_FITTE;
  const [punto, segno] = fitta ? [4, 9] : [6, 12]; // raggio delle tappe e delle icone
  const quadrato = ({ x, y }, r) => [x - r - 1, y - r - 1, x + r + 1, y + r + 1];
  let centri = sulFoglio.map(({ mezzo, pixel }) => {
    const c = pixel.length > 2 ? pixel[Math.floor(pixel.length / 2)] : { x: (pixel[0].x + pixel[1].x) / 2, y: (pixel[0].y + pixel[1].y) / 2 };
    return { mezzo, ...c, lunga: Math.hypot(pixel[0].x - pixel.at(-1).x, pixel[0].y - pixel.at(-1).y) };
  });
  const visti = new Set();
  const punti = posti.map((p) => ({ nome: nomeTappa(p), ...proietta(p.lat, p.lon) }));
  const daScrivere = punti.filter(({ nome }) => !visti.has(nome) && visti.add(nome));
  const occupati = punti.map((p) => quadrato(p, punto));
  let etichette = [];
  if (fitta) { // prima i nomi, che dicono di piu', poi le icone delle tratte piu' lunghe
    etichette = piazzaEtichette(penna, daScrivere, occupati, largo, alto, true);
    centri = centri.sort((a, b) => b.lunga - a.lunga).filter((c) => {
      const libera = !occupati.some((o) => siToccano(quadrato(c, segno), o));
      if (libera) occupati.push(quadrato(c, segno));
      return libera;
    });
  } else {
    occupati.push(...centri.map((c) => quadrato(c, segno)));
    etichette = piazzaEtichette(penna, daScrivere, occupati, largo, alto, false);
  }

  if (nomi) {
    const caratteri = { paese: font(600, 11), citta: font(500, 12) };
    const usa = (tipo) => {
      penna.font = caratteri[tipo];
      penna.letterSpacing = tipo === "paese" ? "1px" : "0px";
    };
    const scritto = (nome, tipo) => (tipo === "paese" ? nome.toUpperCase() : nome);
    const inViaggio = new Set(daScrivere.map((t) => t.nome));
    const scelti = scegliNomi({ paesi: nomi.paesi, citta: nomi.citta.filter(([nome]) => !inViaggio.has(nome)) }, {
      zoom, larghezza: largo, altezza: alto, proietta, quanti: "pochi",
      // I nomi non stanno sopra alle linee, e non escono dal bordo tagliati a meta'.
      vietati: [...occupati, [-999, -999, largo + 999, 4], [-999, alto - 4, largo + 999, alto + 999], [-999, -999, 4, alto + 999], [largo - 4, -999, largo + 999, alto + 999]],
      punti: sulFoglio.flatMap(({ pixel }) => campiona(pixel)).map(({ x, y }) => [x - 3, y - 3, x + 3, y + 3]),
      misura: (nome, tipo) => {
        usa(tipo);
        return penna.measureText(scritto(nome, tipo)).width;
      },
    });
    penna.textBaseline = "middle";
    penna.lineJoin = "round";
    penna.strokeStyle = colori.terra;
    for (const { tipo, nome, x, y, punto } of scelti) {
      usa(tipo);
      penna.lineWidth = 3;
      penna.fillStyle = tipo === "paese" ? colori.nomePaese : colori.nomeCitta;
      penna.strokeText(scritto(nome, tipo), x, y);
      penna.fillText(scritto(nome, tipo), x, y);
      if (punto) penna.fillRect(punto.x - 1, punto.y - 1, 2, 2);
    }
    penna.letterSpacing = "0px";
  }

  const linea = (pixel, peso, opacita) => {
    penna.globalAlpha = opacita;
    penna.strokeStyle = colori.giro;
    penna.lineWidth = peso;
    penna.lineJoin = "round";
    penna.beginPath();
    pixel.forEach(({ x, y }, i) => penna[i ? "lineTo" : "moveTo"](x, y));
    penna.stroke();
    penna.globalAlpha = 1;
  };
  for (const { pixel, spostamento } of sulFoglio) {
    if (spostamento) linea([spostamento.da, spostamento.a].map((p) => proietta(p.lat, p.lon)), 1, 0.7);
    linea(pixel, fitta ? 2 : 3, 1);
  }
  for (const { mezzo, x, y } of centri) {
    tracciaForma(penna, mezzo, x, y, segno);
    penna.fillStyle = colori.sfondo;
    penna.fill();
    penna.strokeStyle = colori.giro;
    penna.lineWidth = 2;
    penna.stroke();
    icona(penna, forme[mezzo], x, y + giuIcona(mezzo, segno), latoIcona(mezzo, segno), colori[mezzo]);
  }
  for (const { x, y } of punti) {
    penna.beginPath();
    penna.arc(x, y, punto, 0, Math.PI * 2);
    penna.fillStyle = colori.giro;
    penna.fill();
    penna.strokeStyle = colori.sfondo;
    penna.lineWidth = 2;
    penna.stroke();
  }
  for (const { nome, riquadro: [x0, y0, x1, y1] } of etichette) {
    penna.beginPath();
    penna.roundRect(x0, y0, x1 - x0, y1 - y0, 6);
    penna.fillStyle = colori.superficie;
    penna.fill();
    penna.strokeStyle = colori.bordo;
    penna.lineWidth = 1;
    penna.stroke();
    penna.font = font(600, 13);
    penna.fillStyle = colori.giro;
    penna.textBaseline = "middle";
    penna.fillText(nome, x0 + 7, (y0 + y1) / 2 + 0.5);
  }
}

// ---------------------------------------------------------------- foglio

// Il testo a capo, una riga alla volta. Restituisce quanto e' alto.
function scrivi(penna, testo, x, y, largo, { carattere, colore, passo }) {
  penna.font = carattere;
  penna.fillStyle = colore;
  penna.textBaseline = "top";
  let riga = "";
  let alto = 0;
  const chiudi = () => {
    penna.fillText(riga, x, y + alto);
    alto += passo;
  };
  for (const parola of testo.split(/ (?!·)/)) { // una riga non comincia col puntino
    const prova = riga ? `${riga} ${parola}` : parola;
    if (riga && penna.measureText(prova).width > largo) {
      chiudi();
      riga = parola;
    } else {
      riga = prova;
    }
  }
  if (riga) chiudi();
  return alto;
}

const UTILE = LARGO - MARGINE * 2;

// Ogni pezzo parte da `y` e restituisce dove finisce.
function testata(penna, { titolo, totale, colori }, y, { prima, conta }) {
  if (!prima) return y + scrivi(penna, `${titolo} · ${conta}`, MARGINE, y, UTILE, { carattere: font(600, 15), colore: colori.nomeCitta, passo: 21 }) + 14;
  y += scrivi(penna, titolo, MARGINE, y, UTILE, { carattere: font(700, 24), colore: colori.giro, passo: 31 }) + 4;
  return y + scrivi(penna, conta ? `${totale} · ${conta}` : totale, MARGINE, y, UTILE, { carattere: font(500, 15), colore: colori.nomeCitta, passo: 21 }) + 14;
}

function mappa(penna, viaggio, y, alto, soloMisura) {
  if (!soloMisura) {
    penna.save();
    penna.translate(0, y);
    penna.beginPath();
    penna.rect(0, 0, LARGO, alto);
    penna.clip();
    disegnaMappa(penna, viaggio, LARGO, alto);
    penna.restore();
  }
  return y + alto + 18;
}

function lista(penna, { colori, forme }, y, righe) {
  const asse = MARGINE + 6; // la linea bianca dell'itinerario
  const testoX = MARGINE + 30;
  let puntoPrima = null;
  const punti = [];
  for (const riga of righe) {
    if (riga.tipo === "tappa") {
      const centro = y + 13;
      if (puntoPrima !== null) {
        penna.fillStyle = colori.giro;
        penna.fillRect(asse - 1, puntoPrima, 2, centro - puntoPrima);
      }
      puntoPrima = centro;
      punti.push(centro);
      penna.textBaseline = "alphabetic";
      penna.font = font(600, 18);
      penna.fillStyle = colori.giro;
      penna.fillText(riga.citta, testoX, y + 19);
      let x = testoX + penna.measureText(riga.citta).width + 8;
      penna.fillStyle = colori.nomeCitta;
      if (riga.dove) {
        penna.font = font(400, 15);
        penna.fillText(riga.dove, x, y + 19);
        x += penna.measureText(riga.dove).width + 8;
      }
      penna.font = CODICE;
      penna.fillText(riga.codice, x, y + 19);
      y += 34;
    } else if (riga.tipo === "spostamento") {
      penna.font = font(400, 14);
      const km = `${riga.km} km`;
      const l = penna.measureText(km).width;
      scrivi(penna, km, testoX, y, 200, { carattere: font(400, 14), colore: colori.giro, passo: 20 });
      icona(penna, forme.piedi, testoX + l + 13, y + 8, 17, colori.nomeCitta);
      y += scrivi(penna, `fino a ${riga.fino}`, testoX + l + 26, y, UTILE - 60 - l, { carattere: font(400, 14), colore: colori.nomeCitta, passo: 20 }) + 8;
    } else {
      const centro = y + 14;
      const dentro = testoX + 38;
      const largo = LARGO - MARGINE - dentro;
      tracciaForma(penna, riga.mezzo, testoX + 13, centro, 13);
      penna.globalAlpha = 0.22;
      penna.fillStyle = colori[riga.mezzo];
      penna.fill();
      penna.globalAlpha = 1;
      icona(penna, forme[riga.mezzo], testoX + 13, centro + giuIcona(riga.mezzo, 13), latoIcona(riga.mezzo, 13), colori[riga.mezzo]);
      y += 4;
      y += scrivi(penna, riga.tempi, dentro, y, largo, { carattere: font(500, 16), colore: riga.sparita ? colori.stagionale : colori.giro, passo: 22 });
      if (riga.avvertenza) y += scrivi(penna, riga.avvertenza, dentro, y, largo, { carattere: font(500, 14), colore: colori.stagionale, passo: 20 });
      if (riga.dettagli) y += scrivi(penna, riga.dettagli, dentro, y, largo, { carattere: font(400, 14), colore: colori.nomeCitta, passo: 20 });
      if (riga.giorni) {
        riga.giorni.forEach((vola, i) => {
          penna.beginPath();
          penna.arc(dentro + 4 + i * 12, y + 7, 4, 0, Math.PI * 2);
          penna.fillStyle = vola ? colori.aereo : colori.bordo;
          penna.fill();
        });
        y += 16;
      }
      y += 12;
    }
  }
  for (const centro of punti) {
    penna.beginPath();
    penna.arc(asse, centro, 6, 0, Math.PI * 2);
    penna.fillStyle = colori.giro;
    penna.fill();
  }
  return y + 6;
}

function statistiche(penna, { righe, colori, forme }, y) {
  const colonna = 176;
  for (const { mezzo, nome, testo } of righe) {
    penna.fillStyle = colori.bordo;
    penna.fillRect(MARGINE, y, UTILE, 1);
    y += 12;
    const centro = y + 11;
    if (mezzo === "piedi") icona(penna, forme.piedi, MARGINE + 12, centro, 19, colori.nomeCitta);
    else if (mezzo) {
      tracciaForma(penna, mezzo, MARGINE + 12, centro, 12);
      penna.globalAlpha = 0.22;
      penna.fillStyle = colori[mezzo];
      penna.fill();
      penna.globalAlpha = 1;
      icona(penna, forme[mezzo], MARGINE + 12, centro + giuIcona(mezzo, 12), latoIcona(mezzo, 12), colori[mezzo]);
    }
    const rientro = mezzo ? 34 : 0;
    const altoNome = scrivi(penna, nome, MARGINE + rientro, y + 1, colonna - rientro - 10, { carattere: font(400, 15), colore: colori.nomeCitta, passo: 21 });
    const altoTesto = scrivi(penna, testo, MARGINE + colonna, y + 1, UTILE - colonna, { carattere: font(500, 15), colore: colori.giro, passo: 21 });
    y += Math.max(altoNome, altoTesto, 22) + 11;
  }
  return y;
}

function piede(penna, { nota, colori }, y, { pezzo, ultima }) {
  penna.fillStyle = colori.bordo;
  if (pezzo !== "mappa") {
    y += 10;
    penna.fillRect(MARGINE, y, UTILE, 1);
    y += 14;
  }
  if (ultima) {
    if (pezzo !== "mappa") y += scrivi(penna, AVVISO, MARGINE, y, UTILE, { carattere: font(500, 13), colore: colori.giro, passo: 19 }) + 3;
    y += scrivi(penna, nota, MARGINE, y, UTILE, { carattere: font(400, 12), colore: colori.nomeCitta, passo: 17 }) + 8;
  }
  return y + scrivi(penna, `Dove Volo · ${INDIRIZZO}`, MARGINE, y, UTILE, { carattere: font(600, 14), colore: colori.giro, passo: 20 });
}

// Disegna un'immagine e dice quanto e' alta. Con `soloMisura` salta la mappa, che e' lenta e ha un'altezza fissa.
// `parte`: { pezzo, righe, prima, ultima, conta }, dove `conta` e' "2 di 3" o vuoto.
function componi(penna, viaggio, parte, soloMisura = false) {
  const { pezzo, prima, ultima } = parte;
  const { fine, spariti, colori } = viaggio;
  let y = testata(penna, viaggio, MARGINE, parte);
  if (pezzo === "mappa") y = mappa(penna, viaggio, y, MAPPA_DA_SOLA, soloMisura);
  if (pezzo === "viaggio" && prima) y = mappa(penna, viaggio, y, MAPPA_ALTA, soloMisura);
  if (pezzo === "statistiche") y = statistiche(penna, { righe: viaggio.numeri, colori, forme: viaggio.forme }, y);
  if (pezzo === "viaggio" || pezzo === "lista") {
    y = lista(penna, viaggio, y, parte.righe);
    if (ultima) y += scrivi(penna, fine, MARGINE, y, UTILE, { carattere: font(600, 16), colore: colori.ritorno, passo: 22 });
  }
  if (ultima && spariti && pezzo !== "mappa") y += scrivi(penna, spariti, MARGINE, y + 4, UTILE, { carattere: font(500, 14), colore: colori.stagionale, passo: 20 }) + 4;
  return piede(penna, viaggio, y, parte) + MARGINE - 4;
}

function disegna(viaggio, parte, prova) {
  const alto = Math.ceil(componi(prova, viaggio, parte, true));
  const scala = Math.min(2, Math.sqrt(PIXEL_MASSIMI / (LARGO * alto)));
  const tela = document.createElement("canvas");
  tela.width = Math.round(LARGO * scala);
  tela.height = Math.round(alto * scala);
  const penna = tela.getContext("2d");
  penna.scale(scala, scala);
  penna.fillStyle = viaggio.colori.superficie;
  penna.fillRect(0, 0, LARGO, alto);
  componi(penna, viaggio, parte);
  return new Promise((fatto, errore) => {
    tela.toBlob((file) => (file ? fatto(file) : errore(new Error("immagine vuota"))), "image/png");
  });
}

// `viaggio`: { rete, tappe, tratte, righe, numeri, titolo, totale, fine, spariti, nota, confini, nomi, colori, forme }.
// `pezzo`: "viaggio" (mappa e lista), "mappa", "lista" o "statistiche". Da' uno o piu' file PNG.
export async function creaImmagini(viaggio, pezzo) {
  await caricaCaratteri();
  const prova = document.createElement("canvas").getContext("2d");
  const misura = (righe, prima, ultima) => componi(prova, viaggio, { pezzo, righe, prima, ultima, conta: prima && ultima ? "" : "9 di 9" }, true);
  const parti = pezzo === "viaggio" || pezzo === "lista" ? dividiRighe(viaggio.righe, misura, ALTO_MASSIMO) : [[]];
  return Promise.all(parti.map((righe, i) => disegna(viaggio, {
    pezzo, righe, prima: i === 0, ultima: i === parti.length - 1, conta: parti.length > 1 ? `${i + 1} di ${parti.length}` : "",
  }, prova)));
}
