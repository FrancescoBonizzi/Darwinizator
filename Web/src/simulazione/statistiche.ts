import { haFame, type Animale, type Dieta, type Tratti } from "./dominio.ts";
import type { Simulazione } from "./simulazione.ts";

export const NOMI_TRATTI: readonly (keyof Tratti)[] = [
  "durataVita",
  "velocita",
  "distanzaVista",
  "attacco",
  "difesa",
  "intervalloRiproduzione",
  "energiaMassima",
  "sogliaFame",
  "energiaPerPasto",
];

export interface Distribuzione {
  media: number;
  deviazioneStandard: number;
}

export type DistribuzioneTratti = Record<keyof Tratti, Distribuzione>;

export interface StatisticheGenerazione {
  generazione: number;
  vivi: number;
  tratti: DistribuzioneTratti;
}

export interface StatisticheSpecie {
  vivi: number;
  affamati: number;
  nati: number;
  morti: number;
  /** Solo gli animali vivi in questo momento, raggruppati per generazione. */
  generazioni: StatisticheGenerazione[];
}

export interface Campione {
  secondo: number;
  vegetali: number;
  specie: Record<Dieta, StatisticheSpecie>;
}

export function campiona(s: Simulazione, secondo: number): Campione {
  return {
    secondo,
    vegetali: s.vegetali.length,
    specie: {
      carnivoro: statisticheSpecie(s, "carnivoro"),
      erbivoro: statisticheSpecie(s, "erbivoro"),
    },
  };
}

function statisticheSpecie(s: Simulazione, dieta: Dieta): StatisticheSpecie {
  const animali = s.specie(dieta);
  const perGenerazione = new Map<number, Animale[]>();
  for (const a of animali) {
    const gruppo = perGenerazione.get(a.generazione);
    if (gruppo === undefined) perGenerazione.set(a.generazione, [a]);
    else gruppo.push(a);
  }
  return {
    vivi: animali.length,
    affamati: animali.filter(haFame).length,
    nati: s.contatori[dieta].nati,
    morti: s.contatori[dieta].morti,
    generazioni: [...perGenerazione.entries()]
      .sort(([a], [b]) => a - b)
      .map(([generazione, gruppo]) => ({
        generazione,
        vivi: gruppo.length,
        tratti: distribuzioneTratti(gruppo),
      })),
  };
}

/** WARNING: su un gruppo vuoto media e deviazione sono NaN: la specie estinta la gestisce chi chiama. */
export function distribuzioneTratti(animali: readonly Animale[]): DistribuzioneTratti {
  return Object.fromEntries(
    NOMI_TRATTI.map((nome) => [nome, distribuzione(animali.map((a) => a[nome]))]),
  ) as DistribuzioneTratti;
}

/** Deviazione standard della popolazione (divisore n), non del campione. */
function distribuzione(valori: number[]): Distribuzione {
  const media = valori.reduce((somma, v) => somma + v, 0) / valori.length;
  const varianza = valori.reduce((somma, v) => somma + (v - media) ** 2, 0) / valori.length;
  return { media, deviazioneStandard: Math.sqrt(varianza) };
}
