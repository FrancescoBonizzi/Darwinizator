import { DIETE, haFame, type Dieta } from "../simulazione/dominio.ts";
import type { Simulazione } from "../simulazione/simulazione.ts";
import { crea, scrivi } from "./dom.ts";
import { NOME_SPECIE, numero } from "./testi.ts";

const RIGHE: readonly { etichetta: string; valore: (s: Simulazione, dieta: Dieta) => number }[] = [
  { etichetta: "Vivi", valore: (s, dieta) => s.specie(dieta).length },
  { etichetta: "Affamati", valore: (s, dieta) => s.specie(dieta).filter(haFame).length },
  { etichetta: "Nati", valore: (s, dieta) => s.contatori[dieta].nati },
  { etichetta: "Morti", valore: (s, dieta) => s.contatori[dieta].morti },
  // La più alta fra i vivi: può scendere, se muore chi la portava.
  {
    etichetta: "Generazione più lunga",
    valore: (s, dieta) => s.specie(dieta).reduce((massima, a) => Math.max(massima, a.generazione), 0),
  },
];

export class Contatori {
  private readonly celle: { cella: HTMLElement; dieta: Dieta; valore: (s: Simulazione, dieta: Dieta) => number }[] = [];

  constructor(tabella: HTMLElement) {
    const testata = crea("tr");
    testata.append(crea("td"));
    for (const dieta of DIETE) {
      const colonna = crea("th", `voce voce--${dieta}`, NOME_SPECIE[dieta].plurale);
      colonna.scope = "col";
      testata.append(colonna);
    }
    const righe = RIGHE.map(({ etichetta, valore }) => {
      const riga = crea("tr");
      const intestazione = crea("th", "", etichetta);
      intestazione.scope = "row";
      riga.append(intestazione);
      for (const dieta of DIETE) {
        const cella = crea("td");
        riga.append(cella);
        this.celle.push({ cella, dieta, valore });
      }
      return riga;
    });
    tabella.replaceChildren(testata, ...righe);
  }

  aggiorna(simulazione: Simulazione): void {
    for (const { cella, dieta, valore } of this.celle) scrivi(cella, numero(valore(simulazione, dieta)));
  }
}
