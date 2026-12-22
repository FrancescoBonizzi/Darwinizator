// WARNING: i valori della simulazione sono a 32 bit e ogni operazione passa da Math.fround; nessun controllo lo
// verifica. Un'operazione senza f() cambia l'esito di ogni seme (età ed energia arrivano alle soglie un passo
// dopo): passare a 64 bit è un cambio da misurare, non una pulizia.
export const f = Math.fround;

export type Dieta = "carnivoro" | "erbivoro";
export type Sesso = "maschio" | "femmina";

/** Ordine di creazione delle specie, quindi l'ordine in cui ogni passo le scorre. */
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

/** Si corre per inseguire la preda e per fuggire, si cammina per tutto il resto. */
export type Andatura = "fermo" | "camminando" | "correndo";

/** I tratti ereditari: il figlio li riceve dai genitori con una mutazione (vedi evoluzione.ts). */
export interface Tratti {
  /** In secondi, come l'età. */
  durataVita: number;
  /** Di corsa, in px/s, nel pieno delle forze. */
  velocita: number;
  /** In px. */
  raggioVista: number;
  attacco: number;
  difesa: number;
  /** Secondi fra un figlio e l'altro. */
  intervalloRiproduzione: number;
  energiaMassima: number;
  sogliaFame: number;
}

export interface Animale extends ConMassa, Tratti {
  readonly nome: string;
  readonly dieta: Dieta;
  readonly sesso: Sesso;
  /** I nomi e non gli animali: un rimando terrebbe in memoria tutti gli antenati. Null per i fondatori. */
  nomePadre: string | null;
  nomeMadre: string | null;
  /** Numero della generazione: 1 per i fondatori, poi il massimo dei genitori più uno. */
  generazione: number;
  /** In secondi. */
  eta: number;
  energia: number;
  prossimaEtaRiproduzione: number;
  /** Dove è diretto, come vettore di lunghezza 1: chi vaga prosegue da lì. */
  direzioneX: number;
  direzioneY: number;
  /** Quella dell'ultimo passo: decide il consumo. */
  andatura: Andatura;
  /** Un predatore l'ha ucciso e mangiato. */
  mangiato: boolean;
}

export interface Vegetale extends ConMassa {
  eta: number;
  mangiato: boolean;
}

export function haFame(animale: Animale): boolean {
  return animale.energia <= animale.sogliaFame;
}
