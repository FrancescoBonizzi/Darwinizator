import { haFame, type Animale, type Dieta } from "../simulazione/dominio.ts";
import type { Simulazione } from "../simulazione/simulazione.ts";
import { NOMI_TRATTI } from "../simulazione/statistiche.ts";
import { crea, scrivi } from "./dom.ts";
import { conUnita, DESCRIZIONE_TRATTI, NOME_SPECIE, numero } from "./testi.ts";

/** Chi muore esce dalla lista della sua specie entro il passo in cui muore, o al più tardi in quello dopo. */
export function vivo(simulazione: Simulazione, animale: Animale): boolean {
  return simulazione.specie(animale.dieta).includes(animale);
}

/** La scheda dell'animale scelto: resta anche dopo la sua morte, con gli ultimi valori. */
export class SchedaAnimale {
  private readonly contenitore: HTMLElement;
  private readonly alGenitoreScelto: (genitore: Animale) => void;
  private readonly voci = new Map<string, HTMLElement>();
  private readonly titolo = crea("h3");
  private mostrato: Animale | null = null;

  constructor(contenitore: HTMLElement, alGenitoreScelto: (genitore: Animale) => void) {
    this.contenitore = contenitore;
    this.alGenitoreScelto = alGenitoreScelto;
    this.mostraInvito();
  }

  aggiorna(simulazione: Simulazione, animale: Animale | null): void {
    if (animale !== this.mostrato) {
      this.mostrato = animale;
      if (animale === null) this.mostraInvito();
      else this.costruisci();
    }
    if (animale === null) return;

    const inVita = vivo(simulazione, animale);
    this.contenitore.classList.toggle("scheda--morto", !inVita);
    scrivi(this.titolo, `${animale.nome}${inVita ? "" : " · morto"}`);
    this.voce("Dieta", NOME_SPECIE[animale.dieta].singolare);
    this.voce("Sesso", animale.sesso === "maschio" ? "Maschio" : "Femmina");
    this.voce("Generazione", numero(animale.generazione));
    this.voce("Età", conUnita(numero(animale.eta, 1), "s"));
    const fame = inVita && haFame(animale) ? " · affamato" : "";
    // Un animale mangiato resta con energia negativa: è un segnale interno, non un valore da mostrare.
    this.voce("Energia", `${numero(Math.max(0, animale.energia), 1)} su ${numero(animale.energiaMassima, 1)}${fame}`);
    for (const nome of NOMI_TRATTI) {
      const { etichetta, unita } = DESCRIZIONE_TRATTI[nome];
      this.voce(etichetta, conUnita(numero(animale[nome], 1), unita));
    }
    this.genitore("Padre", animale.nomePadre, animale.dieta, simulazione);
    this.genitore("Madre", animale.nomeMadre, animale.dieta, simulazione);
  }

  private mostraInvito(): void {
    this.voci.clear();
    this.contenitore.classList.remove("scheda--morto");
    this.contenitore.replaceChildren(crea("p", "invito", "Clicca un animale nel mondo per vederne tratti e genitori."));
  }

  private costruisci(): void {
    this.voci.clear();
    const elenco = crea("dl", "scheda-voci");
    const etichette = [
      ...["Dieta", "Sesso", "Generazione", "Età", "Energia"],
      ...NOMI_TRATTI.map((nome) => DESCRIZIONE_TRATTI[nome].etichetta),
      ...["Padre", "Madre"],
    ];
    for (const etichetta of etichette) {
      const riga = crea("div");
      const valore = crea("dd");
      riga.append(crea("dt", "", etichetta), valore);
      elenco.append(riga);
      this.voci.set(etichetta, valore);
    }
    this.contenitore.replaceChildren(this.titolo, elenco);
  }

  private voce(etichetta: string, testo: string): void {
    scrivi(this.voci.get(etichetta)!, testo);
  }

  private genitore(etichetta: string, nome: string | null, dieta: Dieta, simulazione: Simulazione): void {
    const valore = this.voci.get(etichetta)!;
    if (nome === null) {
      scrivi(valore, "nessuno, è un fondatore");
      return;
    }
    const genitore = simulazione.specie(dieta).find((altro) => altro.nome === nome);
    if (genitore === undefined) {
      scrivi(valore, `${nome} · morto`);
      return;
    }
    // Il pulsante si crea una volta: ricrearlo a ogni aggiornamento perderebbe il fuoco e i clic a metà.
    if (valore.firstElementChild !== null) return;
    const pulsante = crea("button", "collegamento", nome);
    pulsante.type = "button";
    pulsante.addEventListener("click", () => this.alGenitoreScelto(genitore));
    valore.replaceChildren(pulsante);
  }
}
