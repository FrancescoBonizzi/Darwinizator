# Roadmap – Darwinizator

Darwinizator nasce nel 2019 in C#, con MonoGame e WinForms, e gira solo su Windows. L'obiettivo è portarlo
sul web e poi rivedere la simulazione, perché oggi non può rispondere alla domanda per cui esiste: quali
tratti vengono selezionati.

Il lavoro procede in due fasi, in quest'ordine:

1. **Porting fedele**: la simulazione si comporta come in C#, difetti compresi.
2. **Revisione della simulazione**: le correzioni, ciascuna misurata.

Tenerle separate permette di confrontare la seconda con la prima: un porting che corregge strada facendo
non lascia un punto di partenza da misurare.

## Decisioni

### Tecnica

| Tema | Decisione | Perché |
| --- | --- | --- |
| Base | Lo starter della skill `giochi-pixijs` (PixiJS 8, Vite, TypeScript, Navigo in modalità hash), copiato in `Web/` come negli altri giochi | Resize, letterbox, ciclo di vita della partita e pausa a scheda nascosta sono già risolti e provati. Il rendering della simulazione è minimo (quadrati e punti), quindi un Canvas 2D a mano basterebbe, ma tutto il resto andrebbe riscritto. |
| Nucleo della simulazione | Puro TypeScript in `Web/src/simulazione/`, senza import da Pixi né dal DOM | Lo stesso codice gira nel browser e in Node, per le simulazioni senza grafica della fase 2. |
| Casualità | Un generatore pseudo-casuale con seme (mulberry32), iniettato nel nucleo in tre flussi derivati dal seme (generatore, evoluzione, valutatore); nessuna chiamata a `Math.random` nella simulazione | Una simulazione interessante si ripete e due varianti si confrontano sullo stesso seme. I tre flussi sono i tre `Random` statici del C#: con lo stesso algoritmo in C# il porting si confronta passo per passo. |
| Tempo | Un passo fisso di simulazione (166 667 tick, cioè 1/60 s: il `TargetElapsedTime` di MonoGame, letto nella 3.8.1 decompilata) separato dal disegno, contato in tick interi; si accelera facendo più passi per frame (×1, ×4, ×16), mai allungando il passo | Il ticker del browser ha un `deltaMS` variabile, mentre la simulazione C# assume passi tutti uguali (età ed energia avanzano di una quantità fissa per passo). Fare più passi lascia identico l'esito a ogni velocità. |
| Grafici e statistiche | Pannello HTML accanto al canvas, grafici con uPlot (vedi Prodotto) | Come per i menu degli altri giochi, testi e grafici costano meno fuori da Pixi. |
| Parametri | Tutti i valori iniziali (in C# `StartingValues` in `GlobalVariables.cs`) in un solo modulo di configurazione | Con la fase 2 diventano le manopole dell'esperimento. |
| Aritmetica | I valori `float` del C# passano da `Math.fround` a ogni operazione | Senza, età ed energia arrivano alle soglie un passo dopo e il confronto col C# diverge. |
| Prova di fedeltà | Confronto passo per passo col C# (`Web/fedelta`, nel commit `29672e2`): l'harness compila i sorgenti di `Darwinizator/` senza modificarli, con un `Random` col seme al posto di `System.Random`, e confronta lo stato di ogni animale e vegetale al bit | Un confronto sulla forma delle curve non vede i difetti piccoli (un cadavere mangiato due volte), che sono proprio il punto di partenza della fase 2. Il riferimento è il C# su .NET 10, non la GUI su .NET Framework. Uscito il C#, la guardia è un test con l'impronta dello stato del C# su 3 semi × 6000 passi e sul seme 4 fino a 26 000 passi: copre meno della prova completa. |
| Tipi nel nucleo | Il nucleo e il runner girano in Node senza build: `tsconfig.simulazione.json` (niente DOM, `erasableSyntaxOnly`, `verbatimModuleSyntax`) | Node toglie i tipi da sé ma non accetta `enum` né import di tipi senza `type`, e `tsc` non lo segnala. |
| Pubblicazione | Come gli altri giochi, sul sito `imaginesoftware.it` tramite `site-craft` | Da decidere a fine fase 1 se vale la pena. `Web/index.html` ha già canonical, og e JSON-LD verso il sito, come gli altri giochi: se non si pubblica, si tolgono. |

### Prodotto

- **Comandi**: quelli del C# (pausa, nomi sugli animali, rendering spento), più velocità ×1/×4/×16 (più
  passi per frame; col rendering spento, quanti ne stanno in un budget di tempo per frame, così pausa e
  comandi continuano a rispondere), «Nuova simulazione» con il seme in un
  campo, e riavvio con i parametri iniziali modificati. In C# il rendering spento non accelerava: MonoGame
  resta a 60 passi al secondo.
