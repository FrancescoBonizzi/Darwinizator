import assert from "node:assert/strict";
import { test } from "node:test";
import { ScrittoreStato } from "./stato.ts";
import { CONFIGURAZIONE_C_SHARP } from "./configurazione.ts";
import { Simulazione } from "./simulazione.ts";

// 3000 passi (50 s) attraversano nascite, attacchi, ricarica dei vegetali e prime morti di vecchiaia: una
// casualità senza seme in uno di quei rami fa divergere due simulazioni con lo stesso seme.
const PASSI = 3000;

function stati(seme: number): string[] {
  const simulazione = new Simulazione(CONFIGURAZIONE_C_SHARP, seme);
  const scrittore = new ScrittoreStato();
  const righe: string[] = [];
  for (let p = 0; p < PASSI; ++p) {
    simulazione.passo();
    righe.push(scrittore.riga(simulazione));
  }
  return righe;
}

test("lo stesso seme ripete la stessa simulazione, senza Math.random", (t) => {
  t.mock.method(Math, "random", () => {
    throw new Error("Math.random nella simulazione: non si ripete dal seme");
  });

  const prima = stati(7);
  const seconda = stati(7);

  assert.deepEqual(seconda, prima);
  assert.ok(prima.some((riga) => riga.includes("+2,")), "nessuna nascita: il test non copre la riproduzione");
});

test("semi diversi danno simulazioni diverse", () => {
  assert.notDeepEqual(stati(8), stati(7));
});
