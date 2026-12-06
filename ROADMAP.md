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
| Nucleo della simulazione | Puro TypeScript in `Web/src/simulazione/`, senza import da Pixi né dal DOM | Lo stesso codice gira nel browser e in Node, per le corse senza grafica della fase 2. |
| Casualità | Un generatore pseudo-casuale con seme, iniettato nel nucleo; nessuna chiamata a `Math.random` nella simulazione | Una corsa interessante si ripete e due varianti si confrontano sullo stesso seme. In C# ogni classe ha il suo `Random` senza seme. |
| Tempo | Un passo fisso di simulazione (1/60 s, come il default di MonoGame che il C# usa) separato dal disegno; si accelera facendo più passi per frame (×1, ×4, ×16), mai allungando il passo | Il ticker del browser ha un `deltaMS` variabile, mentre la simulazione C# assume passi tutti uguali (età ed energia avanzano di una quantità fissa per passo). Fare più passi lascia identico l'esito a ogni velocità. |
| Grafici e statistiche | Pannello HTML accanto al canvas; libreria di grafici leggera da scegliere all'inizio della fase 1 | Come per i menu degli altri giochi, testi e grafici costano meno fuori da Pixi. |
| Parametri | Tutti i valori iniziali (oggi `StartingValues` in `GlobalVariables.cs`) in un solo modulo di configurazione | Con la fase 2 diventano le manopole dell'esperimento. |
| Pubblicazione | Come gli altri giochi, sul sito `imaginesoftware.it` tramite `site-craft` | Da decidere a fine fase 1 se vale la pena. |

### Prodotto

Da decidere prima di scrivere la UI, nella fase 1:

- **Comandi**: in C# ci sono pausa, modalità debug (nomi sugli animali) e rendering spento (la simulazione
  prosegue senza disegno); si riportano. Da decidere se aggiungere velocità, nuova corsa col seme, riavvio
  con parametri modificati.
- **Selezione di un animale**: cliccandolo se ne vedono tratti, energia e genitori?
- **Grafici**: cosa mostrare. Oggi il pannello traccia i tratti di una sola linea paterna (le ultime 5
  generazioni dell'animale con la generazione più lunga), invece della distribuzione della popolazione
  (vedi fase 2).

## Fasi

### 1. Porting fedele sul web

- [ ] Copiare lo starter in `Web/`, aggiornare le versioni delle librerie e rinominare (`darwinizator`).
- [ ] Portare il nucleo in TypeScript (`Animal`, `Mass`, `Generator`, `Evolutionator`, `Evaluator`,
  `Simulator`), con la stessa logica e gli stessi valori iniziali, più seme e passo fisso.
- [ ] Rendering Pixi: carnivori in rosso, erbivori in blu (maschi e femmine in due tonalità), vegetali verdi;
  mondo 500×500 come in C#. Gli animali sbiadiscono man mano che perdono energia, i vegetali compaiono in
  dissolvenza nei primi 0,5 di età (`GUI/HexToColorConverter.cs`).
- [ ] Comandi del pannello C#: pausa, modalità debug, rendering spento.
- [ ] Pannello statistiche: i contatori di oggi (nati, vivi, affamati, morti, generazione più lunga) e i
  grafici dei tratti.
- [ ] Runner senza grafica in Node: N corse con semi diversi, e in uscita la distribuzione dei tratti per
  generazione (CSV o JSON). È lo strumento di misura della fase 2.
- [ ] Prova di fedeltà: sugli stessi parametri l'andamento delle popolazioni ha la forma che aveva in C#
  (le due versioni non si possono confrontare passo per passo: casualità e tempo cambiano di proposito).
- [ ] Togliere la parte C# per intero: `Darwinizator/`, `GUI/`, `Darwinizator.sln`,
  `Traits randomization study.xlsx`, il topic `monogame`; README riscritto in italiano, con la GIF
  rifatta dalla versione web.
- [ ] Attivare il code scanning con CodeQL (default setup), quando il C# è uscito e c'è solo TypeScript,
  e controllare che la prima analisi riesca: è già attivo sugli altri repository pubblici.

### 2. Revisione della simulazione

L'analisi dettagliata arriva all'inizio di questa fase. Questi sono i difetti già trovati leggendo il codice
C#; ognuno si corregge con una misura prima e una dopo, prese col runner della fase 1.

**Perché l'esperimento oggi non risponde**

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
- [ ] **I grafici seguono una linea paterna, non la popolazione**: il pannello traccia i tratti dell'animale
  con la generazione più lunga e dei suoi padri, fino a 5 generazioni. Servono media e dispersione della
  popolazione viva, per generazione.

**Comportamento**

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
