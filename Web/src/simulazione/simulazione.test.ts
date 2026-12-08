import assert from "node:assert/strict";
import { createHash } from "node:crypto";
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

// Impronte (sha256) delle righe di stato.ts, una per passo, calcolate dal C# del 2019 con lo stesso seme e
// uguali a quelle del porting: senza più il C# nel repository sono la guardia del porting fedele. Il seme 4
// arriva a poco prima dell'esplosione della popolazione, con circa 300 animali vivi.
// Per ricalcolarle dal C#: `git archive 29672e2 Darwinizator Web/fedelta | tar -x`, poi in Web/fedelta/cs
// `dotnet build -c Release` e `dotnet bin/Release/net10.0/Fedelta.dll <seme> <passi> <file>`, e lo sha256 del
// file (con i fine riga \n di macOS o Linux).
// Al primo cambio voluto del comportamento (fase 2) questo test non dice più il vero: si toglie.
const IMPRONTE_DEL_C_SHARP = [
  { seme: 1, passi: 6000, impronta: "55295f06965a0351c2bdc453d60bb2823af4e060d82ba7affb6f0e1842ccd233" },
  { seme: 2, passi: 6000, impronta: "ea5349c5a692c5e8f91a4caa454fc54900e6581b2f1544d1301b8601c29f4a98" },
  { seme: 3, passi: 6000, impronta: "8d6a0bea8af9bd4d58ff970bb1f3b2089300e3469a2a68371bb306736e66dff8" },
  { seme: 4, passi: 26000, impronta: "9457837489efc7bd6be40ca99034c66b568efca1f99bf62ecaaab4ed481d882b" },
];

test("il porting resta identico al C# a ogni passo", () => {
  for (const { seme, passi, impronta: attesa } of IMPRONTE_DEL_C_SHARP) {
    const simulazione = new Simulazione(CONFIGURAZIONE_C_SHARP, seme);
    const scrittore = new ScrittoreStato();
    const impronta = createHash("sha256");
    for (let p = 0; p < passi; ++p) {
      simulazione.passo();
      impronta.update(scrittore.riga(simulazione) + "\n");
    }
    assert.equal(impronta.digest("hex"), attesa, `seme ${seme}`);
  }
});
