# CLAUDE.md

Darwinizator è un simulatore di selezione naturale: erbivori, carnivori e vegetali in un mondo 2D, con
tratti ereditari che mutano a ogni nascita. L'obiettivo è vedere quali tratti si affermano col passare
delle generazioni.

## Stato del repository

È in corso il passaggio dalla versione C# del 2019 a una versione web. Cosa si fa, in che ordine e le
decisioni già prese: `ROADMAP.md`. Una decisione nuova lo aggiorna nello stesso cambio.

- `Darwinizator/`: il nucleo della simulazione in C# (`netstandard2.0`). È la **specifica di riferimento**
  per il porting: si legge, non si modifica.
- `GUI/`: rendering MonoGame e pannello WinForms con i grafici (.NET Framework 4.7.2, solo Windows).
  Non si compila su macOS e non serve compilarlo.
- `Web/`: la versione web (fase 1 della roadmap). Il nucleo della simulazione sta in `Web/src/simulazione/`,
  TypeScript senza Pixi né DOM, perché gira anche in Node (26 o successivo, che esegue i `.ts` senza build).
  Comandi, da `Web/`:
  - `npm run build`: type-check del gioco e del nucleo, poi build;
  - `npm test`: test del nucleo (`node --test`);
  - `npm run fedelta -- [semi] [passi] [primo seme]`: confronto passo per passo col C# (serve l'SDK .NET);
    va lanciato dopo ogni modifica al nucleo finché vale il porting fedele;
  - `npm run simulazioni -- --help`: simulazioni senza grafica, con le statistiche dei tratti per generazione.

La parte C# si toglie per intero, insieme a `Darwinizator.sln`, `Traits randomization study.xlsx`, `Web/fedelta/`
e al topic `monogame` del repository, nella PR subito dopo il porting del nucleo: .NET deve uscire il prima
possibile.

## Lingua

Testi dell'interfaccia, commenti nel codice, commit, PR e documentazione in italiano. I nomi nel codice
seguono il dominio: dieta, tratti, generazione, energia, durata della vita. Un'esecuzione dall'inizio è una
«simulazione», mai una «corsa».

## Flusso di lavoro

- Un branch per lavoro, PR verso `master`, merge squash. Conventional Commits in italiano con il
  participio passato (`feat(simulazione): aggiunta la mutazione proporzionale al tratto`).
- Il ramo principale ha un ruleset che vieta cancellazione e force push.
- Le issue sono spente: il lavoro da fare sta in `ROADMAP.md`.
- Le Actions accettano solo action pinnate per SHA completo (policy del repository): un workflow con
  `uses: x@v4` fallisce. Le vulnerabilità si segnalano in privato (Security → Report a vulnerability).
