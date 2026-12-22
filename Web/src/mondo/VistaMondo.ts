import { BitmapText, Container, Graphics, Sprite, Texture, type Application } from "pixi.js";
import type { Animale, Vegetale } from "../simulazione/dominio.ts";
import type { Simulazione } from "../simulazione/simulazione.ts";
import {
  COLORE_VEGETALE,
  COLORI,
  creaFigure,
  distruggiFigure,
  LATO_DI_RIFERIMENTO,
  LATO_FIGURA,
  tinta,
  type Figure,
} from "./aspetto.ts";

/** Un animale è largo 6 px: il clic prende il più vicino entro questa distanza dal centro. */
const RAGGIO_CLIC = 12;
const MARGINE_RIQUADRO = 5;
/** Fra il corpo e il nome, che non deve coprire la figura quando punta in alto. */
const DISTANZA_NOME = 4;

/** La scia passa dai punti toccati di corsa negli ultimi passi: in passi e non in ms, così a ×16 non si accorcia. */
const DURATA_SCIA_PASSI = 24;
const PASSI_FRA_PUNTI = 4;
const TRASPARENZA_SCIA = 0.6;
const SPESSORE_SCIA = 3;

/** Quota della svolta che resta da fare dopo un passo: girando di colpo, chi cambia spesso direzione trema. */
const SVOLTA_RESTANTE_PER_PASSO = 0.8;
/** In ms reali: in tempo simulato, a ×16 un'uccisione durerebbe due frame. */
const DURATA_UCCISIONE_MS = 450;

interface PuntoScia {
  readonly passo: number;
  readonly x: number;
  readonly y: number;
}

interface FiguraAnimale {
  readonly sprite: Sprite;
  nome: BitmapText | null;
  giro: number;
  /** Il centro dell'animale nell'ultimo frame. */
  x: number;
  y: number;
  readonly punti: PuntoScia[];
  /** L'ultimo passo in cui correva: lì finisce la scia. */
  ultimaCorsa: number;
  /** I tratti che uniscono i punti fra loro e all'animale. */
  readonly scia: Sprite[];
}

interface SegnoUccisione {
  readonly sprite: Sprite;
  etaMs: number;
}

interface FiguraVegetale {
  readonly sprite: Sprite;
  giro: number;
}

/**
 * Il mondo di una simulazione. La simulazione non avvisa di nascite e morti: a ogni frame la scena si confronta con
 * le sue liste, che qui si leggono soltanto (il loro ordine decide l'esito).
 */
export class VistaMondo {
  nomiVisibili = false;

  private readonly simulazione: Simulazione;
  private readonly radice = new Container();
  private readonly stratoVegetali = new Container();
  private readonly stratoScie = new Container();
  private readonly stratoAnimali = new Container();
  private readonly stratoUccisioni = new Container();
  private readonly stratoNomi = new Container();
  private readonly riquadro: Graphics;
  private readonly figure: Figure;
  private readonly animali = new Map<Animale, FiguraAnimale>();
  private readonly vegetali = new Map<Vegetale, FiguraVegetale>();
  private uccisioni: SegnoUccisione[] = [];
  /** Gli sprite tolti dalla scena, da riusare: nascite e morti sono continue. */
  private readonly liberi: Sprite[] = [];
  private giro = 0;
  /** Il passo a cui era la simulazione nel frame prima. */
  private passoPrecedente = 0;

  constructor(app: Application, simulazione: Simulazione) {
    this.simulazione = simulazione;
    this.figure = creaFigure();
    const lato = simulazione.config.latoAnimale + 2 * MARGINE_RIQUADRO;
    this.riquadro = new Graphics().rect(0, 0, lato, lato).stroke({ width: 1.5, color: 0xffd34d });
    this.riquadro.visible = false;
    this.radice.addChild(
      this.stratoVegetali,
      this.stratoScie,
      this.stratoAnimali,
      this.stratoUccisioni,
      this.riquadro,
      this.stratoNomi,
    );
    app.stage.addChild(this.radice);
  }

