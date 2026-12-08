import type { Casualita } from "./casualita.ts";
import type { Configurazione } from "./configurazione.ts";
import { f, type Animale, type ConMassa, type Dieta, type Vegetale, Massa } from "./dominio.ts";
import type { Generatore } from "./generatore.ts";

// Evaluator.cs: le regole di un singolo animale. Porting fedele, difetti compresi (ROADMAP.md, fase 2):
// - si vede il primo della lista entro il raggio, non il più vicino;
// - nemici e alleati non si scartano da morti: un cadavere si può mangiare di nuovo nello stesso passo;
// - la griglia ha celle da 1 px e si controlla solo la cella di destinazione;
// - ci si muove solo in diagonale.
export class Valutatore {
  private readonly config: Configurazione;
  private readonly casualita: Casualita;
  private readonly generatore: Generatore;
  private readonly popolazione: Map<Dieta, Animale[]>;
  private readonly vegetali: Vegetale[];
  /** Animali per cella intera (x * altezza + y) del loro angolo in alto a sinistra. */
  private readonly griglia: Animale[][];
  private readonly costoMovimento: number;
  private readonly costoAttacco: number;
  private readonly invecchiamento: number;
  private readonly tolleranza: number;

  constructor(
    config: Configurazione,
    casualita: Casualita,
    generatore: Generatore,
    popolazione: Map<Dieta, Animale[]>,
    vegetali: Vegetale[],
  ) {
    this.config = config;
    this.casualita = casualita;
    this.generatore = generatore;
    this.popolazione = popolazione;
    this.vegetali = vegetali;
    this.costoMovimento = f(config.costoEnergeticoMovimento);
    this.costoAttacco = f(config.costoEnergeticoAttacco);
    this.invecchiamento = f(config.invecchiamentoPerPasso);
    this.tolleranza = f(config.tolleranzaCollisione);

    this.griglia = Array.from({ length: config.larghezzaMondo * config.altezzaMondo }, () => []);
    for (const animali of popolazione.values()) {
      for (const animale of animali) this.cella(animale.massa.posX, animale.massa.posY).push(animale);
    }
  }

  /** NOTE: il quadrato della distanza fra gli angoli in alto a sinistra; `distanzaVista` è già al quadrato. */
  distanzaAlQuadrato(a: ConMassa, b: ConMassa): number {
    const dx = f(a.massa.posX - b.massa.posX);
    const dy = f(a.massa.posY - b.massa.posY);
    return f(dx * dx + dy * dy);
  }

  primoNemicoInVista(animale: Animale): Animale | null {
    for (const [dieta, animali] of this.popolazione) {
      if (dieta === animale.dieta) continue;
      for (const altro of animali) {
        if (this.distanzaAlQuadrato(altro, animale) <= animale.distanzaVista) return altro;
      }
    }
    return null;
  }

  primoVegetaleInVista(animale: Animale): Vegetale | null {
    for (const vegetale of this.vegetali) {
      if (vegetale.mangiato) continue;
      if (this.distanzaAlQuadrato(animale, vegetale) <= animale.distanzaVista) return vegetale;
    }
    return null;
  }

  /** Senza `perRiprodursi`, il primo alleato in vista; con, il primo di sesso opposto pronto a riprodursi. */
  primoAlleatoInVista(animale: Animale, perRiprodursi: boolean): Animale | null {
    for (const altro of this.popolazione.get(animale.dieta) ?? []) {
      if (altro === animale) continue;
      if (perRiprodursi && altro.sesso === animale.sesso) continue;
      if (perRiprodursi && !this.prontoARiprodursi(altro)) continue;
      if (this.distanzaAlQuadrato(animale, altro) <= animale.distanzaVista) return altro;
    }
    return null;
  }

  avvicina(chi: Animale, verso: ConMassa, durataPassoS: number): boolean {
    const passo = f(chi.velocita * durataPassoS);
    const dx = chi.massa.posX <= verso.massa.posX ? passo : -passo;
    const dy = chi.massa.posY <= verso.massa.posY ? passo : -passo;
    return this.sposta(chi, dx, dy);
  }

  fuggi(chi: Animale, da: Animale, durataPassoS: number): boolean {
    const passo = f(chi.velocita * durataPassoS);
    const dx = chi.massa.posX <= da.massa.posX ? -passo : passo;
    const dy = chi.massa.posY <= da.massa.posY ? -passo : passo;
    return this.sposta(chi, dx, dy);
  }

  muoviACaso(chi: Animale, durataPassoS: number): boolean {
    const segnoX = this.casualita.prossimoDouble() >= 0.5 ? 1 : -1;
    const segnoY = this.casualita.prossimoDouble() >= 0.5 ? 1 : -1;
    const passo = f(chi.velocita * durataPassoS);
    return this.sposta(chi, segnoX * passo, segnoY * passo);
  }