- **Selezione di un animale**: cliccandolo, una scheda accanto al mondo con nome, dieta, sesso, generazione,
  età, energia, i nove tratti e i genitori, cliccabili se sono vivi.
- **Grafici**: la popolazione nel tempo, non la linea paterna del C#: vivi per specie al secondo e, per ogni
  tratto, media e banda di ± deviazione standard dei vivi, per specie. Libreria: uPlot (circa 50 kB, fatta
  per serie temporali e con le bande).

## Fasi

### 1. Porting fedele sul web

- [x] Copiare lo starter in `Web/`, aggiornare le versioni delle librerie e rinominare (`darwinizator`).
- [x] Portare il nucleo in TypeScript (`Animal`, `Mass`, `Generator`, `Evolutionator`, `Evaluator`,
  `Simulator`), con la stessa logica e gli stessi valori iniziali, più seme e passo fisso.
- [x] Runner senza grafica in Node (`npm run simulazioni`): N simulazioni con semi diversi, e in uscita la distribuzione dei tratti per
  generazione (JSON). È lo strumento di misura della fase 2.
- [x] Prova di fedeltà: identico al C# al bit, a ogni passo, su 10 semi per 18 000 passi (5 minuti simulati),
  e sul seme 4 fino a 521 426 animali vivi. Controprova: un cadavere reso non più mangiabile diverge entro
  il passo 1142 su tre semi su tre.
- [x] Togliere la parte C# per intero, subito dopo il porting del nucleo, perché .NET esca il prima
  possibile: `Darwinizator/`, `GUI/`, `Web/fedelta/`, `Darwinizator.sln`, `Traits randomization study.xlsx`,
  il `.gitignore` di Visual Studio, il topic `monogame`. Il C# resta nella storia git, commit `29672e2`.
- [ ] Attivare il code scanning con CodeQL (default setup), quando il C# è uscito e c'è solo TypeScript,
  e controllare che la prima analisi riesca: è già attivo sugli altri repository pubblici.
- [ ] Rendering Pixi: carnivori in rosso, erbivori in blu (maschi e femmine in due tonalità), vegetali verdi;
  mondo 500×500 come in C#. Gli animali sbiadiscono man mano che perdono energia (trasparenza proporzionale
  a energia / energia massima), i vegetali compaiono in dissolvenza nei primi 0,5 di età (era
  `GUI/HexToColorConverter.cs`).
- [ ] Comandi del pannello C#: pausa, modalità debug, rendering spento.
- [ ] Comandi nuovi: velocità ×1/×4/×16, «Nuova simulazione» col seme, riavvio con i parametri modificati.
- [ ] Selezione di un animale: la scheda con stato, tratti e genitori (vedi Prodotto).
- [ ] Pannello statistiche: i contatori di oggi (nati, vivi, affamati, morti, generazione più lunga) e i
  grafici dei tratti.
