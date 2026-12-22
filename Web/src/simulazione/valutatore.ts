import type { Casualita } from "./casualita.ts";
import { CORPO_DI_RIFERIMENTO, PESI_CONSUMO_BASE, type Configurazione } from "./configurazione.ts";
import { f, type Animale, type ConMassa, type Dieta, type Vegetale, Massa } from "./dominio.ts";
import type { Generatore } from "./generatore.ts";

/** Si corre per inseguire la preda e per fuggire, si cammina per tutto il resto. */
export type Andatura = "fermo" | "camminando" | "correndo";

const MEZZO_ANGOLO_RETTO = f(Math.SQRT1_2);
/**
 * Di quanto si può deviare, come [coseno, seno]: dritto, di 45° e di 90° da una parte e dall'altra.
 * WARNING: costanti e non Math.sin e Math.cos, che possono differire fra un motore JavaScript e l'altro.
 */
const DEVIAZIONI: readonly (readonly [number, number])[] = [
  [1, 0],
  [MEZZO_ANGOLO_RETTO, MEZZO_ANGOLO_RETTO],
  [MEZZO_ANGOLO_RETTO, -MEZZO_ANGOLO_RETTO],
  [0, 1],
  [0, -1],
];

/** Le regole di un singolo animale. */
export class Valutatore {
  private readonly config: Configurazione;
  private readonly casualita: Casualita;
  private readonly generatore: Generatore;
  private readonly popolazione: Map<Dieta, Animale[]>;
  private readonly vegetali: Vegetale[];
  /** Animali per cella del loro angolo in alto a sinistra. Le celle sono larghe quanto un animale. */
  private readonly griglia: Animale[][];
  private readonly righeGriglia: number;
  private readonly consumoBase: number;
  private readonly consumoCamminando: number;
  private readonly consumoCorrendo: number;
  private readonly velocitaCamminando: number;
  private readonly consumoLotta: number;
  private readonly dannoLotta: number;
  private readonly caloCorsaEta: number;
  private readonly caloCorsaDigiuno: number;
  private readonly quotaVistaFuga: number;
  /** Metà ciascuno. */
  private readonly quotaNascitaPerGenitore: number;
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
    this.velocitaCamminando = f(config.velocitaCamminando);
    this.consumoLotta = f(config.consumoLotta);
    this.dannoLotta = f(config.dannoLotta);
    this.caloCorsaEta = f(config.caloCorsaEta);
    this.caloCorsaDigiuno = f(config.caloCorsaDigiuno);
    this.quotaVistaFuga = f(config.quotaVistaFuga);
    this.quotaNascitaPerGenitore = f(f(config.quotaEnergiaNascita) / 2);
    this.tolleranza = f(config.tolleranzaCollisione);

