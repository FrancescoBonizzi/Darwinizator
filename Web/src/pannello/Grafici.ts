import uPlot from "uplot";
import "uplot/dist/uPlot.min.css";
import { DIETE, type Dieta, type Tratti } from "../simulazione/dominio.ts";
import { NOMI_TRATTI } from "../simulazione/statistiche.ts";
import { crea, scrivi } from "./dom.ts";
import type { SerieStorica } from "./SerieStorica.ts";
import { DESCRIZIONE_TRATTI, durata, NOME_SPECIE, numero } from "./testi.ts";

const ALTEZZA = 150;
// I colori degli animali nel mondo, schiariti quanto basta per leggersi sullo sfondo del pannello anche da chi
// non distingue il rosso dal verde.
const COLORE: Record<Dieta, string> = { carnivoro: "#ff5a5a", erbivoro: "#4a90ff" };
const COLORE_BANDA: Record<Dieta, string> = { carnivoro: "rgb(255 90 90 / 0.2)", erbivoro: "rgb(74 144 255 / 0.2)" };
/** Distanze fra le tacche del tempo, in secondi: quelle di uPlot sono decimali e darebbero 1:40, 3:20. */
const TACCHE_TEMPO = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 1800, 3600, 7200, 18_000, 36_000, 86_400, 864_000];
const COLORE_ASSI = "#9aa7bd";
const COLORE_GRIGLIA = "rgb(154 167 189 / 0.14)";

interface Definizione {
  readonly titolo: string;
  readonly unita: string;
  readonly decimali: number;
  /** Le colonne dopo il tempo: una per specie (i vivi), o alto, basso e media per specie (un tratto). */
  readonly dati: (serie: SerieStorica) => (number | null)[][];
  readonly conBanda: boolean;
}

/** Il grafico dei vivi e uno per tratto, col cursore in comune. */
export class Grafici {
  private readonly grafici: Grafico[];
  private prossimo = 0;

  constructor(contenitore: HTMLElement) {
    const definizioni: Definizione[] = [
      {
        titolo: "Animali vivi",
        unita: "",
        decimali: 0,
        dati: (serie) => DIETE.map((dieta) => serie.vivi[dieta]),
        conBanda: false,
      },
      ...NOMI_TRATTI.map((nome) => definizioneTratto(nome)),
    ];
    this.grafici = definizioni.map((definizione) => new Grafico(contenitore, definizione));
  }

  /** Ridisegna al massimo un grafico per frame, a turno: dieci insieme farebbero saltare il frame. */
  aggiorna(serie: SerieStorica): void {
    for (let i = 0; i < this.grafici.length; ++i) {
      const grafico = this.grafici[(this.prossimo + i) % this.grafici.length]!;
      if (!grafico.arretrato(serie)) continue;
      grafico.disegna(serie);
      this.prossimo = (this.prossimo + i + 1) % this.grafici.length;
      return;
    }
  }

  destroy(): void {
    for (const grafico of this.grafici) grafico.destroy();
  }
}

function definizioneTratto(nome: keyof Tratti): Definizione {
  const { etichetta, unita } = DESCRIZIONE_TRATTI[nome];
  return {
    titolo: etichetta,
    unita,
    decimali: 1,
    dati: (serie) =>
      DIETE.flatMap((dieta) => {
        const banda = serie.tratti[nome][dieta];
        return [banda.alto, banda.basso, banda.media];
      }),
    conBanda: true,
  };
}

class Grafico {
  private readonly definizione: Definizione;
  private readonly scheda = crea("figure", "grafico");
  private readonly valori = new Map<Dieta, HTMLElement>();
  private readonly istante = crea("span", "grafico-istante");
  private readonly uplot: uPlot;
  private readonly osservatore: ResizeObserver;
  private serieDisegnata: SerieStorica | null = null;
  private versioneDisegnata = -1;

