// Prova il sito in un Chrome vero ma invisibile, a misura di telefono e di computer, con tocchi simulati.
// Si avvia con Prova_Sito.bat. Serve Node 22 o piu' nuovo e Chrome (o Edge); nessun pacchetto da installare.
// Scrive cosa passa e cosa no, e salva le schermate in tests/schermate/: quelle vanno guardate, l'occhio vede cio' che i controlli non sanno.
// Opzioni: "tel" o "pc" per un formato solo, "--solo parola" per gli scenari che contengono quella parola.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RADICE = resolve(fileURLToPath(new URL("..", import.meta.url)));
const SCHERMATE = join(RADICE, "tests", "schermate");
const FORMATI = { tel: { width: 375, height: 760, mobile: true }, pc: { width: 1280, height: 800, mobile: false } };
const TIPI = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".md": "text/plain", ".png": "image/png",
};
const dorme = (ms) => new Promise((fatto) => { setTimeout(fatto, ms); });
const testo = (valore) => JSON.stringify(valore);

// ---------------------------------------------------------------- server e browser

function avviaServer() {
  const server = createServer((richiesta, risposta) => {
    const percorso = decodeURIComponent(new URL(richiesta.url, "http://x").pathname);
    const file = normalize(join(RADICE, percorso === "/" ? "index.html" : percorso));
    if (!file.startsWith(RADICE + sep) || !existsSync(file) || !extname(file) && !file.endsWith("VERSIONE")) {
      risposta.writeHead(404).end();
      return;
    }
    risposta.writeHead(200, { "Content-Type": `${TIPI[extname(file)] || "text/plain"}; charset=utf-8` }).end(readFileSync(file));
  });
  return new Promise((fatto) => { server.listen(0, "127.0.0.1", () => fatto(server)); });
}

function trovaBrowser() {
  const cartelle = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const nomi = ["Google/Chrome/Application/chrome.exe", "Microsoft/Edge/Application/msedge.exe"];
  const trovati = [process.env.CHROME, ...nomi.flatMap((nome) => cartelle.map((c) => join(c, nome))), "/usr/bin/google-chrome", "/usr/bin/chromium"];
  return trovati.find((percorso) => percorso && existsSync(percorso));
}

