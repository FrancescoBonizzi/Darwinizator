import type { Casualita } from "./casualita.ts";
import { f, type Animale } from "./dominio.ts";

export class Evoluzione {
  private readonly casualita: Casualita;
  private readonly ampiezzaMutazione: number;

  constructor(casualita: Casualita, ampiezzaMutazione: number) {
    this.casualita = casualita;
    this.ampiezzaMutazione = f(ampiezzaMutazione);
  }

  /** WARNING: l'ordine dei tratti è l'ordine delle estrazioni casuali: cambiarlo cambia l'esito di ogni seme. */
  ereditaTratti(padre: Animale, madre: Animale, figlio: Animale): void {
    figlio.durataVita = this.muta(padre.durataVita, madre.durataVita);
    figlio.velocita = this.muta(padre.velocita, madre.velocita);
    figlio.distanzaVista = this.muta(padre.distanzaVista, madre.distanzaVista);
    figlio.attacco = this.muta(padre.attacco, madre.attacco);
    figlio.difesa = this.muta(padre.difesa, madre.difesa);
    figlio.intervalloRiproduzione = this.muta(padre.intervalloRiproduzione, madre.intervalloRiproduzione);
    figlio.energiaMassima = this.muta(padre.energiaMassima, madre.energiaMassima);
    figlio.sogliaFame = this.muta(padre.sogliaFame, madre.sogliaFame);
    figlio.prossimaEtaRiproduzione = figlio.intervalloRiproduzione;
  }

  /**
   * Il tratto di uno dei due genitori, a caso, con uno scarto uniforme in [-ampiezza, +ampiezza) in proporzione al
   * valore. La media dei genitori dimezzerebbe la varianza a ogni nascita.
   * NOTE: un tratto positivo non arriva mai a zero, e uno a zero ci resta: i fondatori con attacco 0 hanno solo
   * discendenti con attacco 0.
   */
  private muta(delPadre: number, dellaMadre: number): number {
    const ereditato = this.casualita.prossimoDouble() < 0.5 ? delPadre : dellaMadre;
    const scarto = this.casualita.prossimoDouble() * 2 - 1;
    return f(ereditato * f(1 + f(scarto * this.ampiezzaMutazione)));
  }
}
