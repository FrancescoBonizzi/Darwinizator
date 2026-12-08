import type { Animale } from "./dominio.ts";
import type { Simulazione } from "./simulazione.ts";

// Lo stato di un passo in una riga, con i float come bit esadecimali: due valori uguali sono uguali al bit e
// non alla stampa. Era il formato del confronto col C#.
// WARNING: il test con le impronte del C# (simulazione.test.ts) hasha queste righe: cambiarne il formato lo
// rompe senza che il comportamento sia cambiato, e le impronte si possono ricalcolare solo dal C#.

const vista = new DataView(new ArrayBuffer(4));

function b(x: number): string {
  // setFloat32 arrotonderebbe in silenzio un valore a cui manca Math.fround, e la riga coinciderebbe col C#.
  if (Math.fround(x) !== x) throw new Error(`Valore non float32 nello stato: ${x}`);
  vista.setFloat32(0, x);
  return vista.getUint32(0).toString(16).toUpperCase().padStart(8, "0");
}

export class ScrittoreStato {
  private readonly giaVisti = new Set<Animale>();
  private vegetaliPrima = -1;

  riga(s: Simulazione): string {
    const p = s.numeroPasso;
    const parti: string[] = [String(p)];
    parti.push(`C${s.contatori.carnivoro.nati},${s.contatori.carnivoro.morti}`);
    parti.push(`E${s.contatori.erbivoro.nati},${s.contatori.erbivoro.morti}`);
    for (const animali of s.popolazione.values()) {
      for (const a of animali) {
        let parte = `${a.nome},${b(a.massa.posX)},${b(a.massa.posY)},${b(a.energia)},${b(a.eta)},${b(a.prossimaEtaRiproduzione)}`;
        if (!this.giaVisti.has(a)) {
          this.giaVisti.add(a);
          parte +=
            `+${a.generazione},${a.sesso === "maschio" ? "M" : "F"},${b(a.durataVita)},${b(a.velocita)},` +
            `${b(a.distanzaVista)},${b(a.attacco)},${b(a.difesa)},${b(a.intervalloRiproduzione)},` +
            `${b(a.energiaMassima)},${b(a.sogliaFame)},${b(a.energiaPerPasto)},` +
            `${a.padre?.nome ?? "-"},${a.madre?.nome ?? "-"}`;
        }
        parti.push(parte);
      }
    }
    let vegetali = `V${s.vegetali.length}`;
    if (p % 60 === 0 || s.vegetali.length !== this.vegetaliPrima) {
      for (const v of s.vegetali) vegetali += `;${b(v.massa.posX)},${b(v.massa.posY)},${b(v.eta)}`;
    }
    this.vegetaliPrima = s.vegetali.length;
    parti.push(vegetali);
    return parti.join("|");
  }
}
