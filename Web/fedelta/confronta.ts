import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CONFIGURAZIONE_C_SHARP } from "../src/simulazione/configurazione.ts";
import { Simulazione } from "../src/simulazione/simulazione.ts";
import { ScrittoreStato } from "./stato.ts";

// Confronta il porting col C# passo per passo: stesso seme, stesso stato a ogni passo, al bit.
// Uso: npm run fedelta -- [numero di semi] [passi] [primo seme]. Serve l'SDK .NET.

const numeroSemi = Number(process.argv[2] ?? 10);
const passi = Number(process.argv[3] ?? 6000);
const primoSeme = Number(process.argv[4] ?? 1);
const cartellaCs = join(dirname(fileURLToPath(import.meta.url)), "cs");
const cartellaUscite = mkdtempSync(join(tmpdir(), "darwinizator-fedelta-"));

execFileSync("dotnet", ["build", "-c", "Release", "-v", "q", "-nologo"], { cwd: cartellaCs, stdio: "inherit" });
const dll = join(cartellaCs, "bin", "Release", "net10.0", "Fedelta.dll");

let divergenze = 0;
try {
  for (let seme = primoSeme; seme < primoSeme + numeroSemi; ++seme) {
    const fileCs = join(cartellaUscite, `cs-${seme}.txt`);
    execFileSync("dotnet", [dll, String(seme), String(passi), fileCs]);
    const righeCs = readFileSync(fileCs, "utf8").split("\n");

    const simulazione = new Simulazione(CONFIGURAZIONE_C_SHARP, seme);
    const scrittore = new ScrittoreStato();
    let esito = "identico";
    for (let p = 1; p <= passi; ++p) {
      simulazione.passo();
      const rigaTs = scrittore.riga(simulazione);
      const rigaCs = righeCs[p - 1] ?? "";
      if (rigaTs !== rigaCs) {
        esito = `diverge al passo ${p}\n${descriviDifferenza(rigaCs, rigaTs)}`;
        ++divergenze;
        break;
      }
    }
    const vivi = [...simulazione.popolazione.values()].map((a) => a.length).join("/");
    console.log(`seme ${seme}: ${esito} (vivi carnivori/erbivori a fine corsa: ${vivi})`);
  }
} finally {
  rmSync(cartellaUscite, { recursive: true, force: true });
}

if (divergenze > 0) process.exit(1);

function descriviDifferenza(rigaCs: string, rigaTs: string): string {
  const cs = rigaCs.split("|");
  const ts = rigaTs.split("|");
  for (let i = 0; i < Math.max(cs.length, ts.length); ++i) {
    if (cs[i] !== ts[i]) return `  campo ${i}\n  C#: ${(cs[i] ?? "<assente>").slice(0, 400)}\n  TS: ${(ts[i] ?? "<assente>").slice(0, 400)}`;
  }
  return "  righe uguali campo per campo";
}
