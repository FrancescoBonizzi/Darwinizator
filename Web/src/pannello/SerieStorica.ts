import { secondiDaTick } from "../simulazione/configurazione.ts";
import { DIETE, type Dieta, type Tratti } from "../simulazione/dominio.ts";
import type { Simulazione } from "../simulazione/simulazione.ts";
import { distribuzioneTratti, NOMI_TRATTI } from "../simulazione/statistiche.ts";

/** null dove la specie è estinta: nel grafico è un buco, non uno zero. */
type Colonna = (number | null)[];

export interface BandaTratto {
  readonly media: Colonna;
  readonly alto: Colonna;
  readonly basso: Colonna;
}

/** Oltre questo numero i campioni si dimezzano. */
const MASSIMO_CAMPIONI = 1200;

/** I campioni di una simulazione nel tempo, in colonne lunghe uguali e con i tempi strettamente crescenti. */
export class SerieStorica {
  readonly tempi: number[] = [];
  readonly vivi: Record<Dieta, Colonna> = { carnivoro: [], erbivoro: [] };
  readonly tratti = Object.fromEntries(
    NOMI_TRATTI.map((nome) => [nome, { carnivoro: bandaVuota(), erbivoro: bandaVuota() }]),
  ) as Record<keyof Tratti, Record<Dieta, BandaTratto>>;
  /** Cresce a ogni campione: chi disegna la confronta per sapere se c'è qualcosa di nuovo. */
  versione = 0;

  private readonly passi: number[] = [];
  private distanzaMinima = 0;

  /** `finale`: il campione dell'esito, che si tiene anche se cade vicino all'ultimo. */
  registra(simulazione: Simulazione, finale = false): void {
    const passo = simulazione.numeroPasso;
    const ultimo = this.passi[this.passi.length - 1];
    if (ultimo !== undefined && (passo === ultimo || (!finale && passo < ultimo + this.distanzaMinima))) return;

    // Prima di aggiungere e non dopo: il dimezzamento può scartare l'ultimo campione, e quello finale va tenuto.
    if (this.passi.length >= MASSIMO_CAMPIONI) this.dimezza();
    this.passi.push(passo);
    this.tempi.push(secondiDaTick(passo * simulazione.config.durataPassoTick));
    for (const dieta of DIETE) {
      const animali = simulazione.specie(dieta);
      this.vivi[dieta].push(animali.length);
      const distribuzioni = animali.length === 0 ? null : distribuzioneTratti(animali);
      for (const nome of NOMI_TRATTI) {
        const banda = this.tratti[nome][dieta];
        const d = distribuzioni?.[nome];
        banda.media.push(d === undefined ? null : d.media);
        banda.alto.push(d === undefined ? null : d.media + d.deviazioneStandard);
        banda.basso.push(d === undefined ? null : d.media - d.deviazioneStandard);
      }
    }
    ++this.versione;
  }

  /**
   * Tiene un campione su due e raddoppia la distanza dei prossimi: a disegno spento passano centinaia di secondi
   * simulati al secondo, e la memoria e il costo dei grafici crescerebbero senza limite.
   */
  private dimezza(): void {
    for (const colonna of this.colonne()) {
      const tenuti = Math.ceil(colonna.length / 2);
      for (let i = 0; i < tenuti; ++i) colonna[i] = colonna[2 * i]!;
      colonna.length = tenuti;
    }
    this.distanzaMinima = this.passi[1]! - this.passi[0]!;
  }

  private colonne(): Colonna[] {
    const bande = Object.values(this.tratti).flatMap((perSpecie) => Object.values(perSpecie));
    return [
      this.passi,
      this.tempi,
      ...Object.values(this.vivi),
      ...bande.flatMap((banda) => [banda.media, banda.alto, banda.basso]),
    ];
  }
}

function bandaVuota(): BandaTratto {
  return { media: [], alto: [], basso: [] };
}
