# Roadmap – Darwinizator

L'obiettivo è una versione web di Darwinizator, poi una revisione della simulazione, perché oggi non può
rispondere alla domanda per cui esiste: quali tratti vengono selezionati.

Il lavoro procede in due fasi, in quest'ordine:

1. **Versione web**: grafica, comandi e pannello sulla simulazione così com'è, difetti compresi.
2. **Revisione della simulazione**: le correzioni, ciascuna misurata.

Tenerle separate permette di confrontare la seconda con la prima: correggere strada facendo non lascia un
punto di partenza da misurare.

## Decisioni

### Tecnica

| Tema | Decisione | Perché |
| --- | --- | --- |
| Base | PixiJS 8, Vite, TypeScript, Navigo in modalità hash, dallo scheletro comune degli altri giochi. Tolto ciò che una simulazione non usa: audio, punteggi, game over, particelle, telecamera, overlay di orientamento | Il ciclo di vita della pagina era già risolto e provato. |
| Nucleo della simulazione | Puro TypeScript in `Web/src/simulazione/`, senza import da Pixi né dal DOM | Lo stesso codice gira nel browser e in Node, per le simulazioni senza grafica della fase 2. |
| Casualità | Un generatore pseudo-casuale con seme (mulberry32), iniettato nel nucleo in tre flussi derivati dal seme (generatore, evoluzione, valutatore); nessuna chiamata a `Math.random` nella simulazione | Una simulazione interessante si ripete e due varianti si confrontano sullo stesso seme. |
| Tempo | Un passo fisso di simulazione (166 667 tick da 100 ns, cioè 1/60 s) separato dal disegno, contato in tick interi; si accelera facendo più passi per frame (×1, ×4, ×16), mai allungando il passo. I passi di un frame hanno un budget di 10 ms: oltre, il tempo arretrato si scarta e il pannello mostra la velocità effettiva | Il ticker del browser ha un `deltaMS` variabile, mentre età ed energia avanzano di una quantità fissa per passo. Fare più passi lascia identico l'esito a ogni velocità. |
| Grafici e statistiche | Pannello HTML accanto al canvas, grafici con uPlot (vedi Prodotto) | Come per i menu degli altri giochi, testi e grafici costano meno fuori da Pixi. |
| Parametri | Tutti i valori della simulazione in un solo modulo di configurazione (`configurazione.ts`) | Con la fase 2 diventano le manopole dell'esperimento. |
| Aritmetica | I valori della simulazione sono a 32 bit: ogni operazione passa da `Math.fround` | È il comportamento di partenza della fase 2: passare a 64 bit cambia l'esito di ogni seme, ed è un cambio da misurare come gli altri. |
| Tipi nel nucleo | Il nucleo e il runner girano in Node senza build: `tsconfig.simulazione.json` (niente DOM, `erasableSyntaxOnly`, `verbatimModuleSyntax`) | Node toglie i tipi da sé ma non accetta `enum` né import di tipi senza `type`, e `tsc` non lo segnala. |
| Fine della simulazione | Estinzione di entrambe le specie, o più di 5000 animali vivi («esplosione»), controllate dopo ogni passo. Stessa regola nel browser e nel runner (`esito.ts`) | In un'esplosione la popolazione può quasi raddoppiare a ogni passo: senza un tetto la pagina si blocca. |
| Campioni dei grafici | Uno al secondo simulato fino a 1200; poi se ne tiene uno su due e l'intervallo raddoppia | A disegno spento passano centinaia di secondi simulati al secondo: senza un limite memoria e costo dei grafici crescono sempre. |
| Pubblicazione | Come gli altri giochi, sul sito `imaginesoftware.it` tramite `site-craft` | Da decidere ora che la fase 1 è finita. `Web/index.html` ha già canonical, og e JSON-LD verso il sito, come gli altri giochi: se non si pubblica, si tolgono. |

### Prodotto

- **Comandi**: pausa, nomi sugli animali, rendering spento, velocità ×1/×4/×16 (più passi per frame; col
  rendering spento, quanti ne stanno in un budget di tempo per frame, così pausa e comandi continuano a
  rispondere), «Nuova simulazione» con il seme in un campo, e riavvio con i parametri iniziali modificati.
  Il modulo dei parametri lascia fuori le misure del mondo e degli esseri, la durata del passo e i valori interni.
  Una simulazione nuova azzera selezione, grafici e pausa; velocità, nomi e disegno restano.
- **Selezione di un animale**: cliccandolo, una scheda accanto al mondo con nome, dieta, sesso, generazione,
  età, energia, i nove tratti e i genitori, cliccabili se sono vivi.
- **Grafici**: la popolazione nel tempo: vivi per specie al secondo (più radi oltre i 20 minuti simulati) e, per
  ogni tratto, media e banda di ± deviazione standard dei vivi, per specie. Libreria: uPlot (circa 50 kB, fatta
  per serie temporali e con le bande).

## Fasi

### 1. Versione web

