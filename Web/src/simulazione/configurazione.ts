import type { Dieta, Tratti } from "./dominio.ts";

// Tutti i valori della simulazione: sono le manopole dell'esperimento.

/** Quanti animali aprono la simulazione e con quali tratti. */
export interface Fondatori extends Readonly<Tratti> {
  readonly quanti: number;
}

export interface Configurazione {
  readonly larghezzaMondo: number;
  readonly altezzaMondo: number;

  /** Durata di un passo in tick da 100 ns. */
  readonly durataPassoTick: number;
  readonly intervalloAggiornamentoDatiTick: number;

  /** Le leggi sono uguali per le due specie, i corpi di partenza no. */
  readonly fondatori: Readonly<Record<Dieta, Fondatori>>;
  /** Vegetali all'inizio, e massimo a cui ricrescono. */
  readonly numeroVegetali: number;
  /** Vegetali nuovi al secondo, finché sono meno del massimo. */
  readonly ricrescitaVegetali: number;

  /** Resa di una preda con l'energia massima del CORPO_DI_RIFERIMENTO: una più grande rende di più, in proporzione. */
  readonly energiaPerPastoAnimale: number;
  readonly energiaPerPastoVegetale: number;

  // I tre consumi sono energia al secondo, uguali per le due specie.
  /** Quanto costa vivere a un animale con il CORPO_DI_RIFERIMENTO, anche da fermo. */
  readonly consumoBase: number;
  /** In più, camminando. */
  readonly consumoCamminando: number;
  /** In più, correndo: cresce col quadrato della velocità. */
  readonly consumoCorrendo: number;
  /**
   * In px/s, uguale per tutti. WARNING: legata alla velocità di corsa, chi corre di più trova anche più cibo, e gli
   * erbivori accelerano senza fine pure dove non ci sono predatori.
   */
  readonly velocitaCamminando: number;
  /**
   * Energia al secondo: a chi attacca in proporzione al suo attacco, a chi si difende in proporzione alla sua difesa.
   * Vale quanto scritto per il CORPO_DI_RIFERIMENTO.
   */
  readonly consumoLotta: number;
  /** Energia al secondo tolta a chi perde il confronto fra attacco e difesa, per ogni punto di differenza. */
  readonly dannoLotta: number;

  /** Quanta velocità di corsa manca alla nascita e a fine vita, come frazione: a metà vita non manca niente. */
  readonly caloCorsaEta: number;
  /** Quanta ne manca a energia zero, in proporzione all'energia che manca. */
  readonly caloCorsaDigiuno: number;
  /** Un erbivoro fugge quando il predatore è entro questa frazione della sua vista. */
  readonly quotaVistaFuga: number;
  /** Ogni quanti secondi, in media, chi vaga cambia direzione. */
  readonly intervalloCambioDirezione: number;
  /** Energia con cui nasce un figlio, come frazione dell'energia massima dei genitori, che ne danno metà ciascuno. */
  readonly quotaEnergiaNascita: number;

  /** Frazione del tratto: 0,02 è ±2%. */
  readonly ampiezzaMutazione: number;
  /** Il dado di attacco e di difesa vale da 1 a questo valore escluso. */
  readonly dadoCombattimentoMaxEscluso: number;
  /** Energia lasciata all'animale mangiato: negativa, così risulta morto. */
  readonly energiaAnimaleMangiato: number;
  readonly tolleranzaCollisione: number;
  readonly latoAnimale: number;
  readonly latoVegetale: number;
  /** Secondi di vita in cui un vegetale compare in dissolvenza (solo grafica). */
  readonly etaComparsaVegetale: number;
}

const TICK_AL_SECONDO = 10_000_000;

/** I tratti per cui i consumi valgono quanto scritto in configurazione. NOTE: fissi, non sono i valori iniziali. */
export const CORPO_DI_RIFERIMENTO = {
  velocita: 100,
  energiaMassima: 100,
  attacco: 5,
  difesa: 5,
  raggioVista: 100,
  durataVita: 50,
  intervalloRiproduzione: 8,
} as const;

/**
 * Come si divide il consumo di base: una parte fissa, il resto in proporzione ai tratti. L'intervallo di riproduzione
 * pesa al contrario: tenersi pronti a un figlio più spesso costa di più.
 */
export const PESI_CONSUMO_BASE = {
  fisso: 0.1,
  energiaMassima: 0.2,
  attacco: 0.15,
  difesa: 0.15,
  raggioVista: 0.1,
  durataVita: 0.1,
  fertilita: 0.2,
} as const;

export const CONFIGURAZIONE_INIZIALE: Configurazione = {
  larghezzaMondo: 500,
  altezzaMondo: 500,

  // 1/60 s arrotondato al tick.
  durataPassoTick: 166_667,
  intervalloAggiornamentoDatiTick: 1 * TICK_AL_SECONDO,

  fondatori: {
    carnivoro: {
      quanti: 25,
      durataVita: 50,
      velocita: 175,
      raggioVista: 120,
      attacco: 7,
      difesa: 5,
      intervalloRiproduzione: 12,
      energiaMassima: 100,
      sogliaFame: 50,
    },
    erbivoro: {
      quanti: 65,
      durataVita: 50,
      velocita: 100,
      raggioVista: 100,
      attacco: 5,
      difesa: 5,
      intervalloRiproduzione: 5.3,
      energiaMassima: 100,
      sogliaFame: 50,
    },
  },
  numeroVegetali: 850,
  ricrescitaVegetali: 55,

  energiaPerPastoAnimale: 62,
  energiaPerPastoVegetale: 19,
  consumoBase: 0.9,
  consumoCamminando: 1,
  consumoCorrendo: 3.2,
  velocitaCamminando: 50,
  consumoLotta: 4.8,
  dannoLotta: 60,

  caloCorsaEta: 0.3,
  caloCorsaDigiuno: 0.3,
  quotaVistaFuga: 0.3,
  intervalloCambioDirezione: 2,
  quotaEnergiaNascita: 0.45,

  ampiezzaMutazione: 0.02,
  dadoCombattimentoMaxEscluso: 3,
  energiaAnimaleMangiato: -10,
  tolleranzaCollisione: 2,
  latoAnimale: 6,
  latoVegetale: 2,
  etaComparsaVegetale: 0.8,
};

export function secondiDaTick(tick: number): number {
  return tick / TICK_AL_SECONDO;
}
