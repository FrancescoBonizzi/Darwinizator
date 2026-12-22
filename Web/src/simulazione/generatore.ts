import type { Casualita } from "./casualita.ts";
import type { Configurazione } from "./configurazione.ts";
import { DIETE, f, Massa, type Animale, type Dieta, type Vegetale } from "./dominio.ts";
import type { Evoluzione } from "./evoluzione.ts";

const COLORI: Record<Dieta, { maschio: string; femmina: string }> = {
  carnivoro: { maschio: "ff0000", femmina: "ff0066" },
  erbivoro: { maschio: "006eff", femmina: "00fff2" },
};
const COLORE_VEGETALE = "228b22";

export class Generatore {
  private readonly config: Configurazione;
  private readonly casualita: Casualita;
  private readonly evoluzione: Evoluzione;
  private numeroProgressivoAnimale = 0;

  constructor(config: Configurazione, casualita: Casualita, evoluzione: Evoluzione) {
    this.config = config;
    this.casualita = casualita;
    this.evoluzione = evoluzione;
  }

  /** Carnivori poi erbivori, su posizioni intere tutte diverse fra loro. */
  creaPopolazione(): Map<Dieta, Animale[]> {
    const coordinate = this.tutteLeCoordinate();
    const popolazione = new Map<Dieta, Animale[]>();
    for (const dieta of DIETE) {
      const animali: Animale[] = [];
      for (let i = 0; i < this.config.fondatori[dieta].quanti; ++i) {
        const [x, y] = this.estraiCoordinata(coordinate);
        animali.push(this.creaAnimale(dieta, COLORI[dieta].maschio, COLORI[dieta].femmina, x, y));
      }
      popolazione.set(dieta, animali);
    }
    return popolazione;
  }

  /** Posizioni intere a caso: un vegetale nuovo può cadere su uno esistente. */
  creaVegetali(quanti: number): Vegetale[] {
    const vegetali: Vegetale[] = [];
    for (let i = 0; i < quanti; ++i) {
      const x = this.casualita.prossimoIntero(0, this.config.larghezzaMondo);
      const y = this.casualita.prossimoIntero(0, this.config.altezzaMondo);
      vegetali.push({
        massa: new Massa(x, y, this.config.latoVegetale, this.config.latoVegetale),
        eta: 0,
        mangiato: false,
        colore: COLORE_VEGETALE,
      });
    }
    return vegetali;
  }

  /** Il figlio nasce nella cella intera della madre. L'energia oltre la sua massima si perde. */
  creaFiglio(padre: Animale, madre: Animale, energia: number): Animale {
    const figlio = this.creaAnimale(
      padre.dieta,
      padre.colore,
      madre.colore,
      Math.trunc(madre.massa.posX),
      Math.trunc(madre.massa.posY),
    );
    figlio.nomePadre = padre.nome;
    figlio.nomeMadre = madre.nome;
    figlio.generazione = Math.max(padre.generazione, madre.generazione) + 1;
    this.evoluzione.ereditaTratti(padre, madre, figlio);
    figlio.energia = Math.min(figlio.energiaMassima, energia);
    return figlio;
  }

  private creaAnimale(dieta: Dieta, coloreMaschio: string, coloreFemmina: string, x: number, y: number): Animale {
    const sesso = this.casualita.prossimoDouble() >= 0.5 ? "maschio" : "femmina";
    ++this.numeroProgressivoAnimale;
    const { latoAnimale } = this.config;
    const tratti = this.config.fondatori[dieta];
    return {
      nome: `A${this.numeroProgressivoAnimale}`,
      dieta,
      sesso,
      colore: sesso === "maschio" ? coloreMaschio : coloreFemmina,
      nomePadre: null,
      nomeMadre: null,
      generazione: 1,
      eta: 0,
      energia: f(tratti.energiaMassima),
      prossimaEtaRiproduzione: f(tratti.intervalloRiproduzione),
      direzioneX: 1,
      direzioneY: 0,
      massa: new Massa(x, y, latoAnimale, latoAnimale),
      durataVita: f(tratti.durataVita),
      velocita: f(tratti.velocita),
      raggioVista: f(tratti.raggioVista),
      attacco: f(tratti.attacco),
      difesa: f(tratti.difesa),
      intervalloRiproduzione: f(tratti.intervalloRiproduzione),
      energiaMassima: f(tratti.energiaMassima),
      sogliaFame: f(tratti.sogliaFame),
    };
  }

  /** Celle codificate come x * altezza + y, x esterno e y interno: l'ordine decide quale cella esce a ogni estrazione. */
  private tutteLeCoordinate(): number[] {
    const { larghezzaMondo, altezzaMondo } = this.config;
    const coordinate = new Array<number>(larghezzaMondo * altezzaMondo);
    for (let x = 0; x < larghezzaMondo; ++x) {
      for (let y = 0; y < altezzaMondo; ++y) {
        coordinate[x * altezzaMondo + y] = x * altezzaMondo + y;
      }
    }
    return coordinate;
  }

  /** Estrazione senza ripetizione: la cella che esce a un certo indice dipende dall'ordine della lista. */
  private estraiCoordinata(coordinate: number[]): [number, number] {
    const indice = this.casualita.prossimoIntero(0, coordinate.length);
    const [cella] = coordinate.splice(indice, 1);
    if (cella === undefined) throw new Error("Coordinate esaurite");
    const altezza = this.config.altezzaMondo;
    return [Math.floor(cella / altezza), cella % altezza];
  }
}
