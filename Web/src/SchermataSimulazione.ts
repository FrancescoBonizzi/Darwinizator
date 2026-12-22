import type { Application } from "pixi.js";
import { VistaMondo } from "./mondo/VistaMondo.ts";
import { Contatori } from "./pannello/Contatori.ts";
import { crea, scrivi, trova } from "./pannello/dom.ts";
import { Grafici } from "./pannello/Grafici.ts";
import { ModuloAvvio } from "./pannello/ModuloAvvio.ts";
import { SchedaAnimale } from "./pannello/SchedaAnimale.ts";
import { SerieStorica } from "./pannello/SerieStorica.ts";
import { durata, numero } from "./pannello/testi.ts";
import { secondiDaTick, type Configurazione } from "./simulazione/configurazione.ts";
import type { Animale } from "./simulazione/dominio.ts";
import { TETTO_VIVI } from "./simulazione/esito.ts";
import { Motore, VELOCITA, type Velocita } from "./simulazione/motore.ts";
import { Simulazione } from "./simulazione/simulazione.ts";

/** Ogni quanto si riscrivono i testi del pannello: a ogni frame non si leggerebbero. */
const INTERVALLO_TESTI_MS = 100;
/** Finestra su cui si misura la velocità effettiva. */
const FINESTRA_VELOCITA_MS = 1000;

/** Tutto ciò che appartiene a una simulazione, e che «Nuova simulazione» sostituisce in blocco. */
interface InCorso {
  readonly motore: Motore;
  readonly vista: VistaMondo;
  readonly serie: SerieStorica;
}

/** Tiene insieme simulazione, mondo e pannello. Velocità, nomi e disegno valgono anche per la simulazione dopo. */
export class SchermataSimulazione {
  private readonly app: Application;
  private readonly mondo: HTMLElement;
  private readonly avviso: HTMLElement;
  private readonly avvisoDisegno: HTMLElement;
  private readonly tempo: HTMLElement;
  private readonly velocitaEffettiva: HTMLElement;
  private readonly vegetali: HTMLElement;
  private readonly pulsantePausa: HTMLButtonElement;
  private readonly pulsanteNomi: HTMLButtonElement;
  private readonly pulsanteDisegno: HTMLButtonElement;
  private readonly pulsantiVelocita = new Map<Velocita, HTMLButtonElement>();
  private readonly contatori: Contatori;
  private readonly scheda: SchedaAnimale;
  private readonly grafici: Grafici;

  private corso: InCorso | null = null;
  private selezionato: Animale | null = null;
  private velocita: Velocita = 1;
  private nomi = false;
  private disegno = true;
  /** Dopo un errore lo stato può essere a metà di un passo: si riparte solo con una simulazione nuova. */
  private guasta = false;
  private msDagliUltimiTesti = 0;
  private misuraVelocita = { daMs: 0, daPasso: 0 };

  constructor(app: Application, radice: HTMLElement) {
    this.app = app;
    this.mondo = trova(radice, "#mondo");
    this.avviso = trova(radice, "#avviso");
    this.avvisoDisegno = trova(radice, "#avviso-disegno");
    this.tempo = trova(radice, "#tempo");
    this.velocitaEffettiva = trova(radice, "#velocita-effettiva");
    this.vegetali = trova(radice, "#vegetali");
    this.pulsantePausa = trova<HTMLButtonElement>(radice, "#pausa");
    this.pulsanteNomi = trova<HTMLButtonElement>(radice, "#nomi");
    this.pulsanteDisegno = trova<HTMLButtonElement>(radice, "#disegno");
    this.contatori = new Contatori(trova(radice, "#contatori"));
    this.scheda = new SchedaAnimale(trova(radice, "#scheda"), (genitore) => this.seleziona(genitore));
    this.grafici = new Grafici(trova(radice, "#grafici"));

    this.pulsantePausa.addEventListener("click", () => this.alternaPausa());
    this.pulsanteNomi.addEventListener("click", () => {
      this.nomi = !this.nomi;
      this.applicaComandi();
    });
    this.pulsanteDisegno.addEventListener("click", () => {
      this.disegno = !this.disegno;
      this.applicaComandi();
    });
    for (const velocita of VELOCITA) {
      const pulsante = crea("button", "comando", `×${velocita}`);
      pulsante.type = "button";
      pulsante.addEventListener("click", () => {
        this.velocita = velocita;
        this.applicaComandi();
      });
      trova(radice, "#velocita").append(pulsante);
      this.pulsantiVelocita.set(velocita, pulsante);
    }
    app.canvas.addEventListener("click", (evento) => this.alClic(evento));

    const modulo = new ModuloAvvio(trova<HTMLFormElement>(radice, "#avvio"), (seme, config) => this.avvia(seme, config));
    const iniziale = modulo.leggi();
    if (iniziale === null) throw new Error("I valori iniziali del modulo non rispettano i loro stessi limiti");
    this.avvia(iniziale.seme, iniziale.config);
  }

  /** La simulazione in corso: la leggono le prove in sviluppo. */
  get simulazione(): Simulazione | null {
    return this.corso?.motore.simulazione ?? null;
  }

  aggiorna(trascorsiMs: number): void {
    if (this.corso === null || this.guasta) return;
    // WARNING: un'eccezione che esce da qui ferma il ticker di Pixi in silenzio, con i pulsanti che sembrano vivi.
    try {
      this.aggiornaFrame(this.corso, trascorsiMs);
    } catch (errore) {
      console.error(errore);
      this.guasta = true;
      this.mostraAvviso("La simulazione si è fermata per un errore. Avviane una nuova.");
      this.applicaComandi();
    }
  }