- [x] Starter in `Web/`, librerie aggiornate, rinominato (`darwinizator`).
- [x] Nucleo della simulazione in TypeScript, con seme e passo fisso.
- [x] Runner senza grafica in Node (`npm run simulazioni`): N simulazioni con semi diversi, e in uscita la
  distribuzione dei tratti per generazione (JSON). È lo strumento di misura della fase 2.
- [x] Solo TypeScript nel repository.
- [x] Code scanning con CodeQL (default setup): prima analisi riuscita, nessuna segnalazione.
- [x] Rendering Pixi: carnivori in rosso, erbivori in blu (maschi e femmine in due tonalità), vegetali verdi;
  mondo 500×500. Gli animali sbiadiscono man mano che perdono energia (trasparenza proporzionale a energia /
  energia massima, mai sotto 0,1: resterebbero invisibili), i vegetali compaiono in dissolvenza nei primi 0,5
  di età (`etaComparsaVegetale`).
- [x] Comandi: pausa, nomi sugli animali, rendering spento.
- [x] Comandi nuovi: velocità ×1/×4/×16, «Nuova simulazione» col seme, riavvio con i parametri modificati.
- [x] Selezione di un animale: la scheda con stato, tratti e genitori (vedi Prodotto).
- [x] Pannello statistiche: nati, vivi, affamati, morti, generazione più lunga (la massima fra i vivi), e i grafici
  dei tratti.
- [x] GIF del README rifatta dalla versione web.

### 2. Revisione della simulazione

**Criterio**: si modellano le caratteristiche (cosa consuma energia, cosa la dà) nel modo più vicino alla realtà che
resti semplice, e gli effetti devono uscirne da soli. Una regola che impone l'effetto voluto non entra.

Questi sono i difetti trovati; ognuno si corregge con una misura prima e una dopo, prese col runner della fase 1.

**Analisi del 21 dicembre 2026**, su prototipi delle correzioni non ancora nel codice, simulazioni da 10 minuti:

| Variante | Semi | Estinte | Esplose | Fino in fondo | Di cui con entrambe le specie |
| --- | --- | --- | --- | --- | --- |
| Simulazione di oggi | 100 | 59 | 39 | 2 | 0 |
| Solo tratti mai sotto il 10% del valore iniziale | 100 | 60 | 37 | 3 | 0 |
| Solo costi legati ai tratti | 100 | 47 | 50 | 3 | 0 |
| Solo mutazione proporzionale (±10%) | 100 | 33 | 17 | 50 | 0 |
| Solo nascita pagata dai genitori | 100 | 39 | 0 | 61 | 0 |
| Solo il più vicino invece del primo | 100 | 13 | 84 | 3 | 0 |
| Combinazione: nascita pagata, mutazione ±5%, il più vicino, costi, parametri nuovi | 40 | 2 | 0 | 38 | 17 |
| Combinazione senza costi | 40 | 3 | 0 | 37 | 19 |
| Combinazione, ogni tratto da un solo genitore | 40 | 10 | 0 | 30 | 1 |

- **L'esplosione viene dall'energia creata alle nascite**, non dai tratti senza limiti: il figlio nasce con due
  terzi della sua energia massima e i genitori non perdono niente. Un limite ai tratti non la ferma.
- **Le quattro correzioni servono insieme**: togliendo dalla combinazione la nascita pagata, la mutazione
  proporzionale, il più vicino o i parametri nuovi, nessun seme su 12 arriva in fondo con entrambe le specie, contro
  7 su 12. Senza la nascita pagata i semi misurati sono 10: gli altri 2 erano troppo lenti per finire.
- **Con la combinazione la selezione si vede**: negli erbivori l'intervallo di riproduzione scende del 4,6%, l'energia
  massima sale del 6% e la soglia della fame del 4%, tutti oltre sei errori standard fra i semi.
- **I costi non aiutano la convivenza ma frenano la crescita**: la velocità sale del 3,2% invece che del 7,8%.
- Parametri nuovi: 40 fondatori per specie, 450 vegetali, pasto di un carnivoro 47, attacco 6, intervallo di
  riproduzione 3,4, soglia della fame 40. Vengono da una ricerca a caso e sono stati provati su semi mai usati nella
  ricerca; quanto reggano a piccoli spostamenti non è misurato. Costo del movimento provato: quello di oggi per
  0,4 + 0,3·(velocità/100)² + 0,1·(vista/10000) + 0,1·(attacco/5) + 0,1·(difesa/5).

**Passo e corsa, 22 dicembre 2026**, sempre su prototipo: consumo di base più alto con attacco e difesa, corsa solo per
inseguire e fuggire (costo col quadrato della velocità), passo al 40% della velocità per il resto. Stesse regole per
le due specie, nascita pagata, il più vicino, parametri nuovi. Semi 201-240, mai usati prima:

