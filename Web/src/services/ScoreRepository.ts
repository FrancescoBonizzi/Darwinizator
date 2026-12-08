import { GAME } from "../config.ts";

type ScoreKey = "last" | "record" | "lastIsRecord";

const key = (name: ScoreKey) => `${GAME.storagePrefix}-score-${name}`;

// localStorage lancia con lo storage bloccato (navigazione privata di alcuni browser, cookie disattivati):
// il game over deve comparire lo stesso, al più senza record.
const read = (name: ScoreKey): number => {
  try {
    const value = Number(localStorage.getItem(key(name)));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
};

const write = (name: ScoreKey, value: number) => {
  try {
    localStorage.setItem(key(name), value.toString());
  } catch {}
};

export default {
  getLast: () => read("last"),
  getRecord: () => read("record"),
  // Salvato insieme al punteggio: dedurlo dopo con score === record darebbe "nuovo record" anche al pareggio.
  lastIsRecord: () => read("lastIsRecord") === 1,

  saveGameOver(score: number): void {
    write("last", score);
    const isNewRecord = score > read("record");
    if (isNewRecord) write("record", score);
    write("lastIsRecord", isNewRecord ? 1 : 0);
  },
};
