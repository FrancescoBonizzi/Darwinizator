import { Application } from "pixi.js";
import { trova } from "../pannello/dom.ts";
import { riempiLegenda } from "../pannello/legenda.ts";
import { SchermataSimulazione } from "../SchermataSimulazione.ts";
import { CONFIGURAZIONE_INIZIALE } from "../simulazione/configurazione.ts";

const SFONDO_MONDO = "#05080f";
/** Oltre, la memoria del canvas cresce col quadrato senza differenza visibile. */
const RISOLUZIONE_MASSIMA = 4;

// Ogni ingresso nella pagina crea un'Application nuova e ogni uscita la distrugge.
let app: Application | null = null;
let schermata: SchermataSimulazione | null = null;
let osservatoreMisure: ResizeObserver | null = null;

// WARNING: fra l'ingresso e la fine di init si può già essere usciti dalla pagina. Dopo ogni await si controlla di
// essere ancora la sessione corrente, anche nel catch, o una pagina abbandonata agisce su quella nuova.
let sessione = 0;

export async function apriSimulazione(contenitore: HTMLElement): Promise<void> {
  chiudiSimulazione();
  const mia = sessione;
  contenitore.innerHTML = PAGINA;
  const mondo = trova(contenitore, "#mondo");

  const nuova = new Application();
  try {
    // Prima di aspettare Pixi, o riempiendosi sposterebbe in basso ciò che ha sotto.
    riempiLegenda(trova(contenitore, "#legenda"));
    // NOTE: senza WebGPU né WebGL non lancia: ripiega su Canvas 2D. Il catch sotto prende gli altri guasti dell'avvio.
    await nuova.init({
      // PixiJS di suo sceglierebbe WebGL, dove ripiega comunque se il browser non ha WebGPU.
      preference: "webgpu",
      width: CONFIGURAZIONE_INIZIALE.larghezzaMondo,
      height: CONFIGURAZIONE_INIZIALE.altezzaMondo,
      background: SFONDO_MONDO,
      antialias: true,
    });
  } catch (errore) {
    if (mia !== sessione) return;
    console.error(errore);
    mostraErrore(contenitore);
    return;
  }
  if (mia !== sessione) {
    nuova.destroy(true, { children: true });
    return;
  }

  app = nuova;
  // Pixi scrive touch-action: none sul canvas, e su un telefono la pagina non scorrerebbe partendo dal mondo.
  app.canvas.style.touchAction = "manipulation";
  mondo.prepend(app.canvas);
  osservatoreMisure = new ResizeObserver(() => adattaRisoluzione(mondo));
  osservatoreMisure.observe(mondo);
  adattaRisoluzione(mondo);
  try {
    schermata = new SchermataSimulazione(app, contenitore);
  } catch (errore) {
    console.error(errore);
    chiudiSimulazione();
    mostraErrore(contenitore);
    return;
  }
  // NOTE: sempre deltaMS, che Pixi taglia a 100 ms. A scheda nascosta il browser non chiama il ticker, e col taglio
  // al ritorno non c'è un salto da recuperare: la simulazione resta ferma da sé.
  app.ticker.add((ticker) => schermata?.aggiorna(ticker.deltaMS));
  // Solo in sviluppo: serve a confrontare lo stato della pagina con quello del runner in Node.
  if (import.meta.env.DEV) Object.assign(window, { schermata });
}

export function chiudiSimulazione(): void {
  sessione++;
  osservatoreMisure?.disconnect();
  osservatoreMisure = null;
  schermata?.destroy();
  schermata = null;
  app?.destroy(true, { children: true });
  app = null;
}

/** Il mondo resta di misura fissa: cambia quanti pixel veri lo disegnano, uno per pixel dello schermo. */
function adattaRisoluzione(mondo: HTMLElement): void {
  if (app === null || mondo.clientWidth === 0) return;
  const { width, height } = app.screen;
  const risoluzione = Math.min((mondo.clientWidth * window.devicePixelRatio) / width, RISOLUZIONE_MASSIMA);
  app.renderer.resize(width, height, risoluzione);
}

function mostraErrore(contenitore: HTMLElement): void {
  contenitore.innerHTML = `
    <main class="page">
      <h1 class="title">Darwinizator</h1>
      <p role="alert">La simulazione non riesce a partire in questo browser. Controlla che l'accelerazione hardware sia attiva.</p>
      <nav class="actions"><a class="button" href="#/">Torna all'inizio</a></nav>
    </main>
  `;
}

const PAGINA = `
  <main class="simulazione">
    <section class="colonna-mondo" aria-label="Mondo">
      <div id="mondo" class="mondo">
        <p id="avviso-disegno" class="avviso-disegno" hidden>Disegno spento</p>
        <p id="avviso" class="avviso" role="status" hidden></p>
      </div>
      <div class="comandi">
        <button type="button" id="pausa" class="comando comando--principale">Pausa</button>
        <div id="velocita" class="gruppo" role="group" aria-label="Velocità"></div>
        <button type="button" id="nomi" class="comando">Nomi</button>
        <button type="button" id="disegno" class="comando">Disegno</button>
      </div>
      <dl class="misure">
        <div><dt>Tempo simulato</dt><dd id="tempo">0:00</dd></div>
        <div><dt>Velocità effettiva</dt><dd id="velocita-effettiva">–</dd></div>
        <div><dt>Vegetali</dt><dd id="vegetali">0</dd></div>
      </dl>
    </section>

    <div class="colonna-pannello">
      <div class="affiancati">
        <section class="riquadro">
          <h2>Popolazione</h2>
          <table id="contatori" class="contatori"></table>
        </section>
        <section class="riquadro">
          <h2>Animale</h2>
          <div id="scheda" class="scheda"></div>
        </section>
      </div>
      <section class="riquadro">
        <h2>Cosa guardare</h2>
        <p>
          Ogni figlio somiglia ai genitori, con piccole differenze casuali. Chi se la cava meglio lascia più figli, e i
          tratti utili si diffondono. Dopo venti minuti simulati (a ×16 poco più di un minuto vero) gli erbivori vedono
          più lontano: si legge nei grafici.
        </p>
        <ul id="legenda" class="legenda" role="list" aria-label="Legenda"></ul>
      </section>
      <form id="avvio" class="riquadro">
        <h2>Nuova simulazione</h2>
        <div class="riga-seme">
          <label class="campo-seme">
            <span>Seme</span>
            <input id="seme" name="seme" inputmode="numeric" autocomplete="off" aria-describedby="errore-seme" />
          </label>
          <button type="button" id="seme-a-caso" class="comando">A caso</button>
          <button type="submit" class="comando comando--principale">Nuova simulazione</button>
        </div>
        <span id="errore-seme" class="errore-campo"></span>
        <details id="parametri">
          <summary>Parametri iniziali</summary>
          <div id="gruppi-parametri" class="gruppi-parametri"></div>
          <button type="button" id="ripristina" class="comando">Ripristina i valori iniziali</button>
        </details>
      </form>
      <section class="riquadro">
        <h2>Nel tempo</h2>
        <p class="nota">Per ogni tratto, la media dei vivi e la fascia di una deviazione standard sopra e sotto.</p>
        <div id="grafici" class="grafici"></div>
      </section>
    </div>
  </main>
`;
