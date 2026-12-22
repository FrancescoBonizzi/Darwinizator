import { CanvasSource, Texture } from "pixi.js";
import { haFame, type Animale, type Dieta, type Sesso } from "../simulazione/dominio.ts";

/** Un colore per specie, chiaro nelle femmine. */
export const COLORI: Record<Dieta, Record<Sesso, number>> = {
  carnivoro: { maschio: 0xff3b30, femmina: 0xff9e8c },
  erbivoro: { maschio: 0x3478ff, femmina: 0x96c8ff },
};
export const COLORE_VEGETALE = 0x228b22;
const BIANCO = 0xffffff;
const COLORE_UCCISIONE = "#ffe278";
const COLORE_CONTORNO = "rgb(5 8 15 / 75%)";

/** Chi ha fame ingrigisce, da subito quanto basta per notarlo e del tutto quando sta per morire. */
const GRIGIO = 0x5c626e;
const GRIGIO_APPENA_AFFAMATO = 0.35;

/** Lato del riquadro in cui sono disegnate le figure, che hanno al centro il corpo dell'animale. */
export const LATO_FIGURA = 24;
/** Le figure sono disegnate per un animale di questo lato. */
export const LATO_DI_RIFERIMENTO = 6;
const RISOLUZIONE_FIGURE = 4;

type Penna = CanvasRenderingContext2D;

/** Guardano a destra, con l'origine al centro del corpo. */
const SAGOME: Record<Dieta, (penna: Penna) => void> = {
  carnivoro: (penna) => {
    penna.moveTo(6.5, 0);
    penna.lineTo(-4.5, 4);
    penna.lineTo(-2.5, 0);
    penna.lineTo(-4.5, -4);
  },
  erbivoro: (penna) => {
    penna.moveTo(-5.5, 0);
    penna.arc(1, 0, 3.2, -2.1, 2.1);
  },
};

export interface Figure {
  readonly animali: Record<Dieta, Texture>;
  readonly uccisione: Texture;
}

/** Gli animali sono bianchi, da tingere. */
export function creaFigure(): Figure {
  return {
    animali: {
      carnivoro: creaTexture(disegnaAnimale("carnivoro", BIANCO)),
      erbivoro: creaTexture(disegnaAnimale("erbivoro", BIANCO)),
    },
    uccisione: creaTexture(disegnaUccisione),
  };
}

export function distruggiFigure({ animali, uccisione }: Figure): void {
  for (const texture of [animali.carnivoro, animali.erbivoro, uccisione]) texture.destroy(true);
}

export function tinta(animale: Animale): number {
  const colore = COLORI[animale.dieta][animale.sesso];
  if (!haFame(animale)) return colore;
  return ingrigisci(colore, 1 - Math.max(0, animale.energia) / animale.sogliaFame);
}

/** `digiuno` va da 0, appena affamato, a 1, senza più energia. */
export function ingrigisci(colore: number, digiuno: number): number {
  return mescola(colore, GRIGIO, GRIGIO_APPENA_AFFAMATO + (1 - GRIGIO_APPENA_AFFAMATO) * digiuno);
}

/** Un filo scuro stacca gli animali quando sono ammassati. */
export function disegnaAnimale(dieta: Dieta, colore: number): (penna: Penna) => void {
  return (penna) => {
    penna.beginPath();
    SAGOME[dieta](penna);
    penna.closePath();
    penna.fillStyle = coloreCss(colore);
    penna.fill();
    penna.lineWidth = 0.7;
    penna.strokeStyle = COLORE_CONTORNO;
    penna.stroke();
  };
}

export function disegnaUccisione(penna: Penna): void {
  penna.beginPath();
  for (let i = 0; i < 6; ++i) {
    const angolo = (i * Math.PI) / 3;
    penna.moveTo(Math.cos(angolo) * 5, Math.sin(angolo) * 5);
    penna.lineTo(Math.cos(angolo) * 10, Math.sin(angolo) * 10);
  }
  penna.lineWidth = 1.5;
  penna.strokeStyle = COLORE_UCCISIONE;
  penna.stroke();
}

export function coloreCss(colore: number): string {
  return `#${colore.toString(16).padStart(6, "0")}`;
}

/** Un canvas di `LATO_FIGURA`, con l'origine della penna al centro. */
export function creaCanvas(disegna: (penna: Penna) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = LATO_FIGURA * RISOLUZIONE_FIGURE;
  const penna = canvas.getContext("2d");
  if (penna === null) throw new Error("Il browser non può disegnare le figure degli animali");
  penna.scale(RISOLUZIONE_FIGURE, RISOLUZIONE_FIGURE);
  penna.translate(LATO_FIGURA / 2, LATO_FIGURA / 2);
  disegna(penna);
  return canvas;
}

function creaTexture(disegna: (penna: Penna) => void): Texture {
  // NOTE: da un canvas e non dal renderer. Se il browser perde il contesto grafico Pixi ricarica i canvas, mentre una
  // texture disegnata dal renderer torna vuota e gli animali sparirebbero.
  const resource = creaCanvas(disegna);
  // Il mondo di solito è più piccolo della texture: senza mipmap i bordi sfarfallano.
  return new Texture({
    source: new CanvasSource({ resource, resolution: RISOLUZIONE_FIGURE, autoGenerateMipmaps: true }),
  });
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