async function avviaBrowser() {
  const percorso = trovaBrowser();
  if (!percorso) throw new Error("Non trovo Chrome ne' Edge. Se e' in un posto insolito, scrivi il percorso nella variabile CHROME.");
  const profilo = mkdtempSync(join(tmpdir(), "prova-sito-"));
  const processo = spawn(percorso, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${profilo}`, "--no-first-run", "about:blank"], { stdio: "ignore" });
  const portaScritta = join(profilo, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portaScritta); i += 1) await dorme(100);
  await dorme(100);
  const [porta, via] = readFileSync(portaScritta, "utf8").trim().split("\n");
  const canale = new WebSocket(`ws://127.0.0.1:${porta}${via}`);
  await new Promise((fatto, errore) => { canale.onopen = fatto; canale.onerror = errore; });
  const attese = new Map();
  const ascolta = new Map(); // una funzione per scheda, per gli errori della pagina
  let numero = 0;
  canale.onmessage = ({ data }) => {
    const messaggio = JSON.parse(data);
    if (messaggio.id) {
      const { fatto, errore } = attese.get(messaggio.id);
      attese.delete(messaggio.id);
      if (messaggio.error) errore(new Error(messaggio.error.message));
      else fatto(messaggio.result);
    } else {
      ascolta.get(messaggio.sessionId)?.(messaggio);
    }
  };
  const comando = (method, params = {}, sessionId = undefined) => new Promise((fatto, errore) => {
    numero += 1;
    attese.set(numero, { fatto, errore });
    canale.send(JSON.stringify({ id: numero, method, params, sessionId }));
  });
  const chiudi = async () => {
    const finito = new Promise((fatto) => { processo.once("exit", fatto); });
    await comando("Browser.close").catch(() => processo.kill());
    await Promise.race([finito, dorme(5000)]);
    await dorme(300);
    try { rmSync(profilo, { recursive: true, force: true, maxRetries: 5 }); } catch { /* Windows a volte tiene occupato il profilo: resta tra i temporanei */ }
  };
  return { comando, ascolta, chiudi };
}

// ---------------------------------------------------------------- una pagina e cio' che ci si puo' fare

async function apriPagina({ comando, ascolta }, indirizzo, formato, nome) {
  // Ogni scenario ha la sua memoria: le opzioni cambiate in uno non toccano gli altri.
  const { browserContextId } = await comando("Target.createBrowserContext");
  const { targetId } = await comando("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await comando("Target.attachToTarget", { targetId, flatten: true });
  const cmd = (metodo, parametri) => comando(metodo, parametri, sessionId);
  const errori = [];
  ascolta.set(sessionId, ({ method, params }) => {
    if (method === "Runtime.exceptionThrown") errori.push(params.exceptionDetails.exception?.description || params.exceptionDetails.text);
    if (method === "Runtime.consoleAPICalled" && params.type === "error") errori.push(params.args.map((a) => a.value || a.description).join(" "));
  });
  await cmd("Page.enable");
  await cmd("Runtime.enable");
  await cmd("Network.enable");
  await cmd("Emulation.setDeviceMetricsOverride", { ...FORMATI[formato], deviceScaleFactor: 1 });
  await cmd("Emulation.setTouchEmulationEnabled", { enabled: true });
  await cmd("Emulation.setFocusEmulationEnabled", { enabled: true });
  // La mappa di Leaflet non e' raggiungibile da fuori: la si prende mentre nasce.
  await cmd("Page.addScriptToEvaluateOnNewDocument", {
    source: `if (location.protocol === "http:") { let l; Object.defineProperty(window, "L", { get: () => l, set(v) { l = v; v.Map.addInitHook(function () { window.provaMappa = this; }); } }); }`,
  });

  const js = async (codice) => {
    const { result, exceptionDetails } = await cmd("Runtime.evaluate", { expression: codice, returnByValue: true, awaitPromise: true });
    if (exceptionDetails) throw new Error(`${exceptionDetails.exception?.description || exceptionDetails.text}\n  in: ${codice.slice(0, 160)}`);
    return result.value;
  };
  const aspetta = async (condizione, cosa = condizione) => {
    for (let i = 0; i < 100; i += 1) {
      if (await js(`Boolean(${condizione})`)) return;
      await dorme(100);
    }
    throw new Error(`Aspettato invano: ${cosa}`);
  };
  const vai = async (coda = "") => {
    await cmd("Page.navigate", { url: `${indirizzo}/${coda}` });
    await aspetta(`document.readyState === "complete" && document.getElementById("titolo")?.textContent === "Da dove parti?"`, "la prima domanda");
  };
  const conTreni = () => aspetta(`document.getElementById("mezzi").offsetParent`, "i dati di treni e autobus");

  // Un tocco vero: dove c'e' l'elemento, non un clic comandato. Se sopra c'e' qualcos'altro il test se ne accorge.
  const tocca = async (elemento) => {
    // Come farebbe una persona: prima di toccare aspetta che il pannello abbia finito di muoversi.
    await aspetta(`!document.getAnimations().some((a) => a.playState === "running")`, "la fine delle animazioni");
    const [x, y, libero] = await js(`(() => {
      const e = ${elemento};
      if (!e) throw new Error("non c'e' niente da toccare");
      e.scrollIntoView({ block: "center" });
      const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, sotto = document.elementFromPoint(x, y);
      return [x, y, Boolean(sotto && (e.contains(sotto) || sotto.contains(e)))];
    })()`);
    if (!libero) throw new Error(`Qualcosa copre ${elemento}`);
    await cmd("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await cmd("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await dorme(350);
  };
  const id = (nomeId) => `document.getElementById(${testo(nomeId)})`;
  const scrivi = (campo, valore) => js(`(() => { const c = ${id(campo)}; c.focus(); c.value = ${testo(valore)}; c.dispatchEvent(new Event("input")); })()`);
  const visibile = (nomeId) => js(`Boolean(${id(nomeId)}.offsetParent)`);

  return {
    formato, errori, js, vai, conTreni, tocca, id, scrivi, visibile, cmd, aspetta,
    titolo: () => js(`${id("titolo")}.textContent`),
    tappe: () => js(`[...document.querySelectorAll(".tappa-nome")].map((e) => e.textContent)`),
    mete: () => js(`[...document.querySelectorAll(".meta")].map((e) => ({ chiave: e.dataset.chiave, testo: e.innerText.replace(/\\n+/g, " / ") }))`),
    quante: (mezzo = "") => js(`Number(document.querySelector('[data-mezzo="${mezzo}"] .quante').textContent)`),
    parti: async (codice) => {
      await scrivi("partenza", codice);
      await tocca(id("suggerimento-0"));
    },
    // Se per quella meta si parte da piu' aeroporti, prende il primo: quello in cui si e'.
    aggiungi: async (chiave) => {
      await tocca(`document.querySelector('.meta[data-chiave="${chiave}"]')?.parentElement.querySelector(".aggiungi")`);
      if (await js(`Boolean(document.querySelector(".scegli-da-voce"))`)) await tocca(`document.querySelector(".scegli-da-voce")`);
    },
    scegli: async () => {
      await tocca(`document.querySelector(".scegli")`);
      if (await js(`Boolean(document.querySelector(".scegli-da-voce"))`)) await tocca(`document.querySelector(".scegli-da-voce")`);
    },
    opzione: (chiave, valore) => js(`(() => {
      const c = document.querySelector('[data-opzione="${chiave}"]');
      if (c.type === "checkbox") c.checked = ${testo(valore)}; else c.value = ${testo(String(valore))};
      c.dispatchEvent(new Event(c.type === "range" ? "input" : "change"));
    })()`),
    cursore: (km) => js(`(() => { const r = ${id("raggio")}; r.value = ${km}; r.dispatchEvent(new Event("input")); r.dispatchEvent(new Event("change")); })()`),
    // Dove finisce sullo schermo un punto della mappa, e quanta mappa resta libera dal pannello.
    sullaMappa: (lat, lon) => js(`(() => {
      const m = window.provaMappa, p = m.latLngToContainerPoint([${lat}, ${lon}]), q = m.getContainer().getBoundingClientRect();
      const alta = innerWidth < 900 ? ${id("pannello")}.getBoundingClientRect().top - q.top : q.height;
      return { zoom: m.getZoom(), inVista: p.x >= 0 && p.x <= q.width && p.y >= 0 && p.y <= alta };
    })()`),
    foto: async (cosa) => {
      await dorme(450);
      const { data } = await cmd("Page.captureScreenshot", { format: "png" });
      writeFileSync(join(SCHERMATE, `${formato}_${nome}_${cosa}.png`), Buffer.from(data, "base64"));
    },
    // Regole che valgono per ogni schermata: niente scorrimento di lato e tutto toccabile col dito.
    schermataSana: () => js(`(() => {
      const problemi = [];
      if (document.documentElement.scrollWidth > innerWidth) problemi.push("la pagina scorre di lato");
      const s = ${id("scorrimento")};
      if (s.offsetParent && s.scrollWidth > s.clientWidth) problemi.push("il pannello scorre di lato");
      for (const e of document.querySelectorAll("button, summary, select, input:not([type=checkbox]):not([type=range])")) {
        if (!e.offsetParent || e.closest(".leaflet-container")) continue;
        const r = e.getBoundingClientRect();
        if (r.width < 43.5 || r.height < 43.5) problemi.push("troppo piccolo da toccare: " + (e.id || e.className || e.textContent));
      }
      return problemi;
    })()`),
    chiudi: () => comando("Target.disposeBrowserContext", { browserContextId }),
  };
}

// ---------------------------------------------------------------- scenari
// Niente numeri fissi: i dati cambiano a ogni aggiornamento. Si controllano i rapporti, per esempio "con il filtro sono di meno".

const TBILISI = [41.669, 44.955];

const SCENARI = {
  async partenza(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.foto("inizio");
    await p.scrivi("partenza", "mila");
    await dorme(350);
    ok(await p.js(`document.querySelectorAll(".suggerimento").length > 1`), "scrivendo 'mila' compaiono i suggerimenti");
    ok(await p.js(`(() => { const r = document.getElementById("suggerimento-0").getBoundingClientRect(); return r.bottom < innerHeight * 0.6; })()`), "i primi risultati restano sopra alla tastiera");
    await p.foto("ricerca");
    await p.parti("TRN");
    ok((await p.titolo()) === "Dove vai da Torino?", "la domanda parla di Torino");
    ok((await p.sullaMappa(45.2, 7.65)).inVista, "Torino e' in vista sulla mappa");
    ok((await p.sullaMappa(45.2, 7.65)).zoom < 6, "la mappa inquadra tutte le mete, non solo Torino");
    ok((await p.quante()) === (await p.quante("aereo")) + (await p.quante("treno")) + (await p.quante("autobus")) + (await p.quante("traghetto")), "Tutti = la somma dei mezzi");
    ok(!(await p.visibile("ultima-tappa")), "'Ultima tappa' non c'e' prima della seconda tappa");
    await p.foto("torino");
    await p.tocca(p.id("ricomincia"));
    ok((await p.titolo()) === "Da dove parti?", "'Cambia partenza' torna all'inizio");
    await p.tocca(p.id("mezzo-treno"));
    await p.parti("Vienna");
    ok((await p.titolo()) === "Dove vai da Vienna?", "si puo' partire da una stazione");
  },

  async tutti(p, ok) {
    await p.vai();
    await p.conTreni();
    const punti = () => p.js(`(() => { let n = 0; window.provaMappa.eachLayer((l) => { if (l instanceof L.CircleMarker) n += 1; }); return n; })()`);
    ok((await p.js(`${p.id("mezzo-tutti")}.getAttribute("aria-pressed")`)) === "true", "si apre su 'Tutti'");
    const allInizio = await punti();
    const uno = [];
    for (const mezzo of ["aereo", "treno", "autobus", "traghetto"]) {
      await p.tocca(p.id(`mezzo-${mezzo}`));
      uno.push(await punti());
    }
    await p.tocca(p.id("mezzo-tutti"));
    const insieme = await punti();
    ok(allInizio === insieme, "e i posti ci sono gia' tutti senza toccare nulla");
    ok(insieme > Math.max(...uno) && insieme < uno.reduce((a, b) => a + b), "con 'Tutti' ci sono tutti i posti, ognuno una volta");
    await p.foto("mappa");
    await p.parti("Genova");
    ok((await p.titolo()) === "Dove vai da Genova?", "e si parte da li'");
  },

  async viaggio(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.parti("TRN");
    await p.js(`window.provaMappa.setZoom(6.5, { animate: false }); 0`);
    await p.aggiungi("aereo OTP");
    await p.aggiungi("aereo TBS");
    ok((await p.tappe()).join(" > ") === "Torino > Bucarest > Tbilisi", "l'itinerario e' Torino > Bucarest > Tbilisi");
    const { zoom, inVista } = await p.sullaMappa(...TBILISI);
    ok(zoom === 6.5, "aggiungendo tappe lo zoom non cambia");
    ok(inVista, "la tappa nuova e' in vista, non sotto al pannello");
    ok(await p.js(`document.querySelector(".meta").getBoundingClientRect().bottom < innerHeight`), "si vede subito almeno una meta");
    await p.foto("mete");

    await p.tocca(`document.querySelector(".meta")`);
    ok(await p.js(`document.querySelector('.meta[aria-expanded="true"]') !== null`), "toccando una meta si apre");
    if (p.formato === "tel") {
      await p.js(`document.getElementById("mostra-viaggio").click()`);
      await dorme(900);
      ok(await p.js(`document.getElementById("scorrimento").scrollTop < 5`), "'Itinerario' porta alle tappe");
      await p.foto("itinerario");
    }

    const tutte = await p.quante();
    await p.tocca(p.id("apri-cerca"));
    await p.scrivi("cerca-meta", "londra");
    ok((await p.quante()) < tutte && (await p.mete()).every((m) => /londra/i.test(m.testo)), "la ricerca tiene solo Londra");
    await p.tocca(p.id("apri-cerca"));
    ok((await p.quante()) === tutte, "chiudendo la lente tornano tutte");
    await p.tocca(p.id("apri-filtri"));
    await p.tocca(p.id("filtro-stagionali"));
    ok((await p.quante()) < tutte, "senza stagionali le mete sono di meno");
    await p.foto("filtri");
  },

  async ultima_tappa(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.parti("TRN");
    await p.aggiungi("aereo OTP");
    await p.aggiungi("aereo TBS");
    const tutte = await p.quante();
    const ordine = (await p.mete()).map((m) => m.chiave);
    const promesse = await p.js(`${p.id("ultima-tappa-quante")}.textContent`);
    await p.tocca(p.id("ultima-tappa"));
    const mete = await p.mete();
    ok(Number(promesse) === (await p.quante()), "il numero sul pulsante e' quello delle mete che poi si vedono");
    ok(mete.length > 0 && mete.length < tutte, "il filtro toglie le mete da cui non si torna");
    ok(mete.every((m) => / \/ poi /.test(m.testo)), "ogni meta dice come si torna");
    ok(mete.map((m) => m.chiave).join() === ordine.filter((c) => mete.some((m) => m.chiave === c)).join(), "l'ordine resta quello di sempre");
    await p.foto("accesa");
    await p.tocca(`document.querySelector(".meta")`);
    ok(await p.js(`document.querySelectorAll(".striscia").length === 1`), "la meta toccata mostra le due tratte");
    ok(await p.js(`document.querySelectorAll(".icona-mappa-ritorno").length === 1`), "sulla mappa c'e' il ritorno, e uno solo");
    await p.foto("aperta");
    await p.cursore(0);
    ok((await p.quante()) <= mete.length, "con 0 km le mete non aumentano");
    await p.cursore(150);
    await p.tocca(`document.querySelector(".aggiungi")`);
    ok((await p.js(`${p.id("ultima-tappa")}.getAttribute("aria-pressed")`)) === "false", "aggiungendo la tappa il filtro si spegne");
    await p.tocca(p.id("chiudi-giro"));
    ok(await p.js(`document.querySelectorAll(".scegli").length > 0`), "e da li' si torna davvero a casa");
  },

  async aeroporti(p, ok) {
    const piu = (chiave) => p.tocca(`document.querySelector('.meta[data-chiave="${chiave}"]').parentElement.querySelector(".aggiungi")`);
    await p.vai();
    await p.conTreni();
    await p.parti("ORY");
    const daSolo = await p.quante("aereo");
    await p.js(`${p.id("ricomincia")}.click()`);
    await p.parti("TRN");
    const orly = await p.js(`Boolean(document.querySelector('.meta[data-chiave="aereo ORY"]'))`);
    await p.aggiungi(orly ? "aereo ORY" : "aereo CDG");
    const insieme = await p.quante("aereo");
    ok(insieme > daSolo + 20, `arrivando a Parigi i voli partono da tutti i suoi aeroporti (${insieme} invece di ${daSolo})`);
    const chiavi = (await p.mete()).map((m) => m.chiave);
    ok(new Set(chiavi).size === chiavi.length && !chiavi.includes("aereo ORY") && !chiavi.includes("aereo CDG"), "ogni meta una volta sola");
    await p.tocca(`document.querySelector('[data-mezzo="aereo"]')`);
    await p.foto("lista");
    await piu("aereo MAD");
    ok((await p.tappe()).length === 2 && (await p.js(`document.querySelectorAll(".scegli-da-voce").length`)) > 1, "se si puo' partire da piu' aeroporti lo chiede");
    await dorme(500);
    ok(await p.js(`[...document.querySelectorAll(".scegli-da-voce")].every((b) => b.getBoundingClientRect().bottom <= innerHeight)`), "le scelte si vedono tutte");
    await p.foto("scelta");
    await p.tocca(`[...document.querySelectorAll(".scegli-da-voce")].find((b) => /${orly ? "CDG" : "ORY"}/.test(b.textContent))`);
    ok((await p.tappe()).join() === "Torino,Parigi,Madrid", "scelto l'aeroporto la tappa si aggiunge");
    ok(new RegExp(`${orly ? "CDG" : "ORY"} > MAD`).test(await p.js(`${p.id("itinerario")}.textContent`)), "e si parte da quello scelto");
    await p.foto("aggiunta");
  },

  async ritorno(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.parti("TRN");
    await p.aggiungi("aereo OTP");
    await p.aggiungi("aereo VIE");
    await p.tocca(p.id("chiudi-giro"));
    ok((await p.titolo()) === "Come torni a Torino?", "si sceglie il ritorno");
    await p.foto("scelta");
    await p.tocca(`document.querySelector(".gruppo .azione")`);
    ok((await p.titolo()) === "Dove vai da Vienna?" && (await p.js(`${p.id("ultima-tappa")}.getAttribute("aria-pressed")`)) === "true", "'Scegli un'ultima tappa' apre la lista con il filtro acceso");
    await p.tocca(p.id("chiudi-giro"));
    await p.scegli();
    ok((await p.titolo()) === "Il tuo viaggio, completo" && (await p.visibile("statistiche")), "scelto il ritorno c'e' il riepilogo");
    ok((await p.tappe()).length === 4, "il ritorno e' l'ultima tappa");
    await p.foto("completo");
    await p.tocca(p.id("cambia-ritorno"));
    ok((await p.tappe()).length === 3 && (await p.titolo()) === "Come torni a Torino?", "'Cambia il ritorno' lo toglie e lo richiede");
    await p.tocca(p.id("annulla-testa"));
    ok((await p.titolo()) === "Dove vai da Vienna?", "'Annulla il rientro' torna alle mete");

    await p.tocca(p.id("ricomincia"));
    ok((await p.titolo()) === "Da dove parti?", "Ricomincia svuota tutto");
    await p.foto("ricominciato");
    await p.tocca(`document.querySelector("#vuoto-azioni button")`);
    ok((await p.tappe()).join() === "Torino,Bucarest,Vienna", "'Riprendi' rimette il viaggio");

    await p.tocca(`document.querySelectorAll(".tappa-togli")[1]`);
    ok((await p.tappe()).join() === "Torino,Vienna" && (await p.visibile("buco")), "togliendo Bucarest il sito chiede come andare, non inventa");
    await p.foto("buco");
    await p.tocca(`document.querySelector("#buco-scelte button:last-child")`);
    ok((await p.tappe()).join() === "Torino", "'Togli Vienna' lascia solo Torino");
  },

  async opzioni(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.parti("TRS");
    const stazioni = () => p.js(`[...document.getElementById("punto-treno").options].map((o) => o.text).join()`);
    const scheda = (nome) => p.tocca(p.id(`scheda-${nome}`));
    const vista = () => p.js(`(() => { const m = window.provaMappa, c = m.getCenter(); return [m.getZoom(), c.lat, c.lng]; })()`);
    ok(/Udine/.test(await stazioni()), "con 50 km Udine si collega all'aeroporto di Trieste");
    const prima = await vista();
    await scheda("impostazioni");
    ok((await p.visibile("mappa")) === (p.formato === "pc"), "la mappa resta di fianco solo su schermo largo");
    await p.foto("scheda");
    await p.opzione("vicino", 30);
    await scheda("giro");
    ok(!/Udine/.test(await stazioni()), "con 30 km no");
    const dopo = await vista();
    // Allo zoom piu' largo un pixel vale 0,15 gradi: uno spostamento piu' piccolo non si vede.
    ok(dopo.every((n, i) => Math.abs(n - prima[i]) < 0.2), "cambiando scheda la mappa non si sposta");
    const treni = await p.quante("treno");
    await scheda("impostazioni");
    await p.opzione("minimoGiorni", 20);
    await scheda("giro");
    ok((await p.quante("treno")) < treni, "chiedendo treni piu' frequenti ce ne sono di meno");
    await p.vai("?di-nuovo");
    ok(/30 km/.test(await p.js(`document.getElementById("opzione-vicino-testo").textContent`)), "riaprendo il sito le opzioni sono ancora quelle");
    await scheda("impostazioni");
    await p.tocca(p.id("opzioni-iniziali"));
    ok(/50 km/.test(await p.js(`document.getElementById("opzione-vicino-testo").textContent`)), "'Rimetti i valori iniziali' funziona");
    for (const nome of ["aiuto", "informazioni"]) {
      await scheda(nome);
      ok(await p.visibile(`vista-${nome}`), `la scheda ${nome} si apre`);
      await p.foto(nome);
    }
    const fonti = await p.js(`[...document.querySelectorAll("#vista-informazioni details[id^=info-]")].map((d) => [d.id, d.open, d.hidden, d.querySelectorAll("li").length])`);
    ok(fonti.length === 5 && fonti.every(([, aperta, nascosta, voci]) => !aperta && !nascosta && voci > 0), "le fonti di aerei, treni, autobus, traghetti e mappa sono tutte voci apribili");
    await p.js(`document.getElementById("info-aereo").scrollIntoView()`);
    await p.tocca(`document.querySelector("#info-aereo summary")`);
    ok(await p.js(`document.getElementById("info-aereo").open && !/GeoNames/.test(document.getElementById("info-aereo").innerText)`), "quelle degli aerei si aprono, senza quelle delle citta'");
    await p.foto("fonti");
    const novita = (cosa) => p.js(`[...document.querySelectorAll("#info-changelog details")].${cosa}`);
    ok((await novita("length")) > 1 && (await novita("findIndex((d) => d.open)")) === 0 && (await novita("filter((d) => d.open).length")) === 1, "nelle novita' e' aperta solo l'ultima versione");
    await p.js(`document.getElementById("info-changelog").scrollIntoView()`);
    await p.foto("novita");
  },

  async autobus(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.tocca(p.id("mezzo-autobus"));
    await p.foto("partenze");
    await p.scrivi("partenza", "Milano");
    await dorme(350);
    ok(/autobus/.test(await p.js(`document.getElementById("suggerimenti").innerText`)), "i suggerimenti dicono dove passa l'autobus");
    await p.tocca(p.id("suggerimento-0"));
    ok((await p.titolo()) === "Dove vai da Milano?", "si parte in autobus da Milano");
    ok(/Nascoste \d+ mete in autobus/.test(await p.js(`${p.id("avviso")}.textContent`)), "il sito dice quante citta' piccole nasconde");
    await p.foto("tutti");
    await p.tocca(`document.querySelector('[data-mezzo="autobus"]')`);
    const mete = await p.mete();
    ok(mete.length > 20 && mete.every((m) => m.chiave.startsWith("autobus")), "con 'Autobus' restano solo gli autobus");
    await p.tocca(`document.querySelector(".meta")`);
    await p.foto("solo");
    await p.tocca(p.id("scheda-impostazioni"));
    await p.opzione("abitantiAutobus", 0);
    await p.foto("opzioni");
    await p.tocca(p.id("scheda-giro"));
    ok((await p.quante("autobus")) > mete.length, "senza limite di abitanti le mete aumentano");
    ok(!/Nascost/.test(await p.js(`${p.id("avviso")}.textContent`)), "e non c'e' piu' niente di nascosto");
    await p.tocca(`document.querySelector(".aggiungi")`);
    await p.tocca(`document.querySelector('[data-mezzo="autobus"]')`);
    await p.tocca(`document.querySelector(".aggiungi")`);
    await p.foto("viaggio");
    await p.tocca(p.id("chiudi-giro"));
    ok(/Autobus diretto/.test(await p.js(`${p.id("lista")}.innerText`)), "c'e' il gruppo 'Autobus diretto'");
    await p.foto("ritorno");
    await p.scegli();
    ok((await p.titolo()) === "Il tuo viaggio, completo", "e il viaggio si chiude");
    await p.foto("completo");
  },

  async traghetti(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.tocca(p.id("mezzo-traghetto"));
    await p.foto("partenze");
    await p.scrivi("partenza", "Helsinki");
    await dorme(350);
    ok(/traghetto/.test(await p.js(`document.getElementById("suggerimenti").innerText`)), "i suggerimenti dicono dove c'e' un porto");
    await p.tocca(`[...document.querySelectorAll(".suggerimento")].find((s) => /traghetto/.test(s.innerText))`);
    ok((await p.titolo()) === "Dove vai da Helsinki?", "si parte in traghetto da Helsinki");
    await p.foto("tutti");
    await p.tocca(`document.querySelector('[data-mezzo="traghetto"]')`);
    const mete = await p.mete();
    ok(mete.length >= 4 && mete.every((m) => m.chiave.startsWith("traghetto")), "con 'Traghetti' restano solo i traghetti");
    await p.tocca(`document.querySelector(".meta")`);
    await p.foto("solo");
    await p.tocca(`document.querySelector(".aggiungi")`);
    await p.foto("viaggio");
    await p.tocca(p.id("chiudi-giro"));
    ok(/Traghetto diretto/.test(await p.js(`${p.id("lista")}.innerText`)), "c'e' il gruppo 'Traghetto diretto'");
    await p.foto("ritorno");
    await p.scegli();
    ok((await p.titolo()) === "Il tuo viaggio, completo", "e il viaggio si chiude");
    await p.foto("completo");
    await p.tocca(p.id("ricomincia"));
    await p.tocca(p.id("mezzo-treno"));
    await p.parti("Vienna");
    ok(!/porti/.test(await p.js(`${p.id("avviso")}.textContent`)), "lontano dal mare non si parla di porti");
    await p.tocca(p.id("ricomincia"));
    await p.tocca(p.id("mezzo-traghetto"));
    await p.parti("Genova");
    await p.tocca(`document.querySelector('[data-mezzo="traghetto"]')`);
    ok((await p.mete()).length >= 5, "da Genova partono i traghetti per le isole");
    await p.foto("genova");
  },

  async mano(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.parti("TRN");
    await p.aggiungi("aereo OTP");
    await p.foto("pulsante");
    await p.tocca(p.id("apri-mano"));
    ok((await p.titolo()) === "Come prosegui da Bucarest?" && !(await p.visibile("domanda")) && !(await p.visibile("chiudi-giro")), "si apre il modulo e c'e' solo quello");
    await p.foto("modulo");
    await p.tocca(`document.querySelector("#mano [type=submit]")`);
    ok(await p.visibile("mano-errore") && (await p.tappe()).length === 2, "senza arrivo non si aggiunge nulla");
    await p.scrivi("mano-arrivo", "Brasov");
    await p.foto("ricerca");
    await p.tocca(`document.querySelector(".mano-trovato")`);
    await p.scrivi("mano-nome", "Noleggio auto");
    await p.scrivi("mano-ore", "2");
    await p.scrivi("mano-minuti", "30");
    await p.foto("pieno");
    await p.tocca(`document.querySelector("#mano [type=submit]")`);
    ok((await p.tappe()).length === 3 && /^Dove vai da /.test(await p.titolo()), "la tappa c'e' e si prosegue da li'");
    ok(/Noleggio auto · 2 h 30 min · circa \d+ km/.test(await p.js(`${p.id("itinerario")}.textContent`)), "nell'itinerario ci sono nome, durata e km");
    await p.foto("aggiunta");
    await p.tocca(p.id("chiudi-giro"));
    await p.tocca(`[...document.querySelectorAll("#lista .azione")].find((b) => /spostamento tuo/.test(b.textContent))`);
    ok(/Torino/.test(await p.js(`${p.id("mano-arrivo")}.value`)), "tornando a casa l'arrivo e' gia' scritto");
    await p.tocca(p.id("mano-annulla"));
    ok((await p.titolo()) === "Come torni a Torino?", "Annulla torna dov'eri");
    await p.tocca(`[...document.querySelectorAll("#lista .azione")].find((b) => /spostamento tuo/.test(b.textContent))`);
    await p.tocca(`document.querySelector("#mano [type=submit]")`);
    ok((await p.titolo()) === "Il tuo viaggio, completo", "e il viaggio si chiude");
    ok(/Per conto tuo/.test(await p.js(`${p.id("statistiche")}.innerText`)) && /almeno/.test(await p.js(`${p.id("riepilogo-totale")}.innerText`)), "i totali contano anche gli spostamenti a mano");
    await p.foto("completo");
    await p.tocca(`document.querySelectorAll(".tappa-togli")[1]`);
    await p.tocca(`[...document.querySelectorAll("#buco-scelte .azione")].find((b) => /Per conto mio/.test(b.textContent))`);
    ok(await p.js(`${p.id("mano-arrivo")}.disabled`), "per una tratta vuota l'arrivo e' quello della tappa dopo");
    await p.tocca(`document.querySelector("#mano [type=submit]")`);
    ok(!(await p.visibile("buco")) && (await p.tappe()).length === 3, "la tratta vuota e' riempita");
  },

  async condividi(p, ok) {
    await p.vai();
    await p.conTreni();
    await p.tocca(p.id("mezzo-traghetto"));
    await p.parti("Helsinki");
    ok(!(await p.visibile("condividi-testa")), "a viaggio aperto non si condivide");
    await p.aggiungi("traghetto g2673730");
    await p.aggiungi("aereo CPH");
    await p.tocca(p.id("apri-mano"));
    await p.scrivi("mano-arrivo", "Amburgo");
    await p.tocca(`document.querySelector(".mano-trovato")`);
    await p.scrivi("mano-nome", "Passaggio di Anna");
    await p.tocca(`document.querySelector("#mano [type=submit]")`);
    await p.tocca(`document.querySelector('[data-mezzo="treno"]')`);
    await p.tocca(`document.querySelector(".aggiungi")`);
    await p.tocca(`document.querySelector('[data-mezzo="autobus"]')`);
    await p.tocca(`document.querySelector(".aggiungi")`);
    await p.tocca(p.id("chiudi-giro"));
    if (await p.js(`Boolean(document.querySelector(".scegli"))`)) await p.scegli();
    else {
      await p.tocca(`[...document.querySelectorAll("#lista .azione")].find((b) => /spostamento tuo/.test(b.textContent))`);
      await p.tocca(`document.querySelector("#mano [type=submit]")`);
    }
    await p.foto("completo");
    // Il formato "pc" finge il tocco come il telefono: qui serve un computer col mouse.
    if (p.formato === "pc") {
      await p.cmd("Emulation.setTouchEmulationEnabled", { enabled: false });
      await p.js(`${p.id("condividi-testa")}.click()`);
    } else await p.tocca(p.id("condividi-testa"));
    const pronte = () => p.aspetta(`!${p.id("foglio-scarica")}.hidden && [...document.querySelectorAll("#foglio-anteprima img")].every((i) => i.naturalWidth)`, "le immagini pronte");
    const misure = () => p.js(`[...document.querySelectorAll("#foglio-anteprima img")].map((i) => [i.naturalWidth, i.naturalHeight])`);
    const conserva = async (cosa) => {
      const dati = await p.js(`Promise.all([...document.querySelectorAll("#foglio-anteprima img")].map((i) => fetch(i.src).then((r) => r.blob()).then((b) => new Promise((f) => { const l = new FileReader(); l.onload = () => f(l.result.split(",")[1]); l.readAsDataURL(b); }))))`);
      dati.forEach((d, i) => writeFileSync(join(SCHERMATE, `${p.formato}_condividi_IMMAGINE_${cosa}${dati.length > 1 ? `_${i + 1}` : ""}.png`), Buffer.from(d, "base64")));
    };
    const scegli = (pezzo) => p.js(`document.querySelector('[data-pezzo="${pezzo}"]').click()`);
    await pronte();
    const [[largo, alto], ...altre] = await misure();
    ok(!altre.length && largo === 1080 && alto > 1200, `un viaggio normale e' un'immagine sola (${largo} x ${alto})`);
    ok((await p.visibile("foglio-copia-immagine")) === (p.formato === "pc"), "l'immagine si copia dal computer, dal telefono si condivide");
    if (p.formato === "pc") {
      await p.js(`${p.id("foglio-copia-immagine")}.click()`);
      await p.aspetta(`${p.id("foglio-stato")}.textContent`, "l'esito della copia");
      const esito = await p.js(`${p.id("foglio-stato")}.textContent`);
      ok(/copiat/i.test(esito) && !/non/i.test(esito), `la copia riesce (${esito})`);
    }
    await p.foto("foglio");
    await conserva("viaggio");
    for (const pezzo of ["mappa", "lista", "statistiche"]) {
      await scegli(pezzo);
      await pronte();
      ok((await misure()).length === 1, `si condivide solo: ${pezzo}`);
      await conserva(pezzo);
    }
    await scegli("testo");
    ok(/1\. Helsinki > Stoccolma/.test(await p.js(`${p.id("foglio-anteprima")}.innerText`)) && await p.visibile("foglio-copia-testo") && !(await p.visibile("foglio-scarica")), "si condivide solo il testo");
    await p.foto("testo");
    if (p.formato === "pc") await p.cmd("Emulation.setTouchEmulationEnabled", { enabled: true });
    await p.tocca(p.id("foglio-chiudi"));
    ok(!(await p.js(`${p.id("foglio")}.open`)), "e si chiude");

    // Un viaggio lunghissimo: venti voli veri, messi tra quelli salvati.
    await p.js(`(async () => {
      const dati = await (await fetch("dati/dove_vado.json")).json();
      const voli = dati.rotte.filter((r) => r.stato === "attiva");
      const verso = new Set(voli.filter((r) => r.a === "TRN").map((r) => r.da));
      const giro = ["TRN"];
      while (giro.length < 20) {
        const mete = voli.filter((r) => r.da === giro.at(-1) && !giro.includes(r.a) && r.compagnie.length && voli.filter((v) => v.da === r.a).length > 40 && (giro.length < 19 || verso.has(r.a)));
        giro.push(mete[(giro.length * 7) % mete.length].a);
      }
      giro.push("TRN");
      const luoghi = Object.fromEntries(giro.map((c) => [c, { tipo: "aeroporto", nome: c, citta: c, paese: "IT", lat: 45, lon: 9 }]));
      const tappe = giro.map((id, i) => (i ? { id, mezzo: "aereo", da: giro[i - 1] } : { id, mezzo: null, da: null }));
      localStorage.setItem("dove_vado_viaggi", JSON.stringify({ versione: 1, viaggi: [{ id: "lungo", nome: "Torino > … > Torino", fase: "chiuso", ritornoAggiunto: true, raggio: 150, tappe, luoghi }] }));
    })()`);
    await p.vai();
    await p.conTreni();
    await p.tocca(`document.querySelector("#viaggi .viaggio-apri")`);
    if (p.formato === "pc") await p.cmd("Emulation.setTouchEmulationEnabled", { enabled: false });
    await p.js(`${p.id("condividi-testa")}.click()`);
    await pronte();
    const lunghe = await misure();
    ok(lunghe.length > 1 && lunghe.every(([, a]) => a <= 2900), `venti tratte: ${lunghe.length} immagini, nessuna troppo alta (${lunghe.map(([, a]) => a).join(", ")})`);
    await p.foto("lungo");
    await conserva("lungo");
    if (p.formato === "pc") {
      const copia = p.id("foglio-copia-immagine");
      ok(/^Copia la 1 di/.test(await p.js(`${copia}.textContent`)), "dal computer si copiano una alla volta");
      await p.js(`${copia}.click()`);
      await p.aspetta(`/^Copia la 2 di/.test(${copia}.textContent)`, "la seconda da copiare");
    }
    await scegli("mappa");
    await pronte();
    await conserva("lungo_mappa");
  },

  async home(p, ok) {
    await p.vai();
    await p.conTreni();
    ok(await p.js(`!document.body.innerText.includes("Dove_Vado") && document.title === "Dove Vado"`), "il nome e' senza trattino basso");
    await p.parti("TRN");
    await p.aggiungi("aereo OTP");
    await p.tocca(p.id("scheda-aiuto"));
    await p.foto("aiuto");
    await p.tocca(p.id("home"));
    ok((await p.titolo()) === "Da dove parti?" && !(await p.visibile("vista-aiuto")), "da un'altra scheda la casetta porta alla prima schermata");
    await p.tocca(p.id("home"));
    ok(/Riprendi/.test(await p.js(`${p.id("vuoto-azioni")}.innerText`)), "toccandola due volte il viaggio non si perde");
    await p.foto("inizio");
    await p.tocca(`document.querySelector("#vuoto-azioni .azione")`);
    ok((await p.tappe()).join() === "Torino,Bucarest", "e si riprende");
  },

  async salvati(p, ok) {
    await p.vai();
    await p.conTreni();
    ok(!(await p.visibile("viaggi")), "senza viaggi salvati la sezione non c'e'");
    await p.parti("TRN");
    ok(!(await p.visibile("segna")), "con una tappa sola non c'e' nulla da salvare");
    await p.aggiungi("aereo OTP");
    await p.tocca(p.id("segna"));
    ok((await p.js(`${p.id("salva-nome")}.value`)) === "Torino > Bucarest", "il nome proposto e' il percorso");
    await p.foto("modulo");
    await p.tocca(p.id("salva-conferma"));
    ok((await p.js(`${p.id("segna")}.getAttribute("aria-pressed")`)) === "true", "il segnalibro diventa pieno");
    await p.foto("salvato");
    await p.aggiungi("aereo TBS");
    ok((await p.js(`${p.id("segna")}.getAttribute("aria-pressed")`)) === "false", "cambiando il viaggio il segnalibro si svuota");
    await p.tocca(p.id("segna"));
    await p.scrivi("salva-nome", "Verso il Caucaso");
    await p.foto("aggiorna");
    await p.tocca(p.id("salva-nuovo"));
    // Come chiudere e riaprire il browser: la pagina riparte da capo.
    await p.vai();
    await p.conTreni();
    const nomi = () => p.js(`[...document.querySelectorAll("#viaggi .viaggio-apri .viaggio-nome")].map((e) => e.textContent)`);
    ok((await nomi()).join("|") === "Verso il Caucaso|Torino > Bucarest", "dopo aver riaperto la pagina ci sono tutti e due");
    await p.foto("inizio");
    await p.tocca(`document.querySelector("#viaggi .viaggio-apri")`);
    ok((await p.tappe()).join() === "Torino,Bucarest,Tbilisi" && !(await p.visibile("viaggi")), "si riapre com'era");
    await p.tocca(p.id("ricomincia"));
    ok(!/Riprendi/.test(await p.js(`${p.id("vuoto-azioni")}.innerText`)), "salvato, quindi 'Riprendi' non serve");
    await p.tocca(`document.querySelector("#viaggi .tappa-togli")`);
    ok((await nomi()).length === 1, "si toglie");
    await p.foto("tolto");
    await p.tocca(`document.querySelector(".viaggio-tolto .azione")`);
    ok((await nomi())[0] === "Verso il Caucaso", "e si rimette al suo posto");
    // Una rotta e un luogo che i dati non hanno piu'
    await p.js(`(() => {
      const s = JSON.parse(localStorage.getItem("dove_vado_viaggi")), v = s.viaggi[0];
      v.luoghi.ZZZ = { ...v.luoghi.TBS, nome: "Citta' sparita", citta: "Citta' sparita" };
      v.tappe[2].id = "ZZZ"; v.fase = "chiuso";
      localStorage.setItem("dove_vado_viaggi", JSON.stringify(s));
    })()`);
    await p.vai();
    await p.conTreni();
    ok(/Una tratta non è più nei dati/.test(await p.js(`${p.id("viaggi")}.innerText`)), "una tratta sparita e' segnalata");
    await p.tocca(`document.querySelector("#viaggi .viaggio-apri")`);
    ok((await p.tappe()).length === 3 && await p.visibile("riepilogo-spariti"), "e il viaggio si apre lo stesso");
    await p.foto("sparita");
  },

  async senza_autobus(p, ok) {
    await p.cmd("Network.setBlockedURLs", { urls: ["*autobus.json*"] });
    await p.vai();
    await p.conTreni();
    ok(!(await p.visibile("mezzo-autobus")) && await p.visibile("mezzo-treno"), "manca solo l'autobus");
    await p.parti("TRN");
    ok((await p.quante()) === (await p.quante("aereo")) + (await p.quante("treno")) + (await p.quante("traghetto")), "Tutti = la somma dei mezzi");
    await p.foto("mete");
  },

  async senza_terra(p, ok) {
    await p.cmd("Network.setBlockedURLs", { urls: ["*treni.json*", "*autobus.json*", "*traghetti.json*"] });
    await p.vai();
    await dorme(800);
    ok(!(await p.visibile("mezzi")), "senza treni ne' autobus non si sceglie il mezzo");
    await p.parti("TRN");
    await p.aggiungi("aereo OTP");
    ok((await p.tappe()).length === 2 && (await p.mete()).every((m) => m.chiave.startsWith("aereo")), "il sito va avanti con i soli aerei");
    await p.tocca(p.id("ultima-tappa"));
    ok((await p.mete()).length > 0, "'Ultima tappa' funziona anche cosi'");
    await p.foto("mete");
  },
};

// ---------------------------------------------------------------- esecuzione

async function esegui(browser, indirizzo, formato, nome) {
  const esito = { nome: `${formato} · ${nome}`, passati: 0, falliti: [] };
  const ok = (vero, cosa) => { if (vero) esito.passati += 1; else esito.falliti.push(cosa); };
  const pagina = await apriPagina(browser, indirizzo, formato, nome);
  try {
    // Dopo ogni schermata salvata si controllano anche le regole generali.
    const { foto } = pagina;
    pagina.foto = async (cosa) => {
      await foto(cosa);
      const problemi = await pagina.schermataSana();
      ok(!problemi.length, `schermata "${cosa}": ${[...new Set(problemi)].join("; ")}`);
    };
    await SCENARI[nome](pagina, ok);
  } catch (errore) {
    esito.falliti.push(errore.message);
    await pagina.cmd("Page.captureScreenshot", { format: "png" })
      .then(({ data }) => writeFileSync(join(SCHERMATE, `${formato}_${nome}_ERRORE.png`), Buffer.from(data, "base64"))).catch(() => {});
  }
  const veri = pagina.errori.filter((e) => !nome.startsWith("senza_") || !/(treni|autobus|traghetti)\.json|Failed to fetch/.test(e));
  ok(!veri.length, `errori nella pagina: ${veri.join(" | ")}`);
  await pagina.chiudi();
  return esito;
}

const argomenti = process.argv.slice(2);
const parola = argomenti.includes("--solo") ? argomenti[argomenti.indexOf("--solo") + 1] || "" : "";
const formati = Object.keys(FORMATI).filter((f) => !Object.keys(FORMATI).some((x) => argomenti.includes(x)) || argomenti.includes(f));
const nomi = Object.keys(SCENARI).filter((n) => n.includes(parola));

mkdirSync(SCHERMATE, { recursive: true });
const inizio = Date.now();
const server = await avviaServer();
let browser = null;
let falliti = 0;
try {
  browser = await avviaBrowser();
  const lavori = nomi.flatMap((nome) => formati.map((formato) => ({ nome, formato })));
  if (!lavori.length) throw new Error(`Nessuno scenario contiene "${parola}". Ci sono: ${Object.keys(SCENARI).join(", ")}`);
  // Quattro alla volta: e' piu' svelto, e non affatica il computer.
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let lavoro = lavori.shift(); lavoro; lavoro = lavori.shift()) {
      const esito = await esegui(browser, `http://127.0.0.1:${server.address().port}`, lavoro.formato, lavoro.nome);
      falliti += esito.falliti.length;
      console.log(`${esito.falliti.length ? "NO" : "ok"}  ${esito.nome}: ${esito.passati} controlli passati${esito.falliti.length ? `, ${esito.falliti.length} no` : ""}`);
      for (const motivo of esito.falliti) console.log(`      - ${motivo}`);
    }
  }));
} catch (errore) {
  falliti += 1;
  console.log(`ERRORE: ${errore.message}`);
} finally {
  await browser?.chiudi();
  server.close();
}
console.log(`\n${falliti ? `${falliti} controlli NON passati` : "Tutto a posto"} in ${Math.round((Date.now() - inizio) / 1000)} secondi. Le schermate da guardare sono in tests/schermate/`);
process.exitCode = falliti ? 1 : 0;