- [ ] GIF del README rifatta dalla versione web (il README è già in italiano; la GIF è ancora del C#).

### 2. Revisione della simulazione

L'analisi dettagliata arriva all'inizio di questa fase. Questi sono i difetti già trovati leggendo il codice
C# (i file citati sono nel commit `29672e2`); ognuno si corregge con una misura prima e una dopo, prese col runner della fase 1.

**Perché l'esperimento oggi non risponde**

- [ ] **Le simulazioni finiscono prima che la selezione possa agire**: su 10 semi da 10 minuti, 8 si estinguono
  fra 97 e 296 s, e i carnivori muoiono sempre (`npm run simulazioni`, semi 1-10).
- [ ] **I tratti non hanno limiti**: la mutazione può portare un tratto sotto zero. Nei semi 4 e 7 l'intervallo
  di riproduzione degli erbivori scende sotto zero (−0,20 al passo 27 136 nel seme 4), da lì una coppia si
  riproduce a ogni passo e la popolazione esplode (da 302 a 521 426 erbivori in 84 passi, 1,4 s simulati; identico in C#).
  Il runner ferma la simulazione oltre un tetto di animali vivi e la segna «esplosione».
- [ ] **I tratti non hanno costo**: muoversi e attaccare consumano un'energia fissa, indipendente da
  velocità, forza o massa (le `TODO` in `Evaluator.cs`). Senza un costo non c'è un compromesso da
  selezionare, e tutti i tratti salgono insieme.
- [ ] **La mutazione è ±1 assoluto** (`Evolutionator.Randomize`) su tratti di scala molto diversa: il 20% di
  `AttackPower` (5), l'1% di `MovementSpeed` (100), lo 0,01% di `SeeDistance` (10000). Va resa
  proporzionale al valore del tratto.
- [ ] **Il figlio eredita la media dei genitori**: la media dimezza la varianza a ogni nascita e la
  mutazione di ±1 ne rimette una quantità fissa, quindi la dispersione si stabilizza intorno a 0,8 in unità
  assolute, qualunque sia la scala del tratto: conta su attacco e difesa (5), è nulla su velocità e vista.
  Alternativa da misurare: ogni tratto preso da uno dei due genitori, più la mutazione proporzionale.
- [ ] **I grafici seguono una linea paterna, non la popolazione**: il pannello C# traccia i tratti
  dell'animale con la generazione più lunga e dei suoi padri, fino a 5 generazioni. Si chiude con la UI
  della fase 1: media e dispersione della popolazione viva nel tempo (vedi Prodotto); la vista per
  generazione la dà il runner.

**Comportamento**

- [ ] **Ogni animale tiene in memoria padre e madre**: la memoria cresce col totale dei nati, non coi vivi.
  La scheda dell'animale selezionato mostra i genitori, ma bastano i loro nomi più un rimando all'animale
  finché è vivo.

- [ ] **Vede il primo, non il più vicino**: nemico, vegetale e alleato sono il primo della lista entro il
  raggio, quindi la preda fugge da un predatore qualunque.
- [ ] **`Distance` restituisce il quadrato della distanza**: `SeeDistance = 10000` è un raggio di 100 px.
  Nel porting il nome dice cosa calcola; qui si decide l'unità del tratto.
- [ ] **Le collisioni sfuggono**: la griglia ha celle da 1 px e il controllo guarda solo la cella di
  destinazione, mentre gli animali misurano 6×6.
- [ ] **Movimento solo in diagonale**: avvicinarsi, fuggire e il movimento casuale si muovono di ±1 su
  entrambi gli assi.
- [ ] **Unità miste**: età ed energia avanzano di una quantità fissa per passo (`EvaluateAge`,
  `EvaluateMoveEnergyCost`), movimento e velocità sono per secondo. Tutto in secondi, così i parametri
  hanno un'unità leggibile (la durata della vita di 30 vale oggi 3000 passi, cioè 50 s).
- [ ] **«Deads/minute» conta i morti dell'ultimo secondo**: l'intervallo di aggiornamento è di 1 s.

### 3. Grafica

- [ ] Valutare se sostituire quadrati e puntini colorati con una grafica più leggibile: si deve capire a
  colpo d'occhio chi è carnivoro o erbivoro, maschio o femmina, affamato, e cosa sta facendo.
