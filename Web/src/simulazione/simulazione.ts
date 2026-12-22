import { creaFlussi } from "./casualita.ts";
import { secondiDaTick, type Configurazione } from "./configurazione.ts";
import { f, haFame, type Animale, type Dieta, type Vegetale } from "./dominio.ts";
import { Evoluzione } from "./evoluzione.ts";
import { Generatore } from "./generatore.ts";
import { Valutatore, type Andatura } from "./valutatore.ts";

export interface Contatori {
  nati: number;
  morti: number;
}

// Il tempo avanza solo a passi fissi: per accelerare si chiama passo() più volte, così l'esito
// non dipende dalla velocità né dal frame rate.
export class Simulazione {
  readonly config: Configurazione;
  readonly seme: number;
  readonly popolazione: Map<Dieta, Animale[]>;
  readonly vegetali: Vegetale[];
  readonly contatori: Record<Dieta, Contatori>;
  /** Passi eseguiti dall'inizio della simulazione. */
  numeroPasso = 0;

  private readonly generatore: Generatore;
  private readonly valutatore: Valutatore;
  private readonly durataPassoS: number;
  /** Vegetali maturati e non ancora comparsi: a ogni passo ne matura una frazione. */
  private vegetaliMaturati = 0;
  private tickDallUltimoAggiornamentoDati = 0;
  private readonly osservatoriAggiornamentoDati: (() => void)[] = [];

  constructor(config: Configurazione, seme: number) {
    this.config = config;
    this.seme = seme >>> 0;
    const flussi = creaFlussi(this.seme);
    const evoluzione = new Evoluzione(flussi.evoluzione, config.ampiezzaMutazione);
    this.generatore = new Generatore(config, flussi.generatore, evoluzione);
    this.popolazione = this.generatore.creaPopolazione();
    this.vegetali = this.generatore.creaVegetali(config.numeroVegetali);
    this.contatori = {
      carnivoro: { nati: this.specie("carnivoro").length, morti: 0 },
      erbivoro: { nati: this.specie("erbivoro").length, morti: 0 },
    };
    this.valutatore = new Valutatore(config, flussi.valutatore, this.generatore, this.popolazione, this.vegetali);
    this.durataPassoS = secondiDaTick(config.durataPassoTick);
  }

  /** Chiamato a ogni intervallo di aggiornamento dei dati (1 s simulato). */
  allAggiornamentoDati(osservatore: () => void): void {
    this.osservatoriAggiornamentoDati.push(osservatore);
  }

  specie(dieta: Dieta): Animale[] {
    const animali = this.popolazione.get(dieta);
    if (animali === undefined) throw new Error(`Specie assente: ${dieta}`);
    return animali;
  }

  passo(): void {
    const v = this.valutatore;
    const durata = this.durataPassoS;
    ++this.numeroPasso;
    this.tickDallUltimoAggiornamentoDati += this.config.durataPassoTick;

    // NOTE: i nati di una specie entrano nella sua lista prima che tocchi alla specie successiva, quindi gli
    // erbivori vedono già i carnivori nati in questo passo.
    for (const [dieta, animali] of this.popolazione) {
      const nati: Animale[] = [];

      for (const animale of animali) {
        // Può essere morto per l'attacco di un altro animale in questo stesso passo.
        if (v.morto(animale)) continue;

        const andatura = this.agisci(animale, nati);
        // Morto nell'attacco: non consuma e non invecchia più.
        if (v.morto(animale)) continue;
        v.consuma(animale, andatura, durata);
        v.invecchia(animale);
      }

      for (let i = animali.length - 1; i >= 0; --i) {
        const animale = animali[i]!;
        if (v.morto(animale)) {
          this.contatori[dieta].morti++;
          v.rimuovi(animale);
          animali.splice(i, 1);
        }
      }

      for (const nato of nati) animali.push(nato);
    }

    for (let i = this.vegetali.length - 1; i >= 0; --i) {
      const vegetale = this.vegetali[i]!;
      v.invecchia(vegetale);
      if (vegetale.mangiato) this.vegetali.splice(i, 1);
    }

    this.ricresciVegetali();

    if (this.tickDallUltimoAggiornamentoDati > this.config.intervalloAggiornamentoDatiTick) {
      for (const osservatore of this.osservatoriAggiornamentoDati) osservatore();
      this.tickDallUltimoAggiornamentoDati = 0;
    }
  }

