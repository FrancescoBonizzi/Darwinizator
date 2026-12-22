// Tutti i valori della simulazione: sono le manopole dell'esperimento.

export interface Configurazione {
  readonly larghezzaMondo: number;
  readonly altezzaMondo: number;

  /** Durata di un passo in tick da 100 ns. */
  readonly durataPassoTick: number;
  readonly intervalloGenerazioneVegetaliTick: number;
  readonly intervalloAggiornamentoDatiTick: number;

  readonly popolazionePerSpecie: number;
  readonly numeroVegetali: number;

  /** Quanto rende un pasto dipende dal cibo, non da chi lo mangia: non è un tratto ereditario. */
  readonly energiaPerPastoAnimale: number;
  readonly energiaPerPastoVegetale: number;

  // I tre consumi sono energia al secondo, uguali per le due specie; il costo dell'attacco è per attacco.
  /** Quanto costa vivere a un animale con il CORPO_DI_RIFERIMENTO, anche da fermo. */
  readonly consumoBase: number;
  /** In più, camminando: cresce con la velocità di corsa. NOTE: non cambia con quotaVelocitaCamminando. */
  readonly consumoCamminando: number;
  /** In più, correndo: cresce col quadrato della velocità. */
  readonly consumoCorrendo: number;
  /** Frazione della velocità a cui si cammina: `velocita` è quella di corsa. */
  readonly quotaVelocitaCamminando: number;
  readonly costoEnergeticoAttacco: number;

  /** Valori iniziali dei tratti ereditari. */
  readonly intervalloRiproduzione: number;
  readonly sogliaFame: number;
  readonly energiaMassima: number;
  readonly durataVita: number;
  /** In px/s. */
  readonly velocita: number;
  /** NOTE: è un raggio al quadrato (10000 = 100 px), perché si confronta con distanzaAlQuadrato. */
  readonly distanzaVista: number;
  readonly attacco: number;
  readonly difesa: number;

  readonly invecchiamentoPerPasso: number;
  /** Frazione del tratto: 0,02 è ±2%. Sulla vista, che è al quadrato, vale circa ±1% del raggio. */
  readonly ampiezzaMutazione: number;
  /** Il dado di attacco e di difesa vale da 1 a questo valore escluso. */
  readonly dadoCombattimentoMaxEscluso: number;
  /** Energia lasciata all'animale mangiato: negativa, così risulta morto. */
  readonly energiaAnimaleMangiato: number;
  readonly tolleranzaCollisione: number;
  readonly latoAnimale: number;
  readonly latoVegetale: number;
  /** Età fino alla quale un vegetale compare in dissolvenza (solo grafica). */
  readonly etaComparsaVegetale: number;
}

const TICK_AL_SECONDO = 10_000_000;

/** I tratti per cui i consumi valgono quanto scritto in configurazione. NOTE: fissi, non sono i valori iniziali. */
export const CORPO_DI_RIFERIMENTO = { velocita: 100, energiaMassima: 100, attacco: 5, difesa: 5 } as const;

/** Come si divide il consumo di base: una parte fissa, il resto in proporzione a riserva, attacco e difesa. */
export const PESI_CONSUMO_BASE = { fisso: 0.4, energiaMassima: 0.2, attacco: 0.2, difesa: 0.2 } as const;

export const CONFIGURAZIONE_INIZIALE: Configurazione = {
  larghezzaMondo: 500,
  altezzaMondo: 500,

  // 1/60 s arrotondato al tick.
  durataPassoTick: 166_667,
  intervalloGenerazioneVegetaliTick: 15 * TICK_AL_SECONDO,
  intervalloAggiornamentoDatiTick: 1 * TICK_AL_SECONDO,

  popolazionePerSpecie: 40,
  numeroVegetali: 450,

  energiaPerPastoAnimale: 70,
  energiaPerPastoVegetale: 15,
  consumoBase: 1,
  consumoCamminando: 1,
  consumoCorrendo: 8,
  quotaVelocitaCamminando: 0.4,
  costoEnergeticoAttacco: 0.08,

  intervalloRiproduzione: 3.4,
  sogliaFame: 40,
  energiaMassima: 100,
  durataVita: 30,
  velocita: 100,
  distanzaVista: 10000,
  attacco: 6,
  difesa: 5,

  invecchiamentoPerPasso: 0.01,
  ampiezzaMutazione: 0.02,
  dadoCombattimentoMaxEscluso: 3,
  energiaAnimaleMangiato: -10,
  tolleranzaCollisione: 2,
  latoAnimale: 6,
  latoVegetale: 2,
  etaComparsaVegetale: 0.5,
};

export function secondiDaTick(tick: number): number {
  return tick / TICK_AL_SECONDO;
}
