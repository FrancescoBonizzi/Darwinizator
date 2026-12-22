import type { Simulazione } from "./simulazione.ts";

export type Esito = "estinzione" | "esplosione";

/**
 * Tetto predefinito di animali vivi. Ai valori iniziali non si raggiunge (al massimo 533 vivi in 100 semi da 10
 * minuti), ma con parametri estremi sì: consumi a zero, vegetali al massimo e molti erbivori che si riproducono di
 * continuo.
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
