import { BitmapText, Container, Graphics, Sprite, Texture, type Application } from "pixi.js";
import type { Animale, Vegetale } from "../simulazione/dominio.ts";
import type { Simulazione } from "../simulazione/simulazione.ts";

/** Sotto questa trasparenza un animale quasi senza energia non si vedrebbe, e non si saprebbe dove cliccare. */
const TRASPARENZA_MINIMA = 0.1;
/** Un animale è largo 6 px: il clic prende il più vicino entro questa distanza dal centro. */
const RAGGIO_CLIC = 12;
const MARGINE_RIQUADRO = 3;

interface FiguraAnimale {
  readonly sprite: Sprite;
  nome: BitmapText | null;
  giro: number;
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
  private readonly stratoAnimali = new Container();
  private readonly stratoNomi = new Container();
  private readonly riquadro: Graphics;
  private readonly animali = new Map<Animale, FiguraAnimale>();
  private readonly vegetali = new Map<Vegetale, FiguraVegetale>();
  /** Gli sprite tolti dalla scena, da riusare: nascite e morti sono continue. */
  private readonly liberi: Sprite[] = [];
  private giro = 0;

  constructor(app: Application, simulazione: Simulazione) {
    this.simulazione = simulazione;
    const lato = simulazione.config.latoAnimale + 2 * MARGINE_RIQUADRO;
    this.riquadro = new Graphics().rect(0, 0, lato, lato).stroke({ width: 1.5, color: 0xffd34d });
    this.riquadro.visible = false;
    this.radice.addChild(this.stratoVegetali, this.stratoAnimali, this.riquadro, this.stratoNomi);
    app.stage.addChild(this.radice);
  }

  aggiorna(selezionato: Animale | null): void {
    ++this.giro;
    this.aggiornaVegetali();
    for (const animali of this.simulazione.popolazione.values()) {
      for (const animale of animali) this.aggiornaAnimale(animale);
    }
    for (const [animale, figura] of this.animali) {
      if (figura.giro === this.giro) continue;
      this.libera(figura.sprite);
      figura.nome?.destroy();
      this.animali.delete(animale);
    }

    this.riquadro.visible = selezionato !== null && this.animali.has(selezionato);
    if (selezionato !== null) {
      this.riquadro.position.set(selezionato.massa.posX - MARGINE_RIQUADRO, selezionato.massa.posY - MARGINE_RIQUADRO);
    }
  }

  /** Toglie tutto dalla scena: a disegno spento un'immagine ferma sembrerebbe lo stato attuale. */
  svuota(): void {
    for (const { sprite, nome } of this.animali.values()) {
      this.libera(sprite);
      nome?.destroy();
    }
    for (const { sprite } of this.vegetali.values()) this.libera(sprite);
    this.animali.clear();
    this.vegetali.clear();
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
  }

  private aggiornaVegetali(): void {
    const { etaComparsaVegetale } = this.simulazione.config;
    for (const vegetale of this.simulazione.vegetali) {
      let figura = this.vegetali.get(vegetale);
      if (figura === undefined) {
        // Un vegetale non si muove: posizione, lato e colore si scrivono una volta.
        const sprite = this.prendi(this.stratoVegetali, vegetale.massa.larghezza, vegetale.colore);
        sprite.position.set(vegetale.massa.posX, vegetale.massa.posY);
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

  private aggiornaAnimale(animale: Animale): void {
    let figura = this.animali.get(animale);
    if (figura === undefined) {
      const sprite = this.prendi(this.stratoAnimali, animale.massa.larghezza, animale.colore);
      figura = { sprite, nome: null, giro: 0 };
      this.animali.set(animale, figura);
    }
    figura.giro = this.giro;
    const { posX, posY, larghezza } = animale.massa;
    figura.sprite.position.set(posX, posY);
    figura.sprite.alpha = trasparenza(animale);

    if (this.nomiVisibili) {
      figura.nome ??= this.creaNome(animale);
      figura.nome.position.set(posX + larghezza / 2, posY - 1);
    } else if (figura.nome !== null) {
      figura.nome.destroy();
      figura.nome = null;
    }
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

  private prendi(strato: Container, lato: number, colore: string): Sprite {
    const sprite = this.liberi.pop() ?? new Sprite(Texture.WHITE);
    sprite.setSize(lato);
    sprite.tint = `#${colore}`;
    strato.addChild(sprite);
    return sprite;
  }

  private libera(sprite: Sprite): void {
    sprite.removeFromParent();
    this.liberi.push(sprite);
  }
}

/** Proporzionale all'energia. L'energia massima è un tratto che muta e può scendere fino a zero e sotto. */
function trasparenza(animale: Animale): number {
  if (animale.energiaMassima <= 0) return TRASPARENZA_MINIMA;
  return Math.min(1, Math.max(TRASPARENZA_MINIMA, animale.energia / animale.energiaMassima));
}
