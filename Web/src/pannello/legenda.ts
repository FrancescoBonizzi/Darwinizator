import {
  COLORE_VEGETALE,
  COLORI,
  coloreCss,
  creaCanvas,
  disegnaAnimale,
  disegnaUccisione,
  ingrigisci,
} from "../mondo/aspetto.ts";
import { crea } from "./dom.ts";

const { carnivoro, erbivoro } = COLORI;

const VOCI: readonly { testo: string; disegni: readonly ((penna: CanvasRenderingContext2D) => void)[] }[] = [
  { testo: "Carnivoro", disegni: [disegnaAnimale("carnivoro", carnivoro.maschio)] },
  { testo: "Erbivoro", disegni: [disegnaAnimale("erbivoro", erbivoro.maschio)] },
  {
    testo: "Femmina: più chiara",
    disegni: [disegnaAnimale("carnivoro", carnivoro.femmina), disegnaAnimale("erbivoro", erbivoro.femmina)],
  },
  {
    testo: "Ha fame: ingrigisce",
    disegni: [
      disegnaAnimale("carnivoro", ingrigisci(carnivoro.maschio, 0.5)),
      disegnaAnimale("erbivoro", ingrigisci(erbivoro.maschio, 0.5)),
    ],
  },
  { testo: "Corre: caccia o fugge", disegni: [disegnaCorsa] },
  { testo: "Preda mangiata", disegni: [disegnaUccisione] },
  { testo: "Vegetale", disegni: [disegnaVegetale] },
];

/** Animali e uccisione sono le figure del mondo; scia e vegetale sono ridisegnati, più corta l'una e più grande l'altro. */
export function riempiLegenda(elenco: HTMLElement): void {
  elenco.replaceChildren(
    ...VOCI.map(({ testo, disegni }) => {
      const voce = crea("li");
      const figure = crea("span", "legenda-figure");
      figure.ariaHidden = "true";
      figure.append(...disegni.map(creaCanvas));
      voce.append(figure, testo);
      return voce;
    }),
  );
}

function disegnaCorsa(penna: CanvasRenderingContext2D): void {
  const colore = coloreCss(erbivoro.maschio);
  const scia = penna.createLinearGradient(-11, 0, 3, 0);
  scia.addColorStop(0, `${colore}00`);
  scia.addColorStop(1, `${colore}99`);
  penna.beginPath();
  penna.moveTo(-11, 0);
  penna.lineTo(3, -1.5);
  penna.lineTo(3, 1.5);
  penna.fillStyle = scia;
  penna.fill();
  penna.translate(5, 0);
  disegnaAnimale("erbivoro", erbivoro.maschio)(penna);
}

function disegnaVegetale(penna: CanvasRenderingContext2D): void {
  penna.fillStyle = coloreCss(COLORE_VEGETALE);
  penna.fillRect(-2, -2, 4, 4);
}
