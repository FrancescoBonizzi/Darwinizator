import type { Casualita } from "./casualita.ts";
import { f, type Animale } from "./dominio.ts";

// Evolutionator.cs
export class Evoluzione {
  private readonly casualita: Casualita;
  private readonly ampiezzaMutazione: number;

  constructor(casualita: Casualita, ampiezzaMutazione: number) {
    this.casualita = casualita;
    this.ampiezzaMutazione = ampiezzaMutazione;
  }

  /** WARNING: l'ordine dei tratti è l'ordine delle estrazioni casuali del C#; cambiarlo cambia l'esito di ogni seme. */
  ereditaTratti(padre: Animale, madre: Animale, figlio: Animale): void {
    figlio.durataVita = this.muta(padre.durataVita, madre.durataVita);
    figlio.velocita = this.muta(padre.velocita, madre.velocita);
    figlio.distanzaVista = this.muta(padre.distanzaVista, madre.distanzaVista);
    figlio.attacco = this.muta(padre.attacco, madre.attacco);
    figlio.difesa = this.muta(padre.difesa, madre.difesa);
    figlio.intervalloRiproduzione = this.muta(padre.intervalloRiproduzione, madre.intervalloRiproduzione);
    figlio.energiaMassima = this.muta(padre.energiaMassima, madre.energiaMassima);
    figlio.sogliaFame = this.muta(padre.sogliaFame, madre.sogliaFame);
    figlio.energiaPerPasto = this.muta(padre.energiaPerPasto, madre.energiaPerPasto);
    figlio.prossimaEtaRiproduzione = figlio.intervalloRiproduzione;
  }

  /** La media dei genitori più un valore uniforme in [-ampiezza, +ampiezza), in unità assolute. */
  private muta(a: number, b: number): number {
    const min = -this.ampiezzaMutazione;
    const max = this.ampiezzaMutazione;
    const mutazione = min + this.casualita.prossimoDouble() * (max - min);
    const media = f(f(a + b) / 2);
    return f(media + f(mutazione));
  }
}
