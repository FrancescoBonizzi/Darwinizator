// Tutti i valori della simulazione: con la fase 2 della roadmap diventano le manopole dell'esperimento.

export interface Configurazione {
  readonly larghezzaMondo: number;
  readonly altezzaMondo: number;

  /** Durata di un passo in tick da 100 ns. */
  readonly durataPassoTick: number;
  readonly intervalloGenerazioneVegetaliTick: number;
  readonly intervalloAggiornamentoDatiTick: number;

  readonly popolazionePerSpecie: number;
  readonly numeroVegetali: number;

  readonly energiaPerPastoAnimale: number;
  readonly energiaPerPastoVegetale: number;
  /** Per passo, indipendente da velocità e distanza. */
  readonly costoEnergeticoMovimento: number;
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
  /** La mutazione è uniforme in [-ampiezza, +ampiezza), in unità assolute. */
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

export const CONFIGURAZIONE_INIZIALE: Configurazione = {
  larghezzaMondo: 500,
  altezzaMondo: 500,

  // 1/60 s arrotondato al tick.
  durataPassoTick: 166_667,
  intervalloGenerazioneVegetaliTick: 15 * TICK_AL_SECONDO,
  intervalloAggiornamentoDatiTick: 1 * TICK_AL_SECONDO,

  popolazionePerSpecie: 25,
  numeroVegetali: 80,

  energiaPerPastoAnimale: 25,
  energiaPerPastoVegetale: 15,
  costoEnergeticoMovimento: 0.05,
  costoEnergeticoAttacco: 0.08,

  intervalloRiproduzione: 5,
  sogliaFame: 50,
  energiaMassima: 100,
  durataVita: 30,
  velocita: 100,
  distanzaVista: 10000,
  attacco: 5,
  difesa: 5,

  invecchiamentoPerPasso: 0.01,
  ampiezzaMutazione: 1,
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
