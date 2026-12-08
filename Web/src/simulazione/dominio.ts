// I valori che in C# sono `float` passano da Math.fround a ogni operazione: senza, età ed energia arrivano
// alle soglie un passo dopo (la prima riproduzione al passo 501 invece del 500) e il confronto col C# diverge.
export const f = Math.fround;

export type Dieta = "carnivoro" | "erbivoro";
export type Sesso = "maschio" | "femmina";

/** Ordine di creazione delle specie, quindi l'ordine in cui ogni passo le scorre (come il `Dictionary` del C#). */
export const DIETE: readonly Dieta[] = ["carnivoro", "erbivoro"];

export class Massa {
  posX: number;
  posY: number;
  readonly larghezza: number;
  readonly altezza: number;

  constructor(posX: number, posY: number, larghezza: number, altezza: number) {
    this.posX = f(posX);
    this.posY = f(posY);
    this.larghezza = larghezza;
    this.altezza = altezza;
  }

  get destra(): number {
    return f(this.posX + this.larghezza);
  }

  get basso(): number {
    return f(this.posY + this.altezza);
  }

  /** Bordi che si toccano non contano; la tolleranza restringe entrambi i rettangoli. */
  interseca(altra: Massa, tolleranza = 0): boolean {
    return (
      f(altra.posX + tolleranza) < f(this.destra - tolleranza) &&
      f(this.posX + tolleranza) < f(altra.destra - tolleranza) &&
      f(altra.posY + tolleranza) < f(this.basso - tolleranza) &&
      f(this.posY + tolleranza) < f(altra.basso - tolleranza)
    );
  }
}

export interface ConMassa {
  readonly massa: Massa;
}

/** I tratti ereditari: il figlio li riceve dai genitori con una mutazione (vedi evoluzione.ts). */
export interface Tratti {
  durataVita: number;
  velocita: number;
  distanzaVista: number;
  attacco: number;
  difesa: number;
  intervalloRiproduzione: number;
  energiaMassima: number;
  sogliaFame: number;
  energiaPerPasto: number;
}

export interface Animale extends ConMassa, Tratti {
  readonly nome: string;
  readonly dieta: Dieta;
  readonly sesso: Sesso;
  readonly colore: string;
  padre: Animale | null;
  madre: Animale | null;
  /** Numero della generazione: 1 per i fondatori, poi il massimo dei genitori più uno. */
  generazione: number;
  eta: number;
  energia: number;
  prossimaEtaRiproduzione: number;
}

export interface Vegetale extends ConMassa {
  eta: number;
  mangiato: boolean;
  readonly colore: string;
}

export function haFame(animale: Animale): boolean {
  return animale.energia <= animale.sogliaFame;
}
