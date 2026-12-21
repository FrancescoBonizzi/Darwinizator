# CLAUDE.md

Darwinizator è un simulatore di selezione naturale: erbivori, carnivori e vegetali in un mondo 2D, con
tratti ereditari che mutano a ogni nascita. L'obiettivo è vedere quali tratti si affermano col passare
delle generazioni.

## Stato del repository

Cosa si fa, in che ordine e le decisioni già prese: `ROADMAP.md`. Una decisione nuova lo aggiorna nello
stesso cambio.

Tutto il codice sta in `Web/`. Il nucleo della simulazione è in `Web/src/simulazione/`, TypeScript senza Pixi
né DOM, perché gira anche in Node (26 o successivo, che esegue i `.ts` senza build). Comandi, da `Web/`:

- `npm run dev`: la simulazione nel browser;
- `npm run build`: type-check dell'interfaccia e del nucleo, poi build (`dev` controlla solo l'interfaccia);
- `npm run simulazioni -- --help`: simulazioni senza grafica, con le statistiche dei tratti per generazione.

L'interfaccia legge soltanto le liste del nucleo: riordinarle, scriverci o chiamare i suoi generatori casuali
cambia l'esito del seme. Dopo un cambio che tocca interfaccia e nucleo insieme, lo stato della pagina allo stesso
passo dev'essere uguale a quello di Node: in sviluppo la pagina espone la simulazione come `schermata.simulazione`.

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
