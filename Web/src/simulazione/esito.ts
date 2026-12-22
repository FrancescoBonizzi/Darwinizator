import type { Simulazione } from "./simulazione.ts";

export type Esito = "estinzione" | "esplosione";

/**
 * Tetto predefinito di animali vivi. L'energia viene solo dai vegetali, che sono limitati: nelle prove ai valori
 * estremi i vivi sono arrivati a 2136. Il tetto difende la pagina da una combinazione non provata.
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
