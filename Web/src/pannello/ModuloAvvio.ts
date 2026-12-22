import { CONFIGURAZIONE_INIZIALE, type Configurazione } from "../simulazione/configurazione.ts";
import { crea, trova } from "./dom.ts";
import { DESCRIZIONE_TRATTI, numero } from "./testi.ts";

const SEME_MASSIMO = 0xffffffff;
const TICK_AL_SECONDO = 10_000_000;

interface Parametro {
  readonly chiave: keyof Configurazione;
  readonly etichetta: string;
  readonly unita?: string;
  readonly minimo: number;
  readonly massimo: number;
  readonly intero?: boolean;
  /** Fra il valore della configurazione e quello mostrato: solo dove l'andata e ritorno è esatta. */
  readonly inMostra?: (valore: number) => number;
  readonly daMostra?: (valore: number) => number;
}

const PERCENTUALE = {
  inMostra: (frazione: number): number => frazione * 100,
  daMostra: (percento: number): number => percento / 100,
};

// NOTE: i valori si mostrano come stanno nella configurazione, senza convertire l'età in secondi: il passo non è un
// numero tondo di secondi, e rileggere un valore arrotondato cambierebbe l'esito del seme senza che nessuno abbia
// toccato il campo.
//
// I limiti tengono fuori ciò che manda in errore la simulazione; i valori estremi dentro i limiti possono comunque
// farla estinguere o esplodere in pochi passi. Restano fuori dal modulo le misure del mondo e degli
// esseri, la durata del passo e i valori interni.
const GRUPPI: readonly { titolo: string; parametri: readonly Parametro[] }[] = [
  {
    titolo: "Popolazione",
    parametri: [
      { chiave: "popolazionePerSpecie", etichetta: "Fondatori per specie", minimo: 1, massimo: 500, intero: true },
      { chiave: "numeroVegetali", etichetta: "Vegetali", minimo: 0, massimo: 2000, intero: true },
      {
        chiave: "intervalloGenerazioneVegetaliTick",
        etichetta: "Ricrescita dei vegetali",
        unita: "s",
        minimo: 1,
        massimo: 600,
        inMostra: (tick) => tick / TICK_AL_SECONDO,
        daMostra: (secondi) => Math.round(secondi * TICK_AL_SECONDO),
      },
    ],
  },
  {
    titolo: "Energia e movimento",
    parametri: [
      { chiave: "energiaPerPastoAnimale", etichetta: "Pasto di un carnivoro", minimo: 0, massimo: 1000 },
      { chiave: "energiaPerPastoVegetale", etichetta: "Pasto di un erbivoro", minimo: 0, massimo: 1000 },
      { chiave: "consumoBase", etichetta: "Consumo di base", unita: "al s", minimo: 0, massimo: 100 },
      { chiave: "consumoCamminando", etichetta: "Consumo camminando", unita: "al s", minimo: 0, massimo: 100 },
      { chiave: "consumoCorrendo", etichetta: "Consumo correndo", unita: "al s", minimo: 0, massimo: 100 },
      {
        chiave: "quotaVelocitaCamminando",
        etichetta: "Velocità camminando",
        unita: "% della corsa",
        minimo: 0,
        massimo: 100,
        ...PERCENTUALE,
      },
      { chiave: "costoEnergeticoAttacco", etichetta: "Costo dell'attacco", minimo: 0, massimo: 100 },
    ],
  },
  {
    titolo: "Tratti dei fondatori",
    parametri: [
      { chiave: "durataVita", ...DESCRIZIONE_TRATTI.durataVita, minimo: 1, massimo: 1000 },
      { chiave: "velocita", ...DESCRIZIONE_TRATTI.velocita, minimo: 0, massimo: 1000 },
      { chiave: "distanzaVista", ...DESCRIZIONE_TRATTI.distanzaVista, minimo: 0, massimo: 500_000 },
      { chiave: "attacco", ...DESCRIZIONE_TRATTI.attacco, minimo: 0, massimo: 100 },
      { chiave: "difesa", ...DESCRIZIONE_TRATTI.difesa, minimo: 0, massimo: 100 },
      { chiave: "intervalloRiproduzione", ...DESCRIZIONE_TRATTI.intervalloRiproduzione, minimo: 1, massimo: 1000 },
      { chiave: "energiaMassima", ...DESCRIZIONE_TRATTI.energiaMassima, minimo: 1, massimo: 1000 },
      { chiave: "sogliaFame", ...DESCRIZIONE_TRATTI.sogliaFame, minimo: 0, massimo: 1000 },
    ],
  },
  {
    titolo: "Evoluzione",
    parametri: [
      // Oltre il 100% un tratto potrebbe scendere sotto zero.
      { chiave: "ampiezzaMutazione", etichetta: "Mutazione", unita: "± %", minimo: 0, massimo: 50, ...PERCENTUALE },
      { chiave: "invecchiamentoPerPasso", etichetta: "Invecchiamento", unita: "a passo", minimo: 0.001, massimo: 1 },
      {
        chiave: "dadoCombattimentoMaxEscluso",
        etichetta: "Facce del dado di combattimento",
        minimo: 1,
        massimo: 100,
        intero: true,
        inMostra: (maxEscluso) => maxEscluso - 1,
        daMostra: (facce) => facce + 1,
      },
    ],
  },
];