| Variante | Fino in fondo | Di cui con entrambe le specie |
| --- | --- | --- |
| Combinazione del 21 dicembre | 35 su 40 | 14 |
| Passo e corsa, media dei genitori, mutazione ±5% | 22 su 40 | 12 |
| Passo e corsa, tratto da un genitore, mutazione ±2% | 30 su 40 | 14 |
| Come sopra, resa del pasto non ereditaria e riserva di energia che costa | 26 su 40 | 18 |
| Come sopra, e fugge anche l'erbivoro affamato | 38 su 40 | 0 |

- **La convivenza non migliora in modo dimostrabile**: fra 12 e 18 su 40 le differenze stanno quasi tutte nel rumore.
- **Le specie prendono strade diverse**, senza una regola che lo imponga: nella quarta variante gli erbivori diventano
  più veloci (+9%), i carnivori più lenti (−7%), più forti (attacco +8%) e con più riserva (+11%).
- **Il tratto da un genitore vuole una mutazione piccola**: con ±5% le specie convivono in 2 semi su 20, con ±2% in 8.
- **I carnivori vivono di erbivori affamati, che oggi non fuggono**: se fuggono, i carnivori spariscono in circa 110 s.
  Non basta farli partire più veloci (fino a 150) né bloccare la preda durante l'attacco. Nei primi 100 s nascono più
  carnivori (775) di quante prede mangino (333): si riproducono consumando la riserva iniziale, poi muoiono di fame.
- Non misurato: un mondo più grande (700 px), troppo lento per finire tutti i semi.

**Perché l'esperimento oggi non risponde**

- [ ] **Le simulazioni finiscono prima che la selezione possa agire**: su 100 semi da 10 minuti
  (`npm run simulazioni`, semi 1-100) 59 si estinguono (mediana 153 s), 39 esplodono (mediana 322 s) e 2 arrivano
  in fondo. I carnivori sono vivi alla fine solo in 5, tutte esplosioni.
- [ ] **I tratti non hanno limiti**: la mutazione può portare un tratto sotto zero. Nei semi 4 e 7
  l'intervallo di riproduzione degli erbivori scende sotto zero (−0,20 al passo 27 136 nel seme 4), da lì
  una coppia si riproduce a ogni passo e la popolazione esplode (da 302 a 521 426 erbivori in 84 passi,
  1,4 s simulati). Il runner ferma la simulazione oltre un tetto di animali vivi e la segna «esplosione».
- [ ] **La nascita crea energia**: il figlio nasce con due terzi della sua energia massima, i genitori non pagano
  niente (`accoppia` in `valutatore.ts`). È la causa delle esplosioni.
- [ ] **I tratti non hanno costo**: muoversi e attaccare consumano un'energia fissa, indipendente da
  velocità, forza o massa (`pagaMovimento` e `attacca` in `valutatore.ts`). Senza un costo non c'è un
  compromesso da selezionare, e tutti i tratti salgono insieme.
- [ ] **La mutazione è ±1 assoluto** (`muta` in `evoluzione.ts`) su tratti di scala molto diversa: il 20%
  di `attacco` (5), l'1% di `velocita` (100), lo 0,01% di `distanzaVista` (10000). Va resa proporzionale
  al valore del tratto.
- [ ] **Il figlio eredita la media dei genitori**: la media dimezza la varianza a ogni nascita e la
  mutazione di ±1 ne rimette una quantità fissa, quindi la dispersione si stabilizza intorno a 0,8 in unità
  assolute, qualunque sia la scala del tratto: conta su attacco e difesa (5), è nulla su velocità e vista.
  Alternativa da misurare: ogni tratto preso da uno dei due genitori, più la mutazione proporzionale.

**Comportamento**

- [ ] **Ogni animale tiene in memoria padre e madre**: la memoria cresce col totale dei nati, non coi vivi.
  La scheda dell'animale selezionato mostra i genitori, ma bastano i loro nomi più un rimando all'animale
  finché è vivo.
- [ ] **Vede il primo, non il più vicino**: nemico, vegetale e alleato sono il primo della lista entro il
  raggio, quindi la preda fugge da un predatore qualunque.
- [ ] **La vista è un raggio al quadrato**: `distanzaVista = 10000` è un raggio di 100 px, perché si
  confronta con `distanzaAlQuadrato`. Qui si decide l'unità del tratto.
- [ ] **Le collisioni sfuggono**: la griglia ha celle da 1 px e il controllo guarda solo la cella di
  destinazione, mentre gli animali misurano 6×6.
- [ ] **Movimento solo in diagonale**: avvicinarsi, fuggire e il movimento casuale si muovono di ±1 su
  entrambi gli assi.
- [ ] **Unità miste**: età ed energia avanzano di una quantità fissa per passo (`invecchia`,
  `pagaMovimento`), movimento e velocità sono per secondo. Tutto in secondi, così i parametri hanno
  un'unità leggibile (la durata della vita di 30 vale oggi 3000 passi, cioè 50 s).

### 3. Grafica

- [ ] Valutare se sostituire quadrati e puntini colorati con una grafica più leggibile: si deve capire a
  colpo d'occhio chi è carnivoro o erbivoro, maschio o femmina, affamato, e cosa sta facendo.
