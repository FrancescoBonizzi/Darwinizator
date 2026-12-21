import type { Simulazione } from "./simulazione.ts";

export type Esito = "estinzione" | "esplosione";

/**
 * Tetto predefinito di animali vivi. Senza un limite inferiore ai tratti l'intervallo di riproduzione può scendere
 * sotto zero, e da lì la popolazione passa da centinaia a centinaia di migliaia in un secondo simulato.
 */
export const TETTO_VIVI = 5000;

/**
 * Perché la simulazione non può continuare, o null se può.
 *
 * WARNING: va controllato dopo ogni passo. Durante un'esplosione i vivi possono quasi raddoppiare a ogni passo: un
 * controllo una volta al secondo arriva quando la pagina è già bloccata.
 */
export function esitoDi(simulazione: Simulazione, tetto: number): Esito | null {
  const vivi = simulazione.specie("carnivoro").length + simulazione.specie("erbivoro").length;
  if (vivi === 0) return "estinzione";
  if (vivi > tetto) return "esplosione";
  return null;
}