    const colonne = Math.ceil(config.larghezzaMondo / config.latoAnimale);
    this.righeGriglia = Math.ceil(config.altezzaMondo / config.latoAnimale);
    this.griglia = Array.from({ length: colonne * this.righeGriglia }, () => []);
    for (const animali of popolazione.values()) {
      for (const animale of animali) this.cellaDi(animale).push(animale);
    }
  }

  /** Fra gli angoli in alto a sinistra. */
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
    const allarme = f(animale.raggioVista * this.quotaVistaFuga);
    return this.distanzaAlQuadrato(predatore, animale) <= f(allarme * allarme) ? predatore : null;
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
    let minima = f(animale.raggioVista * animale.raggioVista);
    for (const candidato of candidati) {
      const distanza = this.distanzaAlQuadrato(candidato, animale);
      if (distanza > minima || daScartare(candidato)) continue;
      minima = distanza;
      trovato = candidato;
    }
    return trovato;
  }

  /** Il più vicino di sesso opposto e pronto a riprodursi. */
  partnerPiuVicino(animale: Animale): Animale | null {
    const compagni = this.popolazione.get(animale.dieta) ?? [];
    return this.piuVicino(
      animale,
      compagni,
      (altro) => altro.sesso === animale.sesso || this.morto(altro) || !this.prontoARiprodursi(altro),
    );
  }

  /** Il compagno più anziano in vista, che il gruppo segue. NOTE: la lista è in ordine di nascita. */
  capogruppo(animale: Animale): Animale | null {
    const vista = f(animale.raggioVista * animale.raggioVista);
    for (const altro of this.popolazione.get(animale.dieta) ?? []) {
      if (altro === animale || this.morto(altro)) continue;
      if (this.distanzaAlQuadrato(animale, altro) <= vista) return altro;
    }
    return null;
  }

  /** Verso il bersaglio, girando intorno a chi sta in mezzo. */
  avvicina(chi: Animale, verso: Animale | Vegetale, andatura: Andatura, durataPassoS: number): void {
    const passo = this.passoVerso(chi, verso, andatura, durataPassoS);
    if (passo === 0) return;
    const x = chi.direzioneX;
    const y = chi.direzioneY;
    for (const deviazione of DEVIAZIONI) {
      this.devia(chi, x, y, deviazione);
      if (this.avanza(chi, passo)) return;
    }
  }

  /** Verso un compagno, senza girare intorno agli altri: restituisce false se gli chiudono la strada. */
  raggiungiGruppo(chi: Animale, compagno: Animale, durataPassoS: number): boolean {
    return this.avanza(chi, this.passoVerso(chi, compagno, "camminando", durataPassoS));
  }

  /**
   * Volge l'animale verso il bersaglio e restituisce quanto avanza: si ferma sul vegetale, e accanto a un altro animale
   * dove lo tocca restando fuori dalla sovrapposizione che `sposta` rifiuta.
   */
  private passoVerso(chi: Animale, verso: Animale | Vegetale, andatura: Andatura, durataPassoS: number): number {
    const distanza = this.volgi(chi, f(verso.massa.posX - chi.massa.posX), f(verso.massa.posY - chi.massa.posY));
    const accanto = "dieta" in verso ? f(chi.massa.larghezza - this.tolleranza) : 0;
    return Math.max(0, Math.min(this.spostamento(chi, andatura, durataPassoS), f(distanza - accanto)));
  }

  /**
   * Di corsa, dove fra un secondo sarebbe più lontano dal predatore: di solito dritto dalla parte opposta, di lato
   * quando davanti c'è il bordo del mondo. Restituisce false se ogni strada è occupata.
   */
  fuggi(chi: Animale, da: Animale, durataPassoS: number): boolean {
    this.volgi(chi, f(chi.massa.posX - da.massa.posX), f(chi.massa.posY - da.massa.posY));
    const x = chi.direzioneX;
    const y = chi.direzioneY;
    const passo = this.spostamento(chi, "correndo", durataPassoS);
    const inUnSecondo = this.spostamento(chi, "correndo", 1);
    const vie = DEVIAZIONI.map((deviazione) => {
      this.devia(chi, x, y, deviazione);
      const arrivoX = this.dentroX(chi, f(chi.direzioneX * inUnSecondo));
      const arrivoY = this.dentroY(chi, f(chi.direzioneY * inUnSecondo));
      const dx = f(arrivoX - da.massa.posX);
      const dy = f(arrivoY - da.massa.posY);
      return { deviazione, lontananza: f(f(dx * dx) + f(dy * dy)) };
    });
    // A pari lontananza resta l'ordine di DEVIAZIONI: sort è stabile per specifica.
    vie.sort((a, b) => b.lontananza - a.lontananza);
    for (const { deviazione } of vie) {
      this.devia(chi, x, y, deviazione);
      if (this.avanza(chi, passo)) return true;
    }
    return false;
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

  /** Volge l'animale a partire dalla direzione (x, y). */
  private devia(chi: Animale, x: number, y: number, [coseno, seno]: readonly [number, number]): void {
    chi.direzioneX = f(f(x * coseno) - f(y * seno));
    chi.direzioneY = f(f(x * seno) + f(y * coseno));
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

  /** In px. Nessuno cammina più in fretta di quanto corre. */
  private spostamento(chi: Animale, andatura: Andatura, durataPassoS: number): number {
    const corsa = f(chi.velocita * this.vigore(chi));
    return f((andatura === "correndo" ? corsa : Math.min(corsa, this.velocitaCamminando)) * durataPassoS);
  }

  /** Frazione della velocità di corsa: giovani, vecchi e denutriti corrono meno. */
  private vigore(animale: Animale): number {
    const digiuno = f(1 - f(animale.energia / animale.energiaMassima));
    // Da -1 alla nascita a 1 a fine vita.
    const eta = f(f(f(2 * animale.eta) / animale.durataVita) - 1);
    return f(f(1 - f(this.caloCorsaDigiuno * digiuno)) * f(1 - f(this.caloCorsaEta * f(eta * eta))));
  }

  /** Dentro il mondo. Restituisce false se resta fermo, per un altro animale o per il bordo. */
  private sposta(chi: Animale, dx: number, dy: number): boolean {
    const nuovaX = this.dentroX(chi, dx);
    const nuovaY = this.dentroY(chi, dy);
    if (nuovaX === chi.massa.posX && nuovaY === chi.massa.posY) return false;
    if (this.finirebbeSuUnAltro(chi, nuovaX, nuovaY)) return false;

    this.togliDallaGriglia(chi);
    chi.massa.posX = nuovaX;
    chi.massa.posY = nuovaY;
    this.cellaDi(chi).push(chi);
    return true;
  }

  private dentroX(chi: Animale, dx: number): number {
    return limita(f(chi.massa.posX + dx), this.config.larghezzaMondo - chi.massa.larghezza);
  }

  private dentroY(chi: Animale, dy: number): number {
    return limita(f(chi.massa.posY + dy), this.config.altezzaMondo - chi.massa.altezza);
  }

  /** Chi è già sovrapposto a un altro, come un figlio appena nato alla madre, può sempre allontanarsene. */
  private finirebbeSuUnAltro(animale: Animale, nuovaX: number, nuovaY: number): boolean {
    const destinazione = new Massa(nuovaX, nuovaY, animale.massa.larghezza, animale.massa.altezza);
    const colonna = this.indiceCella(nuovaX);
    const riga = this.indiceCella(nuovaY);
    for (let c = colonna - 1; c <= colonna + 1; ++c) {
      for (let r = riga - 1; r <= riga + 1; ++r) {
        if (c < 0 || r < 0 || r >= this.righeGriglia) continue;
        for (const altro of this.griglia[c * this.righeGriglia + r] ?? []) {
          if (altro === animale || !destinazione.interseca(altro.massa, this.tolleranza)) continue;
          const siAllontana =
            animale.massa.interseca(altro.massa, this.tolleranza) &&
            this.distanzaAlQuadrato({ massa: destinazione }, altro) > this.distanzaAlQuadrato(animale, altro);
          if (!siAllontana) return true;
        }
      }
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
    this.cellaDi(figlio).push(figlio);
    return figlio;
  }

  /** Un passo di lotta: attacco e difesa più un dado ciascuno, e chi perde il confronto perde energia. */
  attacca(attaccante: Animale, attaccato: Animale, durataPassoS: number): void {
    const dado = this.config.dadoCombattimentoMaxEscluso;
    const forza = f(attaccante.attacco + this.casualita.prossimoIntero(1, dado));
    const resistenza = f(attaccato.difesa + this.casualita.prossimoIntero(1, dado));
    const colpo = f(f(f(forza - resistenza) * this.dannoLotta) * durataPassoS);
    if (colpo < 0) attaccante.energia = f(attaccante.energia + colpo);
    else if (colpo > 0) attaccato.energia = f(attaccato.energia - colpo);

    const sforzoAttacco = f(attaccante.attacco / CORPO_DI_RIFERIMENTO.attacco);
    const sforzoDifesa = f(attaccato.difesa / CORPO_DI_RIFERIMENTO.difesa);
    const consumo = f(this.consumoLotta * durataPassoS);
    attaccante.energia = f(attaccante.energia - f(consumo * sforzoAttacco));
    attaccato.energia = f(attaccato.energia - f(consumo * sforzoDifesa));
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
    corpo = f(corpo + quota(pesi.raggioVista, animale.raggioVista, riferimento.raggioVista));
    corpo = f(corpo + quota(pesi.durataVita, animale.durataVita, riferimento.durataVita));
    corpo = f(corpo + quota(pesi.fertilita, riferimento.intervalloRiproduzione, animale.intervalloRiproduzione));
    const vivere = f(this.consumoBase * corpo);
    const muoversi = this.consumoDelMovimento(f(animale.velocita / riferimento.velocita), andatura);
    animale.energia = f(animale.energia - f(f(vivere + muoversi) * durataPassoS));
  }

  private consumoDelMovimento(velocita: number, andatura: Andatura): number {
    if (andatura === "fermo") return 0;
    if (andatura === "camminando") return this.consumoCamminando;
    return f(this.consumoCorrendo * f(velocita * velocita));
  }

  invecchia(essere: { eta: number }, durataPassoS: number): void {
    essere.eta = f(essere.eta + durataPassoS);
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
    const cella = this.cellaDi(animale);
    const indice = cella.indexOf(animale);
    // WARNING: splice(-1) toglierebbe un altro animale dalla cella invece di segnalare l'incoerenza.
    if (indice < 0) throw new Error(`${animale.nome} non è nella cella della sua posizione`);
    cella.splice(indice, 1);
  }

  private cellaDi(animale: Animale): Animale[] {
    const { posX, posY } = animale.massa;
    const cella = this.griglia[this.indiceCella(posX) * this.righeGriglia + this.indiceCella(posY)];
    if (cella === undefined) throw new Error(`Cella fuori dal mondo: ${posX}, ${posY}`);
    return cella;
  }

  private indiceCella(coordinata: number): number {
    return Math.floor(coordinata / this.config.latoAnimale);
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