  /** `trascorsiMs`: il tempo reale dal frame prima, 0 in pausa. */
  aggiorna(selezionato: Animale | null, trascorsiMs: number): void {
    ++this.giro;
    const svolta = 1 - SVOLTA_RESTANTE_PER_PASSO ** (this.simulazione.numeroPasso - this.passoPrecedente);

    this.aggiornaVegetali();
    for (const animali of this.simulazione.popolazione.values()) {
      for (const animale of animali) this.aggiornaAnimale(animale, svolta);
    }
    this.passoPrecedente = this.simulazione.numeroPasso;
    this.aggiornaUccisioni(trascorsiMs);
    for (const [animale, figura] of this.animali) {
      if (figura.giro === this.giro) continue;
      if (animale.mangiato) this.segnaUccisione(animale);
      this.togliAnimale(animale, figura);
    }

    this.riquadro.visible = selezionato !== null && this.animali.has(selezionato);
    if (selezionato !== null) {
      this.riquadro.position.set(selezionato.massa.posX - MARGINE_RIQUADRO, selezionato.massa.posY - MARGINE_RIQUADRO);
    }
  }

  /** Toglie tutto dalla scena: a disegno spento un'immagine ferma sembrerebbe lo stato attuale. */
  svuota(): void {
    for (const [animale, figura] of this.animali) this.togliAnimale(animale, figura);
    for (const { sprite } of this.vegetali.values()) this.libera(sprite);
    for (const { sprite } of this.uccisioni) this.libera(sprite);
    this.vegetali.clear();
    this.uccisioni = [];
    this.riquadro.visible = false;
  }

  /** L'animale col centro più vicino al punto, in px del mondo. */
  animaleVicino(x: number, y: number): Animale | null {
    let vicino: Animale | null = null;
    let minima = RAGGIO_CLIC ** 2;
    for (const animali of this.simulazione.popolazione.values()) {
      for (const animale of animali) {
        const dx = animale.massa.posX + animale.massa.larghezza / 2 - x;
        const dy = animale.massa.posY + animale.massa.altezza / 2 - y;
        const distanza = dx * dx + dy * dy;
        if (distanza <= minima) {
          minima = distanza;
          vicino = animale;
        }
      }
    }
    return vicino;
  }

  destroy(): void {
    for (const sprite of this.liberi) sprite.destroy();
    this.radice.destroy({ children: true });
    distruggiFigure(this.figure);
  }

  private aggiornaVegetali(): void {
    const { etaComparsaVegetale } = this.simulazione.config;
    for (const vegetale of this.simulazione.vegetali) {
      let figura = this.vegetali.get(vegetale);
      if (figura === undefined) {
        // Un vegetale non si muove: posizione, lato e colore si scrivono una volta.
        const { posX, posY, larghezza, altezza } = vegetale.massa;
        const sprite = this.prendi(this.stratoVegetali, Texture.WHITE, larghezza);
        sprite.tint = COLORE_VEGETALE;
        sprite.position.set(posX + larghezza / 2, posY + altezza / 2);
        figura = { sprite, giro: 0 };
        this.vegetali.set(vegetale, figura);
      }
      figura.giro = this.giro;
      figura.sprite.alpha = Math.min(1, vegetale.eta / etaComparsaVegetale);
    }
    for (const [vegetale, figura] of this.vegetali) {
      if (figura.giro === this.giro) continue;
      this.libera(figura.sprite);
      this.vegetali.delete(vegetale);
    }
  }

  private aggiornaAnimale(animale: Animale, svolta: number): void {
    const { posX, posY, larghezza, altezza } = animale.massa;
    const x = posX + larghezza / 2;
    const y = posY + altezza / 2;
    let figura = this.animali.get(animale);
    if (figura === undefined) {
      const lato = (LATO_FIGURA * larghezza) / LATO_DI_RIFERIMENTO;
      const sprite = this.prendi(this.stratoAnimali, this.figure.animali[animale.dieta], lato);
      sprite.rotation = Math.atan2(animale.direzioneY, animale.direzioneX);
      figura = { sprite, nome: null, giro: 0, x, y, punti: [], ultimaCorsa: 0, scia: [] };
      this.animali.set(animale, figura);
    }
    figura.giro = this.giro;
    const { sprite } = figura;
    // Dallo spostamento e non dalla direzione, che cambia anche in chi resta fermo a cercare un varco.
    if (x !== figura.x || y !== figura.y) {
      const rotta = Math.atan2(y - figura.y, x - figura.x) - sprite.rotation;
      sprite.rotation += Math.atan2(Math.sin(rotta), Math.cos(rotta)) * svolta;
    }
    if (animale.andatura === "correndo") {
      figura.ultimaCorsa = this.simulazione.numeroPasso;
      this.allungaScia(figura);
    }
    figura.x = x;
    figura.y = y;
    sprite.position.set(x, y);
    sprite.tint = tinta(animale);
    this.aggiornaScia(animale, figura);

    if (this.nomiVisibili) {
      figura.nome ??= this.creaNome(animale);
      figura.nome.position.set(x, posY - DISTANZA_NOME);
    } else if (figura.nome !== null) {
      figura.nome.destroy();
      figura.nome = null;
    }
  }

