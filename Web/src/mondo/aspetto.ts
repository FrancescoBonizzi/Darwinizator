import { Graphics, Rectangle, type Renderer, type Texture } from "pixi.js";
import { haFame, type Animale, type Dieta, type Sesso } from "../simulazione/dominio.ts";

/** Un colore per specie, chiaro nelle femmine. */
export const COLORI: Record<Dieta, Record<Sesso, number>> = {
  carnivoro: { maschio: 0xff3b30, femmina: 0xff9e8c },
  erbivoro: { maschio: 0x3478ff, femmina: 0x96c8ff },
};
export const COLORE_VEGETALE = 0x228b22;
const COLORE_UCCISIONE = 0xffe278;
const COLORE_CONTORNO = 0x05080f;

/** Chi ha fame ingrigisce, da subito quanto basta per notarlo e del tutto quando sta per morire. */
const GRIGIO = 0x5c626e;
const GRIGIO_APPENA_AFFAMATO = 0.35;

/** Lato del riquadro in cui sono disegnate le figure, che hanno al centro il corpo dell'animale. */
export const LATO_FIGURA = 24;
/** Le figure sono disegnate per un animale di questo lato. */
export const LATO_DI_RIFERIMENTO = 6;
const RISOLUZIONE_FIGURE = 4;

export interface Figure {
  readonly animali: Record<Dieta, Texture>;
  readonly uccisione: Texture;
}

/** Gli animali sono bianchi, da tingere, e guardano a destra. Un filo scuro li stacca quando sono ammassati. */
export function creaFigure(renderer: Renderer): Figure {
  const contorno = { width: 0.7, color: COLORE_CONTORNO, alpha: 0.75 };
  const punta = new Graphics().poly([6.5, 0, -4.5, 4, -2.5, 0, -4.5, -4]).fill(0xffffff).stroke(contorno);
  const goccia = new Graphics()
    .moveTo(-5.5, 0)
    .arc(1, 0, 3.2, -2.1, 2.1)
    .closePath()
    .fill(0xffffff)
    .stroke(contorno);
  const raggi = new Graphics();
  for (let i = 0; i < 6; ++i) {
    const angolo = (i * Math.PI) / 3;
    raggi.moveTo(Math.cos(angolo) * 5, Math.sin(angolo) * 5).lineTo(Math.cos(angolo) * 10, Math.sin(angolo) * 10);
  }
  raggi.stroke({ width: 1.5, color: COLORE_UCCISIONE });
  return {
    animali: { carnivoro: creaTexture(renderer, punta), erbivoro: creaTexture(renderer, goccia) },
    uccisione: creaTexture(renderer, raggi),
  };
}

export function distruggiFigure({ animali, uccisione }: Figure): void {
  for (const texture of [animali.carnivoro, animali.erbivoro, uccisione]) texture.destroy(true);
}

export function tinta(animale: Animale): number {
  const colore = COLORI[animale.dieta][animale.sesso];
  if (!haFame(animale)) return colore;
  const digiuno = 1 - Math.max(0, animale.energia) / animale.sogliaFame;
  return mescola(colore, GRIGIO, GRIGIO_APPENA_AFFAMATO + (1 - GRIGIO_APPENA_AFFAMATO) * digiuno);
}

function creaTexture(renderer: Renderer, disegno: Graphics): Texture {
  const texture = renderer.generateTexture({
    target: disegno,
    frame: new Rectangle(-LATO_FIGURA / 2, -LATO_FIGURA / 2, LATO_FIGURA, LATO_FIGURA),
    resolution: RISOLUZIONE_FIGURE,
    antialias: true,
    // Il mondo di solito è disegnato più piccolo della texture: senza mipmap i bordi sfarfallano.
    textureSourceOptions: { autoGenerateMipmaps: true },
  });
  texture.source.updateMipmaps();
  disegno.destroy();
  return texture;
}

/** `quota` 0 dà il primo colore, 1 il secondo. */
function mescola(da: number, a: number, quota: number): number {
  let risultato = 0;
  for (const scorrimento of [16, 8, 0]) {
    const inizio = (da >> scorrimento) & 0xff;
    const fine = (a >> scorrimento) & 0xff;
    risultato |= Math.round(inizio + (fine - inizio) * quota) << scorrimento;
  }
  return risultato;
}