  constructor(contenitore: HTMLElement, definizione: Definizione) {
    this.definizione = definizione;

    const testata = crea("figcaption");
    const titolo = crea("span", "grafico-titolo", titoloConUnita(definizione));
    const legenda = crea("span", "grafico-legenda");
    for (const dieta of DIETE) {
      const voce = crea("span", `voce voce--${dieta}`, `${NOME_SPECIE[dieta].plurale} `);
      const valore = crea("strong", "", "–");
      voce.append(valore);
      legenda.append(voce);
      this.valori.set(dieta, valore);
    }
    testata.append(titolo, this.istante, legenda);
    const area = crea("div", "grafico-area");
    this.scheda.append(testata, area);
    contenitore.append(this.scheda);

    this.uplot = new uPlot(this.opzioni(area.clientWidth || 300), [[]], area);
    this.osservatore = new ResizeObserver(() => {
      if (area.clientWidth > 0 && area.clientWidth !== this.uplot.width) {
        this.uplot.setSize({ width: area.clientWidth, height: ALTEZZA });
      }
    });
    this.osservatore.observe(area);
  }

  arretrato(serie: SerieStorica): boolean {
    return serie !== this.serieDisegnata || serie.versione !== this.versioneDisegnata;
  }

  disegna(serie: SerieStorica): void {
    this.serieDisegnata = serie;
    this.versioneDisegnata = serie.versione;
    this.uplot.setData([serie.tempi, ...this.definizione.dati(serie)] as uPlot.AlignedData);
    this.scriviValori();
  }

  destroy(): void {
    this.osservatore.disconnect();
    this.uplot.destroy();
    this.scheda.remove();
  }

  /** I valori sotto il cursore o, senza cursore, gli ultimi. */
  private scriviValori(): void {
    // uPlot muove il cursore già mentre si costruisce, quando non c'è ancora niente da leggere.
    if (this.serieDisegnata === null) return;
    const tempi = this.uplot.data[0];
    const sottoIlCursore = this.uplot.cursor.idx ?? null;
    const indice = sottoIlCursore ?? tempi.length - 1;
    const tempo = tempi[indice];
    scrivi(this.istante, sottoIlCursore === null || tempo === undefined ? "" : `a ${durata(tempo)}`);
    DIETE.forEach((dieta, i) => {
      const valore = this.uplot.data[this.definizione.conBanda ? 3 * i + 3 : i + 1]?.[indice];
      scrivi(this.valori.get(dieta)!, typeof valore === "number" ? numero(valore, this.definizione.decimali) : "–");
    });
  }

  private opzioni(larghezza: number): uPlot.Options {
    const asse: uPlot.Axis = {
      stroke: COLORE_ASSI,
      font: "11px system-ui, sans-serif",
      grid: { stroke: COLORE_GRIGLIA, width: 1 },
      ticks: { show: false },
    };
    const linea = (dieta: Dieta): uPlot.Series => ({ stroke: COLORE[dieta], width: 2, points: { show: false } });
    const bordo: uPlot.Series = { width: 0, points: { show: false } };
    const { conBanda } = this.definizione;

    return {
      width: larghezza,
      height: ALTEZZA,
      padding: [8, 18, 0, 0],
      legend: { show: false },
      cursor: { y: false, drag: { x: false, y: false }, sync: { key: "tempo-simulato" }, points: { size: 8 } },
      scales: { x: { time: false } },
      axes: [
        { ...asse, size: 24, space: 50, incrs: TACCHE_TEMPO, values: (_, tempi) => tempi.map(durata) },
        { ...asse, size: 62, space: 32, values: (_, valori) => valori.map((v) => numero(v, 2)) },
      ],
      series: [{}, ...DIETE.flatMap((dieta) => (conBanda ? [bordo, bordo, linea(dieta)] : [linea(dieta)]))],
      bands: conBanda ? DIETE.map((dieta, i) => ({ series: [3 * i + 1, 3 * i + 2], fill: COLORE_BANDA[dieta] })) : [],
      hooks: { setCursor: [() => this.scriviValori()] },
    };
  }
}

function titoloConUnita({ titolo, unita }: Definizione): string {
  return unita === "" ? titolo : `${titolo}, ${unita}`;
}
