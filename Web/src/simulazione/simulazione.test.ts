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

// Impronte dello stato di 6000 passi (100 s), calcolate dal C# del 2019 con lo stesso seme (Web/fedelta nel
// commit 29672e2) e uguali a quelle del porting. Senza più il C# nel repository, sono la guardia del porting
// fedele: si aggiornano solo quando la fase 2 cambia di proposito il comportamento.
const IMPRONTE_DEL_C_SHARP: Record<number, string> = {
  1: "55295f06965a0351c2bdc453d60bb2823af4e060d82ba7affb6f0e1842ccd233",
  2: "ea5349c5a692c5e8f91a4caa454fc54900e6581b2f1544d1301b8601c29f4a98",
  3: "8d6a0bea8af9bd4d58ff970bb1f3b2089300e3469a2a68371bb306736e66dff8",
};

test("il porting resta identico al C# a ogni passo", () => {
  for (const [seme, attesa] of Object.entries(IMPRONTE_DEL_C_SHARP)) {
    const simulazione = new Simulazione(CONFIGURAZIONE_C_SHARP, Number(seme));
    const scrittore = new ScrittoreStato();
    const impronta = createHash("sha256");
    for (let p = 0; p < 6000; ++p) {
      simulazione.passo();
      impronta.update(scrittore.riga(simulazione) + "\n");
    }
    assert.equal(impronta.digest("hex"), attesa, `seme ${seme}`);
  }
});