  /** Aggiunge il punto in cui l'animale era nel frame prima: ha senso solo se da lì è arrivato di corsa. */
  private allungaScia({ punti, x, y }: FiguraAnimale): void {
    const ultimo = punti[punti.length - 1];
    if (ultimo === undefined || this.passoPrecedente - ultimo.passo >= PASSI_FRA_PUNTI) {
      punti.push({ passo: this.passoPrecedente, x, y });
    }
  }

  /** Smettendo di correre si accorcia da sola, perché i tratti scadono. */
  private aggiornaScia(animale: Animale, figura: FiguraAnimale): void {
    const { punti, scia } = figura;
    const passo = this.simulazione.numeroPasso;
    // Un tratto scade con la sua fine e non col suo inizio: un frame può durare più passi di tutta la scia.
    const etaTratto = (i: number): number => passo - (punti[i + 1]?.passo ?? figura.ultimaCorsa);
    while (punti.length > 0 && etaTratto(0) >= DURATA_SCIA_PASSI) punti.shift();

    for (let i = 0; i < punti.length; ++i) {
      const da = punti[i]!;
      const a = punti[i + 1] ?? figura;
      let tratto = scia[i];
      if (tratto === undefined) {
        tratto = this.prendi(this.stratoScie, Texture.WHITE, 0);
        tratto.anchor.set(0, 0.5);
        tratto.tint = COLORI[animale.dieta].maschio;
        scia.push(tratto);
      }
      const freschezza = 1 - etaTratto(i) / DURATA_SCIA_PASSI;
      tratto.position.set(da.x, da.y);
      tratto.rotation = Math.atan2(a.y - da.y, a.x - da.x);
      tratto.setSize(Math.hypot(a.x - da.x, a.y - da.y), SPESSORE_SCIA * freschezza);
      tratto.alpha = TRASPARENZA_SCIA * freschezza;
    }
    while (scia.length > punti.length) this.libera(scia.pop()!);
  }

  private togliAnimale(animale: Animale, { sprite, nome, scia }: FiguraAnimale): void {
    this.libera(sprite);
    for (const tratto of scia) this.libera(tratto);
    nome?.destroy();
    this.animali.delete(animale);
  }

  private segnaUccisione({ massa }: Animale): void {
    const sprite = this.prendi(this.stratoUccisioni, this.figure.uccisione, LATO_FIGURA);
    sprite.position.set(massa.posX + massa.larghezza / 2, massa.posY + massa.altezza / 2);
    this.uccisioni.push({ sprite, etaMs: 0 });
  }

  private aggiornaUccisioni(trascorsiMs: number): void {
    this.uccisioni = this.uccisioni.filter((segno) => {
      segno.etaMs += trascorsiMs;
      const quota = segno.etaMs / DURATA_UCCISIONE_MS;
      if (quota >= 1) {
        this.libera(segno.sprite);
        return false;
      }
      segno.sprite.setSize(LATO_FIGURA * (1 + quota / 2));
      segno.sprite.alpha = 1 - quota;
      return true;
    });
  }

  private creaNome(animale: Animale): BitmapText {
    const nome = new BitmapText({
      text: animale.nome,
      style: { fontFamily: "system-ui, sans-serif", fontSize: 8, fill: 0xffffff },
      anchor: { x: 0.5, y: 1 },
    });
    this.stratoNomi.addChild(nome);
    return nome;
  }

  /** Uno sprite quadrato, col centro nella posizione, dritto, opaco e senza tinta: niente resta di chi lo usava prima. */
  private prendi(strato: Container, texture: Texture, lato: number): Sprite {
    const sprite = this.liberi.pop() ?? new Sprite();
    sprite.texture = texture;
    sprite.setSize(lato);
    sprite.anchor.set(0.5);
    sprite.rotation = 0;
    sprite.alpha = 1;
    sprite.tint = 0xffffff;
    strato.addChild(sprite);
    return sprite;
  }

  private libera(sprite: Sprite): void {
    sprite.removeFromParent();
    this.liberi.push(sprite);
  }
}
