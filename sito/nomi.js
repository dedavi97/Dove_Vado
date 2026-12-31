// I nomi di paesi e citta' sulla mappa: quali mostrare e dove, senza sovrapporli. Il disegno sta in app.js.

const ANTICIPO_PAESI = 1; // i livelli di Natural Earth sono pensati per mappe piu' affollate della nostra
const ANTICIPO_CITTA = 0.7;
const DENSITA = { pochi: -1.2, normali: 0, tanti: 1 }; // come se la mappa fosse piu' lontana o piu' vicina
const PUNTI_COPERTI = 2; // quante mete puo' toccare il nome di una citta': oltre, e' illeggibile
const PAESE_PICCOLO = 5; // da questo livello in su (Andorra, Montenegro) l'anticipo e' la meta', o tolgono spazio agli altri
// Il nome di un paese sale o scende di poco per evitare le mete. In gradi e non in pixel: di piu', la Svizzera finirebbe in mare.
const SPOSTAMENTI_PAESE = [0, 0.7, -0.7];
const ALTO_PAESE = 14;
const ALTO_CITTA = 15;

const siToccano = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
const quanti = (riquadro, punti) => punti.reduce((n, p) => n + siToccano(riquadro, p), 0);

// Dove puo' stare il nome intorno al punto della citta': prima a destra, poi a sinistra, sopra e sotto.
function posizioni(x, y, largo) {
  const meta = ALTO_CITTA / 2;
  return [
    [x + 5, y - meta], [x - 5 - largo, y - meta], [x - largo / 2, y - 5 - ALTO_CITTA], [x - largo / 2, y + 5],
  ].map(([sinistra, sopra]) => [sinistra, sopra, sinistra + largo, sopra + ALTO_CITTA]);
}

// Il primo riquadro libero che copre meno mete.
function migliore(riquadri, occupati, punti) {
  return riquadri
    .filter((r) => !occupati.some((o) => siToccano(r, o)))
    .map((riquadro) => ({ riquadro, coperti: quanti(riquadro, punti) }))
    .sort((a, b) => a.coperti - b.coperti)[0]; // a parita' resta l'ordine in cui arrivano
}

// `proietta(lat, lon)` da' i pixel, `misura(testo, tipo)` la larghezza. I riquadri sono [sinistra, sopra, destra, sotto].
// `vietati`: zone gia' scritte, come le etichette del giro. `punti`: le mete, che i nomi evitano finche' possono.
export function scegliNomi({ paesi, citta }, { zoom, larghezza, altezza, proietta, misura, vietati = [], punti = [], quanti: densita = "normali" }) {
  if (densita === "nessuno") return [];
  const livello = zoom + DENSITA[densita];
  const schermo = [0, 0, larghezza, altezza];
  const occupati = [...vietati];
  const scelti = [];
  for (const [nome, lat, lon, minimo, massimo] of paesi) {
    if (livello < minimo - (minimo < PAESE_PICCOLO ? ANTICIPO_PAESI : ANTICIPO_PAESI / 2) || zoom > massimo + ANTICIPO_PAESI) continue;
    const largo = misura(nome, "paese");
    const scelto = migliore(SPOSTAMENTI_PAESE
      .map((gradi) => proietta(lat + gradi, lon))
      .map(({ x, y }) => [x - largo / 2, y - ALTO_PAESE / 2, x + largo / 2, y + ALTO_PAESE / 2]), occupati, punti);
    if (!scelto || !siToccano(scelto.riquadro, schermo)) continue;
    occupati.push(scelto.riquadro);
    scelti.push({ tipo: "paese", nome, x: scelto.riquadro[0], y: scelto.riquadro[1] + ALTO_PAESE / 2 });
  }
  for (const [nome, lat, lon, minimo] of citta) {
    if (livello < minimo - ANTICIPO_CITTA) break; // sono in ordine: da qui in poi servirebbe piu' zoom
    const { x, y } = proietta(lat, lon);
    if (x < 0 || y < 0 || x > larghezza || y > altezza) continue;
    const scelto = migliore(posizioni(x, y, misura(nome, "citta")), occupati, punti);
    if (!scelto || scelto.coperti > PUNTI_COPERTI) continue;
    const { riquadro } = scelto;
    occupati.push(riquadro);
    scelti.push({ tipo: "citta", nome, x: riquadro[0], y: riquadro[1] + ALTO_CITTA / 2, punto: { x, y } });
  }
  return scelti;
}

export function controllaNomi(nomi) {
  return Array.isArray(nomi?.paesi) && Array.isArray(nomi?.citta) ? nomi : null;
}
