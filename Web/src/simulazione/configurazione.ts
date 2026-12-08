// Tutti i valori della simulazione, compresi quelli che in C# erano letterali sparsi nei metodi: con la fase 2
// della roadmap diventano le manopole dell'esperimento. Fra parentesi il nome e il file del C#, che è nella
// storia git: commit 29672e2, cartelle Darwinizator/ e GUI/.

export interface Configurazione {
  readonly larghezzaMondo: number; // GUI/Program.cs
  readonly altezzaMondo: number;

  /** Durata di un passo in tick da 100 ns, come `TimeSpan`. */
  readonly durataPassoTick: number;
  readonly intervalloGenerazioneVegetaliTick: number; // IntervalForVegetablesGeneration
  readonly intervalloAggiornamentoDatiTick: number; // raiseDataRefreshTime, GUI/Program.cs

  readonly popolazionePerSpecie: number; // PopulationPerSpecie
  readonly numeroVegetali: number; // NumberOfVegetables

  readonly energiaPerPastoAnimale: number; // EnergyGainForEatingAnimals
  readonly energiaPerPastoVegetale: number; // EnergyGainForEatingPlants
  readonly costoEnergeticoMovimento: number; // EnergyCostForMoving, per passo
  readonly costoEnergeticoAttacco: number; // EnergyCostForAttacking

  /** Valori iniziali dei tratti ereditari. */
  readonly intervalloRiproduzione: number; // IntervalBetweenReproducions
  readonly sogliaFame: number; // EnergyAmountToStartSearchingForFood
  readonly energiaMassima: number; // MaximumEnergy
  readonly durataVita: number; // Lifetime
  readonly velocita: number; // MovementSpeed, px/s
  /** NOTE: è un raggio al quadrato (10000 = 100 px), perché il C# confronta col quadrato della distanza. */
  readonly distanzaVista: number; // SeeDistance
  readonly attacco: number; // AttackPower
  readonly difesa: number; // DefensePower

  readonly invecchiamentoPerPasso: number; // Evaluator.EvaluateAge, 0.01f
  readonly ampiezzaMutazione: number; // Evolutionator, ±1
  /** Il dado di attacco e di difesa vale da 1 a questo valore escluso. */
  readonly dadoCombattimentoMaxEscluso: number; // Evaluator.Attack, Next(1, 3)
  /** Energia lasciata all'animale mangiato: negativa, così risulta morto. */
  readonly energiaAnimaleMangiato: number; // Evaluator.Eat, -10
  readonly tolleranzaCollisione: number; // Evaluator._positioningThreshold
  readonly latoAnimale: number; // Generator, 6
  readonly latoVegetale: number; // Generator, 2
  /** Età fino alla quale un vegetale compare in dissolvenza (solo grafica). */
  readonly etaComparsaVegetale: number; // GUI/HexToColorConverter.cs
}

const TICK_AL_SECONDO = 10_000_000;

export const CONFIGURAZIONE_C_SHARP: Configurazione = {
  larghezzaMondo: 500,
  altezzaMondo: 500,

  // Il passo fisso di MonoGame: TimeSpan.FromTicks(166667), cioè 1/60 s arrotondato al tick.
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
