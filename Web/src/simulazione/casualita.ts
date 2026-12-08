// Generatore pseudo-casuale con seme (mulberry32). Nella simulazione non si usa mai Math.random: una simulazione
// si ripete dal suo seme, e due varianti si confrontano sullo stesso seme.
//
// Con questo algoritmo e questa derivazione dei flussi il porting è risultato identico al C# a ogni passo
// (confronto in Web/fedelta, commit 29672e2): cambiarli cambia l'esito di ogni seme.
export class Casualita {
  private stato: number;

  constructor(seme: number) {
    this.stato = seme >>> 0;
  }

  prossimoIntero32(): number {
    this.stato = (this.stato + 0x6d2b79f5) >>> 0;
    let t = this.stato;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Come `System.Random.NextDouble`: in [0, 1). */
  prossimoDouble(): number {
    return this.prossimoIntero32() / 4294967296;
  }

  /** Come `System.Random.Next(min, max)`: intero in [min, max), max escluso. */
  prossimoIntero(min: number, maxEscluso: number): number {
    return min + Math.floor(this.prossimoDouble() * (maxEscluso - min));
  }
}

/**
 * In C# ogni classe ha il suo `Random` statico: il generatore, l'evoluzione e il valutatore consumano tre
 * flussi separati. Qui restano tre, derivati dallo stesso seme, perché l'ordine delle estrazioni sia quello
 * del C#.
 */
export interface FlussiCasuali {
  readonly generatore: Casualita;
  readonly evoluzione: Casualita;
  readonly valutatore: Casualita;
}

const INCREMENTO_FLUSSO = 0x9e3779b9;

export function semeDelFlusso(seme: number, indice: number): number {
  return (seme + Math.imul(indice, INCREMENTO_FLUSSO)) >>> 0;
}

export function creaFlussi(seme: number): FlussiCasuali {
  return {
    generatore: new Casualita(semeDelFlusso(seme, 1)),
    evoluzione: new Casualita(semeDelFlusso(seme, 2)),
    valutatore: new Casualita(semeDelFlusso(seme, 3)),
  };
}
