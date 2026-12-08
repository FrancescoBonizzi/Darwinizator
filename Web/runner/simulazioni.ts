import { writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { CONFIGURAZIONE_C_SHARP, secondiDaTick } from "../src/simulazione/configurazione.ts";
import { Simulazione } from "../src/simulazione/simulazione.ts";
import { campiona, type Campione } from "../src/simulazione/statistiche.ts";

const AIUTO = `Simulazioni senza grafica: per ogni seme, un campione per secondo simulato (vivi, affamati, nati, morti e
media e deviazione standard dei tratti dei vivi, per specie e generazione).

  npm run simulazioni -- [--semi 10] [--primo-seme 1] [--secondi 600] [--tetto 5000] [--uscita simulazioni.json]

La simulazione si ferma prima se entrambe le specie si estinguono, o se gli animali vivi superano --tetto: senza un
limite inferiore ai tratti, l'intervallo di riproduzione può scendere sotto zero e la popolazione esplode
(seme 4, verso i 450 s), come nel C#.`;

const { values } = parseArgs({
  options: {
    semi: { type: "string", default: "10" },
    "primo-seme": { type: "string", default: "1" },
    secondi: { type: "string", default: "600" },
    tetto: { type: "string", default: "5000" },
    uscita: { type: "string", default: "simulazioni.json" },
    help: { type: "boolean", default: false },
  },
});

if (values.help) {
  console.log(AIUTO);
  process.exit(0);
}

const numeroSemi = intero(values.semi, "--semi");
const primoSeme = intero(values["primo-seme"], "--primo-seme");
const secondi = intero(values.secondi, "--secondi");
const tetto = intero(values.tetto, "--tetto");
const config = CONFIGURAZIONE_C_SHARP;
const passi = Math.ceil(secondi / secondiDaTick(config.durataPassoTick));

type Esito = "completamento" | "estinzione" | "esplosione";
const simulazioni: { seme: number; esito: Esito; campioni: Campione[] }[] = [];
for (let seme = primoSeme; seme < primoSeme + numeroSemi; ++seme) {
  const inizio = performance.now();
  const simulazione = new Simulazione(config, seme);
  const campioni: Campione[] = [];
  simulazione.allAggiornamentoDati(() => {
    const secondo = secondiDaTick(simulazione.numeroPasso * config.durataPassoTick);
    campioni.push(campiona(simulazione, secondo));
  });
  let esito: Esito = "completamento";
  for (let p = 0; p < passi; ++p) {
    simulazione.passo();
    const vivi = simulazione.specie("carnivoro").length + simulazione.specie("erbivoro").length;
    if (vivi === 0) {
      esito = "estinzione";
      break;
    }
    if (vivi > tetto) {
      esito = "esplosione";
      break;
    }
  }
  // Estinzione ed esplosione cadono quasi sempre fra due campioni: senza quello finale il JSON non le mostra.
  const secondoFinale = secondiDaTick(simulazione.numeroPasso * config.durataPassoTick);
  if (esito !== "completamento" && campioni.at(-1)?.secondo !== secondoFinale) {
    campioni.push(campiona(simulazione, secondoFinale));
  }
  simulazioni.push({ seme, esito, campioni });
  console.log(
    `seme ${seme}: ${esito} dopo ${simulazione.numeroPasso} passi in ${Math.round(performance.now() - inizio)} ms, ` +
      `vivi alla fine ${simulazione.specie("carnivoro").length} carnivori e ` +
      `${simulazione.specie("erbivoro").length} erbivori`,
  );
}

writeFileSync(values.uscita, JSON.stringify({ config, secondi, simulazioni }));
console.log(`Scritto ${values.uscita}`);

function intero(testo: string, nome: string): number {
  const n = Number(testo);
  if (!Number.isInteger(n) || n < 0) throw new Error(`${nome} vuole un intero non negativo: ${testo}`);
  return n;
}