  destroy(): void {
    this.grafici.destroy();
    this.corso?.vista.destroy();
    this.corso = null;
  }

  private avvia(seme: number, config: Configurazione): void {
    let nuova: InCorso;
    try {
      // Prima si costruisce la nuova: se fallisce, quella in corso resta intera.
      const simulazione = new Simulazione(config, seme);
      const serie = new SerieStorica();
      serie.registra(simulazione);
      // Chiamato dentro il passo, anche più volte per frame: accumula soltanto, a disegnare ci pensa il frame.
      simulazione.allAggiornamentoDati(() => serie.registra(simulazione));
      const motore = new Motore(simulazione, () => performance.now());
      nuova = { motore, serie, vista: new VistaMondo(this.app, simulazione) };
    } catch (errore) {
      console.error(errore);
      this.mostraAvviso("Con questi parametri la simulazione non può partire.");
      return;
    }
    this.corso?.vista.destroy();
    this.corso = nuova;
    this.selezionato = null;
    this.guasta = false;
    this.avviso.hidden = true;
    this.misuraVelocita = { daMs: performance.now(), daPasso: 0 };
    scrivi(this.velocitaEffettiva, "–");
    this.applicaComandi();
    this.aggiornaTesti(nuova);
  }

  private aggiornaFrame(corso: InCorso, trascorsiMs: number): void {
    const { motore, vista, serie } = corso;
    const eraFinita = motore.esito !== null;
    motore.avanza(trascorsiMs);
    if (motore.esito !== null && !eraFinita) this.alTermine(corso);

    if (this.disegno) vista.aggiorna(this.selezionato, motore.inPausa ? 0 : trascorsiMs);
    this.grafici.aggiorna(serie);

    this.msDagliUltimiTesti += trascorsiMs;
    if (this.msDagliUltimiTesti >= INTERVALLO_TESTI_MS) {
      this.msDagliUltimiTesti = 0;
      this.aggiornaTesti(corso);
    }
  }

  private alTermine({ motore, serie }: InCorso): void {
    serie.registra(motore.simulazione, true);
    const quando = durata(secondiSimulati(motore.simulazione));
    this.mostraAvviso(
      motore.esito === "estinzione"
        ? `Estinzione: dopo ${quando} non resta nessun animale.`
        : `Esplosione: dopo ${quando} gli animali vivi superano ${numero(TETTO_VIVI)}, la simulazione si ferma.`,
    );
    this.applicaComandi();
  }

  private aggiornaTesti({ motore }: InCorso): void {
    const { simulazione } = motore;
    scrivi(this.tempo, durata(secondiSimulati(simulazione)));
    scrivi(this.vegetali, numero(simulazione.vegetali.length));
    this.contatori.aggiorna(simulazione);
    this.scheda.aggiorna(simulazione, this.selezionato);

    const adesso = performance.now();
    const trascorsi = adesso - this.misuraVelocita.daMs;
    if (trascorsi < FINESTRA_VELOCITA_MS) return;
    const passi = simulazione.numeroPasso - this.misuraVelocita.daPasso;
    const simulatiMs = secondiDaTick(passi * simulazione.config.durataPassoTick) * 1000;
    const ferma = motore.inPausa || motore.esito !== null;
    scrivi(this.velocitaEffettiva, ferma ? "ferma" : `×${numero(simulatiMs / trascorsi, 1)}`);
    this.misuraVelocita = { daMs: adesso, daPasso: simulazione.numeroPasso };
  }

  private alternaPausa(): void {
    if (this.corso === null) return;
    this.corso.motore.inPausa = !this.corso.motore.inPausa;
    this.applicaComandi();
  }

  private seleziona(animale: Animale | null): void {
    this.selezionato = animale;
    if (this.corso !== null) this.aggiornaTesti(this.corso);
  }

  private alClic(evento: MouseEvent): void {
    if (this.corso === null || !this.disegno) return;
    const canvas = this.app.canvas;
    const x = (evento.offsetX / canvas.clientWidth) * this.app.screen.width;
    const y = (evento.offsetY / canvas.clientHeight) * this.app.screen.height;
    this.seleziona(this.corso.vista.animaleVicino(x, y));
  }

  /** Porta i comandi sulla simulazione in corso, e sui pulsanti lo stato che ne risulta. */
  private applicaComandi(): void {
    if (this.corso === null) return;
    const { motore, vista } = this.corso;
    motore.velocita = this.velocita;
    motore.aOltranza = !this.disegno;
    vista.nomiVisibili = this.nomi;
    if (!this.disegno) vista.svuota();

    const finita = this.guasta || motore.esito !== null;
    this.pulsantePausa.disabled = finita;
    scrivi(this.pulsantePausa, motore.inPausa ? "Riprendi" : "Pausa");
    premuto(this.pulsanteNomi, this.nomi);
    this.pulsanteNomi.disabled = !this.disegno;
    premuto(this.pulsanteDisegno, this.disegno);
    for (const [velocita, pulsante] of this.pulsantiVelocita) {
      premuto(pulsante, this.disegno && velocita === this.velocita);
      pulsante.disabled = !this.disegno;
    }
    this.avvisoDisegno.hidden = this.disegno;
    this.mondo.classList.toggle("mondo--spento", !this.disegno);
  }

  private mostraAvviso(testo: string): void {
    this.avviso.textContent = testo;
    this.avviso.hidden = false;
  }
}

function premuto(pulsante: HTMLButtonElement, stato: boolean): void {
  pulsante.setAttribute("aria-pressed", String(stato));
}

function secondiSimulati(simulazione: Simulazione): number {
  return secondiDaTick(simulazione.numeroPasso * simulazione.config.durataPassoTick);
}
