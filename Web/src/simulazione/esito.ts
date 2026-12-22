import type { Simulazione } from "./simulazione.ts";

export type Esito = "estinzione" | "esplosione";

/**
 * Tetto predefinito di animali vivi. Ai valori iniziali non si raggiunge, ma con parametri estremi (mutazione al 50%)
 * sì: chi muore di parto non paga tutta la nascita, e l'energia che manca nasce dal nulla.
 */
export const TETTO_VIVI = 5000;

/**
 * Perché la simulazione non può continuare, o null se può.
 *
 * WARNING: va controllato dopo ogni passo. In un'esplosione i vivi si moltiplicano in pochi passi: un controllo una
 * volta al secondo può arrivare quando la pagina è già bloccata.
 */
export function esitoDi(simulazione: Simulazione, tetto: number): Esito | null {
  const vivi = simulazione.specie("carnivoro").length + simulazione.specie("erbivoro").length;
  if (vivi === 0) return "estinzione";
  if (vivi > tetto) return "esplosione";
  return null;
}
