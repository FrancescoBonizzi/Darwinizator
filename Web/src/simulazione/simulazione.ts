import { creaFlussi } from "./casualita.ts";
import { secondiDaTick, type Configurazione } from "./configurazione.ts";
import { haFame, type Animale, type Dieta, type Vegetale } from "./dominio.ts";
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
  private tickDallUltimaGenerazioneVegetali = 0;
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
    this.tickDallUltimaGenerazioneVegetali += this.config.durataPassoTick;
    this.tickDallUltimoAggiornamentoDati += this.config.durataPassoTick;

    // NOTE: i nati di una specie entrano nella sua lista prima che tocchi alla specie successiva, quindi gli
    // erbivori vedono già i carnivori nati in questo passo.
    for (const [dieta, animali] of this.popolazione) {
      const nati: Animale[] = [];

      for (const animale of animali) {
        // Può essere morto per l'attacco di un altro animale in questo stesso passo.
        if (v.morto(animale)) continue;

        let mosso = false;
        let andatura: Andatura = "camminando";

        if (haFame(animale)) {
          if (animale.dieta === "erbivoro") {
            const vegetale = v.vegetalePiuVicino(animale);
            if (vegetale !== null) {
              mosso = v.avvicina(animale, vegetale, andatura, durata);
              if (v.abbastanzaVicino(animale, vegetale)) v.mangiaVegetale(animale, vegetale);
            }
          } else {
            const preda = v.nemicoPiuVicino(animale);
            if (preda !== null) {
              andatura = "correndo";
              mosso = v.avvicina(animale, preda, andatura, durata);
              if (v.abbastanzaVicino(animale, preda)) {
                v.attacca(animale, preda);
                if (v.morto(preda)) v.mangiaAnimale(animale, preda);
                // Morto nell'attacco: salta movimento casuale, consumo ed età.
                if (v.morto(animale)) continue;
              }
            }
          }
        } else {
          if (animale.dieta === "erbivoro") {
            const predatore = v.nemicoPiuVicino(animale);
            if (predatore !== null) {
              // Se la via di fuga è occupata resta di corsa, anche verso il partner o il gruppo.
              andatura = "correndo";
              mosso = v.fuggi(animale, predatore, durata);
            }
          }

          if (!mosso && v.prontoARiprodursi(animale)) {
            const partner = v.primoAlleatoInVista(animale, true);
            if (partner !== null) {
              mosso = v.avvicina(animale, partner, andatura, durata);
              if (v.abbastanzaVicino(animale, partner)) {
                const padre = animale.sesso === "maschio" ? animale : partner;
                const madre = animale.sesso === "femmina" ? animale : partner;
                nati.push(v.accoppia(padre, madre));
                this.contatori[dieta].nati++;
              }
            }
          }

          if (!mosso) {
            // Ogni animale tende a stare in gruppo con la sua specie.
            const alleato = v.primoAlleatoInVista(animale, false);
            if (alleato !== null) mosso = v.avvicina(animale, alleato, andatura, durata);
          }
        }

        // Il movimento casuale avviene sempre, anche dopo essersi già mossi, e sempre camminando. Non si paga a parte.
        v.muoviACaso(animale, durata);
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

    if (this.tickDallUltimaGenerazioneVegetali > this.config.intervalloGenerazioneVegetaliTick) {
      const nuovi = this.generatore.creaVegetali(this.config.numeroVegetali - this.vegetali.length);
      for (const vegetale of nuovi) this.vegetali.push(vegetale);
      this.tickDallUltimaGenerazioneVegetali = 0;
    }

    if (this.tickDallUltimoAggiornamentoDati > this.config.intervalloAggiornamentoDatiTick) {
      for (const osservatore of this.osservatoriAggiornamentoDati) osservatore();
      this.tickDallUltimoAggiornamentoDati = 0;
    }
  }
}
