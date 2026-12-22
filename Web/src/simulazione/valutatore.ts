import type { Casualita } from "./casualita.ts";
import { CORPO_DI_RIFERIMENTO, PESI_CONSUMO_BASE, type Configurazione } from "./configurazione.ts";
import { f, type Animale, type ConMassa, type Dieta, type Vegetale, Massa } from "./dominio.ts";
import type { Generatore } from "./generatore.ts";

/** Si corre per inseguire la preda e per fuggire, anche quando la via di fuga è occupata e ci si muove verso altri. */
export type Andatura = "fermo" | "camminando" | "correndo";

// Le regole di un singolo animale, difetti compresi (ROADMAP.md, fase 2):
// - fra gli alleati si sceglie il primo della lista entro il raggio, non il più vicino;
// - la griglia ha celle da 1 px e si controlla solo la cella di destinazione.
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
  private readonly caloCorsaEta: number;
  private readonly caloCorsaDigiuno: number;
  private readonly quotaVistaFugaAlQuadrato: number;
  /** Metà ciascuno. */
  private readonly quotaNascitaPerGenitore: number;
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
    this.caloCorsaEta = f(config.caloCorsaEta);
    this.caloCorsaDigiuno = f(config.caloCorsaDigiuno);
    this.quotaVistaFugaAlQuadrato = f(f(config.quotaVistaFuga) * f(config.quotaVistaFuga));
    this.quotaNascitaPerGenitore = f(f(config.quotaEnergiaNascita) / 2);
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
    return f(f(dx * dx) + f(dy * dy));
  }

  nemicoPiuVicino(animale: Animale): Animale | null {
    const nemici = this.popolazione.get(animale.dieta === "carnivoro" ? "erbivoro" : "carnivoro") ?? [];
    return this.piuVicino(animale, nemici, (nemico) => this.morto(nemico));
  }

  /** Il predatore più vicino, se è abbastanza vicino da fuggire: più lontano, fuggire costa e non serve ancora. */
  predatoreDaFuggire(animale: Animale): Animale | null {
    const predatore = this.nemicoPiuVicino(animale);
    if (predatore === null) return null;
    const allarme = f(animale.distanzaVista * this.quotaVistaFugaAlQuadrato);
    return this.distanzaAlQuadrato(predatore, animale) <= allarme ? predatore : null;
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

  /** Verso il bersaglio, senza superarlo. */
  avvicina(chi: Animale, verso: ConMassa, andatura: Andatura, durataPassoS: number): boolean {
    const passo = this.spostamento(chi, andatura, durataPassoS);
    const dx = f(verso.massa.posX - chi.massa.posX);
    const dy = f(verso.massa.posY - chi.massa.posY);
    const distanza = this.volgi(chi, dx, dy);
    if (distanza === 0) return false;
    if (distanza <= passo) return this.sposta(chi, dx, dy);
    return this.avanza(chi, passo);
  }

  /** Dalla parte opposta; chi è nello stesso punto del predatore prosegue nella sua direzione. */
  fuggi(chi: Animale, da: Animale, durataPassoS: number): boolean {
    this.volgi(chi, f(chi.massa.posX - da.massa.posX), f(chi.massa.posY - da.massa.posY));
    return this.avanza(chi, this.spostamento(chi, "correndo", durataPassoS));
  }

  /** Cammina dritto, e cambia direzione ogni tanto, ai bordi e quando trova la strada occupata. */
  vaga(chi: Animale, durataPassoS: number): void {
    if (this.casualita.prossimoDouble() < durataPassoS / this.config.intervalloCambioDirezione) this.voltaACaso(chi);
    const passo = this.spostamento(chi, "camminando", durataPassoS);
    const m = chi.massa;
    const dx = f(chi.direzioneX * passo);
    const dy = f(chi.direzioneY * passo);
    const x = f(m.posX + dx);
    const y = f(m.posY + dy);
    // Arrivato al bordo rimbalza dal passo dopo.
    if (x < 0 || x > this.config.larghezzaMondo - m.larghezza) chi.direzioneX = f(-chi.direzioneX);
    if (y < 0 || y > this.config.altezzaMondo - m.altezza) chi.direzioneY = f(-chi.direzioneY);
    if (!this.sposta(chi, dx, dy)) this.voltaACaso(chi);
  }

  /** Volge l'animale lungo il vettore e ne restituisce la lunghezza; se è zero la direzione non cambia. */
  private volgi(chi: Animale, dx: number, dy: number): number {
    const lunghezza = f(Math.sqrt(f(f(dx * dx) + f(dy * dy))));
    if (lunghezza > 0) {
      chi.direzioneX = f(dx / lunghezza);
      chi.direzioneY = f(dy / lunghezza);
    }
    return lunghezza;
  }

  /**
   * Un punto a caso nel cerchio, scartando quelli fuori e quelli troppo vicini al centro.
   * WARNING: niente seno e coseno: possono differire fra un motore JavaScript e l'altro, e con loro l'esito del seme.
   * La radice quadrata invece è esatta per specifica.
   */
  private voltaACaso(chi: Animale): void {
    let x: number;
    let y: number;
    let quadrato: number;
    do {
      x = f(this.casualita.prossimoDouble() * 2 - 1);
      y = f(this.casualita.prossimoDouble() * 2 - 1);
      quadrato = f(f(x * x) + f(y * y));
    } while (quadrato > 1 || quadrato < 0.01);
    this.volgi(chi, x, y);
  }

  private avanza(chi: Animale, passo: number): boolean {
    return this.sposta(chi, f(chi.direzioneX * passo), f(chi.direzioneY * passo));
  }

  /** In px, nella direzione del movimento. */
  private spostamento(chi: Animale, andatura: Andatura, durataPassoS: number): number {
    const quota = andatura === "correndo" ? this.vigore(chi) : this.quotaVelocitaCamminando;
    return f(f(chi.velocita * quota) * durataPassoS);
  }

  /** Frazione della velocità di corsa: giovani, vecchi e denutriti corrono meno. */
  private vigore(animale: Animale): number {
    const digiuno = f(1 - f(animale.energia / animale.energiaMassima));
    // Da -1 alla nascita a 1 a fine vita.
    const eta = f(f(f(2 * animale.eta) / animale.durataVita) - 1);
    return f(f(1 - f(this.caloCorsaDigiuno * digiuno)) * f(1 - f(this.caloCorsaEta * f(eta * eta))));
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

  /** L'energia con cui nasce il figlio la danno i genitori: ognuno la stessa quota della propria energia massima. */
  accoppia(padre: Animale, madre: Animale): Animale {
    const delPadre = this.energiaPerFiglio(padre);
    const dellaMadre = this.energiaPerFiglio(madre);
    const figlio = this.generatore.creaFiglio(padre, madre, f(delPadre + dellaMadre));
    padre.energia = f(padre.energia - delPadre);
    madre.energia = f(madre.energia - dellaMadre);
    // Dall'età di adesso e non dalla scadenza passata: chi è rimasto a lungo senza partner farebbe in pochi passi tutti
    // i figli arretrati.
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

    const sforzoAttacco = f(attaccante.attacco / CORPO_DI_RIFERIMENTO.attacco);
    const sforzoDifesa = f(attaccato.difesa / CORPO_DI_RIFERIMENTO.difesa);
    attaccante.energia = f(attaccante.energia - f(this.costoAttacco * sforzoAttacco));
    attaccato.energia = f(attaccato.energia - f(this.costoAttacco * sforzoDifesa));
  }

  mangiaVegetale(animale: Animale, vegetale: Vegetale): void {
    this.nutri(animale, this.pasto(animale));
    vegetale.mangiato = true;
  }

  mangiaAnimale(animale: Animale, preda: Animale): void {
    const taglia = f(preda.energiaMassima / CORPO_DI_RIFERIMENTO.energiaMassima);
    this.nutri(animale, f(this.pasto(animale) * taglia));
    preda.energia = f(this.config.energiaAnimaleMangiato);
  }

  /** Chi non ha fame mangia lo stesso, se un pasto non va sprecato. Per la carne conta la resa di riferimento. */
  haPostoPerUnPasto(animale: Animale): boolean {
    return f(animale.energia + this.pasto(animale)) <= animale.energiaMassima;
  }

  private pasto(animale: Animale): number {
    return f(animale.dieta === "erbivoro" ? this.config.energiaPerPastoVegetale : this.config.energiaPerPastoAnimale);
  }

  private nutri(animale: Animale, energia: number): void {
    animale.energia = Math.min(animale.energiaMassima, f(animale.energia + energia));
  }

  /**
   * Una volta per passo, con le stesse leggi per le due specie: vivere costa in base ai tratti, muoversi in base
   * all'andatura, anche a chi trova la destinazione occupata. Chi corre fa lo sforzo della sua velocità piena anche
   * quando età e digiuno lo rallentano.
   */
  consuma(animale: Animale, andatura: Andatura, durataPassoS: number): void {
    const pesi = PESI_CONSUMO_BASE;
    const riferimento = CORPO_DI_RIFERIMENTO;
    let corpo = f(pesi.fisso);
    corpo = f(corpo + quota(pesi.energiaMassima, animale.energiaMassima, riferimento.energiaMassima));
    corpo = f(corpo + quota(pesi.attacco, animale.attacco, riferimento.attacco));
    corpo = f(corpo + quota(pesi.difesa, animale.difesa, riferimento.difesa));
    corpo = f(corpo + quota(pesi.raggioVista, f(Math.sqrt(animale.distanzaVista)), riferimento.raggioVista));
    corpo = f(corpo + quota(pesi.durataVita, animale.durataVita, riferimento.durataVita));
    corpo = f(corpo + quota(pesi.fertilita, riferimento.intervalloRiproduzione, animale.intervalloRiproduzione));
    const vivere = f(this.consumoBase * corpo);
    const muoversi = this.consumoDelMovimento(f(animale.velocita / riferimento.velocita), andatura);
    animale.energia = f(animale.energia - f(f(vivere + muoversi) * durataPassoS));
  }

  private consumoDelMovimento(velocita: number, andatura: Andatura): number {
    if (andatura === "fermo") return 0;
    if (andatura === "camminando") return f(this.consumoCamminando * velocita);
    return f(this.consumoCorrendo * f(velocita * velocita));
  }

  invecchia(essere: { eta: number }): void {
    essere.eta = f(essere.eta + this.invecchiamento);
  }

  abbastanzaVicino(chi: Animale, conChi: ConMassa): boolean {
    return chi.massa.interseca(conChi.massa);
  }

  /** Ha l'età, e dopo aver dato la sua parte al figlio non avrebbe fame. */
  prontoARiprodursi(animale: Animale): boolean {
    return (
      animale.eta >= animale.prossimaEtaRiproduzione &&
      f(animale.energia - this.energiaPerFiglio(animale)) > animale.sogliaFame
    );
  }

  private energiaPerFiglio(genitore: Animale): number {
    return f(genitore.energiaMassima * this.quotaNascitaPerGenitore);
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

/** La parte del consumo di base dovuta a un tratto. */
function quota(peso: number, valore: number, riferimento: number): number {
  return f(f(peso) * f(valore / riferimento));
}

function limita(valore: number, massimo: number): number {
  if (valore < 0) return 0;
  if (valore > massimo) return massimo;
  return valore;
}