  /** Ciò che un animale fa in un passo, dalla cosa più urgente alla meno. Restituisce l'andatura, che decide il consumo. */
  private agisci(animale: Animale, nati: Animale[]): Andatura {
    const v = this.valutatore;
    const durata = this.durataPassoS;
    // Resta di corsa chi fugge e trova la via occupata, qualunque cosa faccia dopo.
    let andatura: Andatura = "camminando";

    if (animale.dieta === "erbivoro") {
      const predatore = v.predatoreDaFuggire(animale);
      if (predatore !== null) {
        andatura = "correndo";
        if (v.fuggi(animale, predatore, durata)) return andatura;
      }
    }

    const affamato = haFame(animale);
    if (affamato) {
      const mangiando = this.cercaCibo(animale, andatura);
      if (mangiando !== null) return mangiando;
    }
    if (v.prontoARiprodursi(animale)) {
      const partner = v.primoAlleatoInVista(animale, true);
      if (partner !== null) {
        v.avvicina(animale, partner, andatura, durata);
        if (v.abbastanzaVicino(animale, partner)) {
          const [padre, madre] = animale.sesso === "maschio" ? [animale, partner] : [partner, animale];
          nati.push(v.accoppia(padre, madre));
          this.contatori[animale.dieta].nati++;
        }
        return andatura;
      }
    }
    if (!affamato && v.haPostoPerUnPasto(animale)) {
      const mangiando = this.cercaCibo(animale, andatura);
      if (mangiando !== null) return mangiando;
    }

    // Ogni animale tende a stare in gruppo con la sua specie, e si riposa quando i compagni gli chiudono la strada.
    const alleato = v.primoAlleatoInVista(animale, false);
    if (alleato !== null && !v.abbastanzaVicino(animale, alleato)) {
      const avanzato = v.avvicina(animale, alleato, andatura, durata);
      return avanzato || andatura === "correndo" ? andatura : "fermo";
    }
    v.vaga(animale, durata);
    return andatura;
  }

  /** Verso il cibo più vicino, che mangia se lo raggiunge. Restituisce l'andatura, o null se non ne vede. */
  private cercaCibo(animale: Animale, andatura: Andatura): Andatura | null {
    const v = this.valutatore;
    if (animale.dieta === "erbivoro") {
      const vegetale = v.vegetalePiuVicino(animale);
      if (vegetale === null) return null;
      v.avvicina(animale, vegetale, andatura, this.durataPassoS);
      if (v.abbastanzaVicino(animale, vegetale)) v.mangiaVegetale(animale, vegetale);
      return andatura;
    }
    const preda = v.nemicoPiuVicino(animale);
    if (preda === null) return null;
    v.avvicina(animale, preda, "correndo", this.durataPassoS);
    if (v.abbastanzaVicino(animale, preda)) {
      v.attacca(animale, preda);
      if (v.morto(preda) && !v.morto(animale)) v.mangiaAnimale(animale, preda);
    }
    return "correndo";
  }

  private ricresciVegetali(): void {
    const mancanti = this.config.numeroVegetali - this.vegetali.length;
    const maturati = f(this.vegetaliMaturati + f(f(this.config.ricrescitaVegetali) * f(this.durataPassoS)));
    // Quelli oltre il massimo si perdono: restando da parte ricomparirebbero tutti insieme al primo spazio libero.
    this.vegetaliMaturati = Math.min(mancanti, maturati);
    const nuovi = Math.floor(this.vegetaliMaturati);
    if (nuovi === 0) return;
    this.vegetaliMaturati = f(this.vegetaliMaturati - nuovi);
    for (const vegetale of this.generatore.creaVegetali(nuovi)) this.vegetali.push(vegetale);
  }
}
