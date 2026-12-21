import type { Dieta, Tratti } from "../simulazione/dominio.ts";

interface DescrizioneTratto {
  readonly etichetta: string;
  readonly unita: string;
}

// NOTE: i valori si mostrano come stanno nel nucleo. Durata della vita e intervallo di riproduzione hanno l'unità
// dell'età (0,01 per passo, non secondi) e la vista è un raggio al quadrato: le unità si rivedono con la fase 2.
export const DESCRIZIONE_TRATTI: Record<keyof Tratti, DescrizioneTratto> = {
  durataVita: { etichetta: "Durata della vita", unita: "" },
  velocita: { etichetta: "Velocità", unita: "px/s" },
  distanzaVista: { etichetta: "Vista al quadrato", unita: "px²" },
  attacco: { etichetta: "Attacco", unita: "" },
  difesa: { etichetta: "Difesa", unita: "" },
  intervalloRiproduzione: { etichetta: "Intervallo di riproduzione", unita: "" },
  energiaMassima: { etichetta: "Energia massima", unita: "" },
  sogliaFame: { etichetta: "Soglia della fame", unita: "" },
  energiaPerPasto: { etichetta: "Energia per pasto", unita: "" },
};

export const NOME_SPECIE: Record<Dieta, { singolare: string; plurale: string }> = {
  carnivoro: { singolare: "Carnivoro", plurale: "Carnivori" },
  erbivoro: { singolare: "Erbivoro", plurale: "Erbivori" },
};

const formati = new Map<number, Intl.NumberFormat>();

export function numero(valore: number, decimali = 0): string {
  let formato = formati.get(decimali);
  if (formato === undefined) {
    formato = new Intl.NumberFormat("it-IT", { maximumFractionDigits: decimali });
    formati.set(decimali, formato);
  }
  return formato.format(valore);
}

export function conUnita(valore: string, unita: string): string {
  return unita === "" ? valore : `${valore} ${unita}`;
}

/** Secondi simulati come minuti e secondi: 97 → «1:37». */
export function durata(secondi: number): string {
  const interi = Math.floor(secondi);
  return `${Math.floor(interi / 60)}:${String(interi % 60).padStart(2, "0")}`;
}