  /** Dentro il mondo; fermo, e restituisce false, se la destinazione si sovrappone a un altro animale. */
  private sposta(chi: Animale, dx: number, dy: number): boolean {
    const m = chi.massa;
    const nuovaX = limita(f(m.posX + dx), this.config.larghezzaMondo - m.larghezza);
    const nuovaY = limita(f(m.posY + dy), this.config.altezzaMondo - m.altezza);
    if (this.finirebbeSuUnAltro(chi, nuovaX, nuovaY)) return false;

    this.togliDallaGriglia(chi);
    m.posX = nuovaX;
    m.posY = nuovaY;
    this.cella(m.posX, m.posY).push(chi);
    return true;
  }

  private finirebbeSuUnAltro(animale: Animale, nuovaX: number, nuovaY: number): boolean {
    const destinazione = new Massa(nuovaX, nuovaY, animale.massa.larghezza, animale.massa.altezza);
    for (const altro of this.cella(nuovaX, nuovaY)) {
      if (altro === animale) continue;
      if (destinazione.interseca(altro.massa, this.tolleranza)) return true;
    }
    return false;
  }

  accoppia(padre: Animale, madre: Animale): Animale {
    const figlio = this.generatore.creaFiglio(padre, madre);
    padre.prossimaEtaRiproduzione = f(padre.prossimaEtaRiproduzione + padre.intervalloRiproduzione);
    madre.prossimaEtaRiproduzione = f(madre.prossimaEtaRiproduzione + madre.intervalloRiproduzione);
    this.cella(figlio.massa.posX, figlio.massa.posY).push(figlio);
    return figlio;
  }

  /** Attacco e difesa più un dado ciascuno: chi perde il confronto perde la differenza in energia. */
  attacca(attaccante: Animale, attaccato: Animale): void {
    const dado = this.config.dadoCombattimentoMaxEscluso;
    const forza = f(attaccante.attacco + this.casualita.prossimoIntero(1, dado));
    const resistenza = f(attaccato.difesa + this.casualita.prossimoIntero(1, dado));
    const colpo = f(forza - resistenza);
    if (colpo < 0) attaccante.energia = f(attaccante.energia + colpo);
    else if (colpo > 0) attaccato.energia = f(attaccato.energia - colpo);

    attaccante.energia = f(attaccante.energia - this.costoAttacco);
    attaccato.energia = f(attaccato.energia - this.costoAttacco);
  }

  mangiaVegetale(animale: Animale, vegetale: Vegetale): void {
    this.nutri(animale);
    vegetale.mangiato = true;
  }

  mangiaAnimale(animale: Animale, preda: Animale): void {
    this.nutri(animale);
    preda.energia = f(this.config.energiaAnimaleMangiato);
  }

  private nutri(animale: Animale): void {
    animale.energia = f(animale.energia + animale.energiaPerPasto);
    if (animale.energia > animale.energiaMassima) animale.energia = animale.energiaMassima;
  }

  /** Il costo del movimento è fisso per passo, indipendente da velocità e distanza percorsa. */
  pagaMovimento(animale: Animale): void {
    animale.energia = f(animale.energia - this.costoMovimento);
  }

  invecchia(essere: { eta: number }): void {
    essere.eta = f(essere.eta + this.invecchiamento);
  }

  abbastanzaVicino(chi: Animale, conChi: ConMassa): boolean {
    return chi.massa.interseca(conChi.massa);
  }

  prontoARiprodursi(animale: Animale): boolean {
    return animale.eta >= animale.prossimaEtaRiproduzione;
  }

  morto(animale: Animale): boolean {
    return animale.eta >= animale.durataVita || animale.energia <= 0;
  }

  rimuovi(morto: Animale): void {
    this.togliDallaGriglia(morto);
  }

  private togliDallaGriglia(animale: Animale): void {
    const cella = this.cella(animale.massa.posX, animale.massa.posY);
    const indice = cella.indexOf(animale);
    // WARNING: in C# List.Remove di un assente non fa niente, mentre splice(-1) toglierebbe un altro animale.
    if (indice < 0) throw new Error(`${animale.nome} non è nella cella della sua posizione`);
    cella.splice(indice, 1);
  }

  private cella(x: number, y: number): Animale[] {
    const cella = this.griglia[Math.trunc(x) * this.config.altezzaMondo + Math.trunc(y)];
    if (cella === undefined) throw new Error(`Cella fuori dal mondo: ${x}, ${y}`);
    return cella;
  }
}

function limita(valore: number, massimo: number): number {
  if (valore < 0) return 0;
  if (valore > massimo) return massimo;
  return valore;
}
