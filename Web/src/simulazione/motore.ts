import { secondiDaTick } from "./configurazione.ts";
import { esitoDi, TETTO_VIVI, type Esito } from "./esito.ts";
import type { Simulazione } from "./simulazione.ts";

export type Velocita = 1 | 4 | 16;
export const VELOCITA: readonly Velocita[] = [1, 4, 16];

/** Tempo reale che i passi possono occupare in un frame: il resto serve al disegno, ai grafici e ai comandi. */
const BUDGET_PER_FRAME_MS = 10;

/**
 * Traduce il tempo reale in passi di simulazione. La velocità e il budget decidono solo quanti passi si fanno in un
 * frame, mai come: a parità di seme l'esito è lo stesso.
 */
export class Motore {
  readonly simulazione: Simulazione;
  velocita: Velocita = 1;
  inPausa = false;
  /** Ignora la velocità e fa tutti i passi che stanno nel budget: è il modo a disegno spento. */
  aOltranza = false;
  esito: Esito | null = null;

  private readonly adesso: () => number;
  private readonly durataPassoMs: number;
  private arretratoMs: number;

  // NOTE: l'arretrato parte da mezzo passo e non da zero. A 60 Hz un frame dura quanto un passo, a meno
  // dell'arrotondamento: partendo da zero si alternerebbero frame da nessun passo e da due, e il movimento scatta.

  /** `adesso`: un orologio in ms, da fuori perché il nucleo non conosce l'ambiente in cui gira. */
  constructor(simulazione: Simulazione, adesso: () => number) {
    this.simulazione = simulazione;
    this.adesso = adesso;
    this.durataPassoMs = secondiDaTick(simulazione.config.durataPassoTick) * 1000;
    this.arretratoMs = this.durataPassoMs / 2;
  }

  /** Avanza di un frame durato `trascorsiMs`. */
  avanza(trascorsiMs: number): void {
    if (this.inPausa || this.esito !== null) return;
    const scadenza = this.adesso() + BUDGET_PER_FRAME_MS;

    if (this.aOltranza) {
      do this.passo();
      while (this.esito === null && this.adesso() < scadenza);
      return;
    }

    this.arretratoMs += trascorsiMs * this.velocita;
    while (this.arretratoMs >= this.durataPassoMs && this.esito === null) {
      this.passo();
      this.arretratoMs -= this.durataPassoMs;
      if (this.adesso() >= scadenza) {
        // Il tempo che non ci sta si scarta: recuperarlo renderebbe ogni frame più lungo del precedente.
        this.arretratoMs = this.durataPassoMs / 2;
      }
    }
  }

  private passo(): void {
    this.simulazione.passo();
    this.esito = esitoDi(this.simulazione, TETTO_VIVI);
  }
}
