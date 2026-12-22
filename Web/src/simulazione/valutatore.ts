import type { Casualita } from "./casualita.ts";
import { CORPO_DI_RIFERIMENTO, PESI_CONSUMO_BASE, type Configurazione } from "./configurazione.ts";
import { f, type Animale, type ConMassa, type Dieta, type Vegetale, Massa } from "./dominio.ts";
import type { Generatore } from "./generatore.ts";

/** Si corre per inseguire la preda e per fuggire, anche quando la via di fuga è occupata e ci si muove verso altri. */
export type Andatura = "camminando" | "correndo";

// Le regole di un singolo animale, difetti compresi (ROADMAP.md, fase 2):
// - fra gli alleati si sceglie il primo della lista entro il raggio, non il più vicino;
// - un genitore che non ha abbastanza energia per la nascita muore, e la parte che manca nasce dal nulla;
// - chi muore attaccando ma uccide la preda la mangia, e sopravvive;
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
  private readonly consumoBase: number;
  private readonly consumoCamminando: number;
  private readonly consumoCorrendo: number;
  private readonly quotaVelocitaCamminando: number;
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
    this.consumoBase = f(config.consumoBase);
    this.consumoCamminando = f(config.consumoCamminando);
    this.consumoCorrendo = f(config.consumoCorrendo);
    this.quotaVelocitaCamminando = f(config.quotaVelocitaCamminando);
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

  nemicoPiuVicino(animale: Animale): Animale | null {
    const nemici = this.popolazione.get(animale.dieta === "carnivoro" ? "erbivoro" : "carnivoro") ?? [];
    return this.piuVicino(animale, nemici, (nemico) => this.morto(nemico));
  }

  vegetalePiuVicino(animale: Animale): Vegetale | null {
    return this.piuVicino(animale, this.vegetali, (vegetale) => vegetale.mangiato);
  }

  /**
   * Il più vicino entro la vista; a pari distanza l'ultimo della lista. Chi è morto in questo passo è ancora nella
   * lista e va scartato: ogni predatore a contatto lo mangerebbe di nuovo, creando energia.
   */
  private piuVicino<T extends ConMassa>(
    animale: Animale,
    candidati: readonly T[],
    daScartare: (candidato: T) => boolean,
  ): T | null {
    let trovato: T | null = null;
    let minima = animale.distanzaVista;
    for (const candidato of candidati) {
      const distanza = this.distanzaAlQuadrato(candidato, animale);
      if (distanza > minima || daScartare(candidato)) continue;
      minima = distanza;
      trovato = candidato;
    }
    return trovato;
  }

  /** Senza `perRiprodursi`, il primo alleato in vista; con, il primo di sesso opposto pronto a riprodursi. */
  primoAlleatoInVista(animale: Animale, perRiprodursi: boolean): Animale | null {
    for (const altro of this.popolazione.get(animale.dieta) ?? []) {
      if (altro === animale || this.morto(altro)) continue;
      if (perRiprodursi && altro.sesso === animale.sesso) continue;
      if (perRiprodursi && !this.prontoARiprodursi(altro)) continue;
      if (this.distanzaAlQuadrato(animale, altro) <= animale.distanzaVista) return altro;
    }
    return null;
  }

  avvicina(chi: Animale, verso: ConMassa, andatura: Andatura, durataPassoS: number): boolean {
    const passo = this.spostamento(chi, andatura, durataPassoS);
    const dx = chi.massa.posX <= verso.massa.posX ? passo : -passo;
    const dy = chi.massa.posY <= verso.massa.posY ? passo : -passo;
    return this.sposta(chi, dx, dy);
  }

  fuggi(chi: Animale, da: Animale, durataPassoS: number): boolean {
    const passo = this.spostamento(chi, "correndo", durataPassoS);
    const dx = chi.massa.posX <= da.massa.posX ? -passo : passo;
    const dy = chi.massa.posY <= da.massa.posY ? -passo : passo;
    return this.sposta(chi, dx, dy);
  }

  muoviACaso(chi: Animale, durataPassoS: number): boolean {
    const segnoX = this.casualita.prossimoDouble() >= 0.5 ? 1 : -1;
    const segnoY = this.casualita.prossimoDouble() >= 0.5 ? 1 : -1;
    const passo = this.spostamento(chi, "camminando", durataPassoS);
    return this.sposta(chi, segnoX * passo, segnoY * passo);
  }

  /** In px su ciascun asse. */
  private spostamento(chi: Animale, andatura: Andatura, durataPassoS: number): number {
    const velocita = andatura === "correndo" ? chi.velocita : f(chi.velocita * this.quotaVelocitaCamminando);
    return f(velocita * durataPassoS);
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

  /** L'energia con cui nasce il figlio la danno i genitori, metà ciascuno. */
  accoppia(padre: Animale, madre: Animale): Animale {
    const figlio = this.generatore.creaFiglio(padre, madre);
    const meta = f(figlio.energia / 2);
    padre.energia = f(padre.energia - meta);
    madre.energia = f(madre.energia - meta);
    // Dall'età di adesso e non dalla scadenza passata: chi è rimasto a lungo senza partner farebbe in pochi passi tutti
    // i figli arretrati, pagandoli con la vita.
    padre.prossimaEtaRiproduzione = f(padre.eta + padre.intervalloRiproduzione);
    madre.prossimaEtaRiproduzione = f(madre.eta + madre.intervalloRiproduzione);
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
    const pasto = animale.dieta === "erbivoro" ? this.config.energiaPerPastoVegetale : this.config.energiaPerPastoAnimale;
    animale.energia = f(animale.energia + f(pasto));
    if (animale.energia > animale.energiaMassima) animale.energia = animale.energiaMassima;
  }

  /**
   * Una volta per passo, con le stesse leggi per le due specie: vivere costa di più a chi ha più riserva, attacco e
   * difesa; muoversi costa in base all'andatura, anche a chi trova la destinazione occupata.
   */
  consuma(animale: Animale, andatura: Andatura, durataPassoS: number): void {
    const pesi = PESI_CONSUMO_BASE;
    const riferimento = CORPO_DI_RIFERIMENTO;
    const riserva = f(f(pesi.energiaMassima) * f(animale.energiaMassima / riferimento.energiaMassima));
    const attacco = f(f(pesi.attacco) * f(animale.attacco / riferimento.attacco));
    const difesa = f(f(pesi.difesa) * f(animale.difesa / riferimento.difesa));
    const vivere = f(this.consumoBase * f(f(f(f(pesi.fisso) + riserva) + attacco) + difesa));

    const velocita = f(animale.velocita / riferimento.velocita);
    const muoversi =
      andatura === "correndo"
        ? f(this.consumoCorrendo * f(velocita * velocita))
        : f(this.consumoCamminando * velocita);
    animale.energia = f(animale.energia - f(f(vivere + muoversi) * durataPassoS));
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
    // WARNING: splice(-1) toglierebbe un altro animale dalla cella invece di segnalare l'incoerenza.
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
