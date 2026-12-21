/** L'elemento con quel selettore: se manca è un errore del markup della pagina, non un caso da gestire. */
export function trova<T extends HTMLElement = HTMLElement>(radice: ParentNode, selettore: string): T {
  const elemento = radice.querySelector<T>(selettore);
  if (elemento === null) throw new Error(`Elemento assente nella pagina: ${selettore}`);
  return elemento;
}

export function crea<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  classe = "",
  testo = "",
): HTMLElementTagNameMap[K] {
  const elemento = document.createElement(tag);
  if (classe !== "") elemento.className = classe;
  if (testo !== "") elemento.textContent = testo;
  return elemento;
}

/** Scrive solo se il testo cambia: questi testi si aggiornano più volte al secondo e quasi sempre sono uguali. */
export function scrivi(elemento: HTMLElement, testo: string): void {
  if (elemento.textContent !== testo) elemento.textContent = testo;
}