/** Un campo numerico col suo messaggio d'errore. */
class CampoNumerico {
  readonly input: HTMLInputElement;
  private readonly errore: HTMLElement;
  private readonly minimo: number;
  private readonly massimo: number;
  private readonly intero: boolean;

  constructor(input: HTMLInputElement, errore: HTMLElement, minimo: number, massimo: number, intero: boolean) {
    this.input = input;
    this.errore = errore;
    this.minimo = minimo;
    this.massimo = massimo;
    this.intero = intero;
    input.type = "number";
    input.min = String(minimo);
    input.max = String(massimo);
    input.step = intero ? "1" : "any";
    input.required = true;
    input.addEventListener("input", () => this.leggi());
  }

  /** Il valore, o null se non è valido: in quel caso il motivo compare accanto al campo. */
  leggi(): number | null {
    // valueAsNumber e non Number(value): un campo vuoto darebbe 0.
    const valore = this.input.valueAsNumber;
    const valido =
      Number.isFinite(valore) &&
      valore >= this.minimo &&
      valore <= this.massimo &&
      (!this.intero || Number.isInteger(valore));
    this.input.setAttribute("aria-invalid", String(!valido));
    this.errore.textContent = valido
      ? ""
      : `${this.intero ? "Un intero da" : "Da"} ${numero(this.minimo, 3)} a ${numero(this.massimo)}`;
    return valido ? valore : null;
  }

  scrivi(valore: number): void {
    this.input.value = String(valore);
    this.leggi();
  }
}

/** Seme e parametri iniziali della prossima simulazione. */
export class ModuloAvvio {
  private readonly seme: CampoNumerico;
  private readonly parametri: { parametro: Parametro; campo: CampoNumerico }[] = [];
  private readonly dettagli: HTMLDetailsElement;

  constructor(modulo: HTMLFormElement, alAvvio: (seme: number, config: Configurazione) => void) {
    this.seme = new CampoNumerico(
      trova<HTMLInputElement>(modulo, "#seme"),
      trova(modulo, "#errore-seme"),
      0,
      SEME_MASSIMO,
      true,
    );
    this.dettagli = trova<HTMLDetailsElement>(modulo, "#parametri");
    const gruppi = trova(modulo, "#gruppi-parametri");
    for (const { titolo, parametri } of GRUPPI) {
      const gruppo = crea("fieldset");
      gruppo.append(crea("legend", "", titolo), ...parametri.map((parametro) => this.creaCampo(parametro)));
      gruppi.append(gruppo);
    }
    this.ripristina();
    this.semeACaso();

    trova(modulo, "#seme-a-caso").addEventListener("click", () => this.semeACaso());
    trova(modulo, "#ripristina").addEventListener("click", () => this.ripristina());
    // La validazione è questa e non quella del browser: un campo dentro un <details> chiuso non può ricevere il
    // fuoco, e il browser rifiuterebbe l'invio senza dire perché.
    modulo.noValidate = true;
    modulo.addEventListener("submit", (evento) => {
      evento.preventDefault();
      const letto = this.leggi();
      if (letto !== null) alAvvio(letto.seme, letto.config);
    });
  }

  /** Seme e configurazione nei campi, o null: allora il primo campo sbagliato è visibile e ha il fuoco. */
  leggi(): { seme: number; config: Configurazione } | null {
    const seme = this.seme.leggi();
    const valori: Partial<Record<keyof Configurazione, number>> = {};
    let sbagliato: CampoNumerico | null = seme === null ? this.seme : null;
    for (const { parametro, campo } of this.parametri) {
      const valore = campo.leggi();
      if (valore === null) {
        if (sbagliato === null) this.dettagli.open = true;
        sbagliato ??= campo;
      } else {
        valori[parametro.chiave] = parametro.daMostra?.(valore) ?? valore;
      }
    }
    if (seme === null || sbagliato !== null) {
      sbagliato?.input.focus();
      return null;
    }
    return { seme, config: { ...CONFIGURAZIONE_INIZIALE, ...valori } };
  }

  // Il seme si sceglie fuori dalla simulazione, che di suo non chiama mai Math.random.
  private semeACaso(): void {
    this.seme.scrivi(Math.floor(Math.random() * (SEME_MASSIMO + 1)));
  }

  private ripristina(): void {
    for (const { parametro, campo } of this.parametri) {
      const valore = CONFIGURAZIONE_INIZIALE[parametro.chiave];
      campo.scrivi(parametro.inMostra?.(valore) ?? valore);
    }
  }

  private creaCampo(parametro: Parametro): HTMLElement {
    const riga = crea("label", "campo");
    const unita = parametro.unita === undefined || parametro.unita === "" ? "" : ` (${parametro.unita})`;
    const input = crea("input");
    input.name = parametro.chiave;
    const errore = crea("span", "errore-campo");
    errore.id = `errore-${parametro.chiave}`;
    input.setAttribute("aria-describedby", errore.id);
    riga.append(crea("span", "", `${parametro.etichetta}${unita}`), input, errore);
    const campo = new CampoNumerico(input, errore, parametro.minimo, parametro.massimo, parametro.intero ?? false);
    this.parametri.push({ parametro, campo });
    return riga;
  }
}
