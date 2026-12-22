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
| Tempo | Un passo fisso di simulazione (166 667 tick da 100 ns, cioè 1/60 s) separato dal disegno, contato in tick interi; si accelera facendo più passi per frame (×1, ×4, ×16), mai allungando il passo. I passi di un frame hanno un budget di 10 ms: oltre, il tempo arretrato si scarta e il pannello mostra la velocità effettiva | Il ticker del browser ha un `deltaMS` variabile, mentre l'età avanza di una quantità fissa per passo. Fare più passi lascia identico l'esito a ogni velocità. |
| Grafici e statistiche | Pannello HTML accanto al canvas, grafici con uPlot (vedi Prodotto) | Come per i menu degli altri giochi, testi e grafici costano meno fuori da Pixi. |
| Parametri | Tutti i valori della simulazione in un solo modulo di configurazione (`configurazione.ts`) | Sono le manopole dell'esperimento. |
| Aritmetica | I valori della simulazione sono a 32 bit: ogni operazione passa da `Math.fround` | È il comportamento di partenza della fase 2: passare a 64 bit cambia l'esito di ogni seme, ed è un cambio da misurare come gli altri. |
| Tipi nel nucleo | Il nucleo e il runner girano in Node senza build: `tsconfig.simulazione.json` (niente DOM, `erasableSyntaxOnly`, `verbatimModuleSyntax`) | Node toglie i tipi da sé ma non accetta `enum` né import di tipi senza `type`, e `tsc` non lo segnala. |
| Fine della simulazione | Estinzione di entrambe le specie, o più di 5000 animali vivi («esplosione»), controllate dopo ogni passo. Stessa regola nel browser e nel runner (`esito.ts`) | In un'esplosione, ancora possibile con parametri estremi, la popolazione si moltiplica in pochi passi: senza un tetto la pagina si blocca. |
| Campioni dei grafici | Uno al secondo simulato fino a 1200; poi se ne tiene uno su due e l'intervallo raddoppia | A disegno spento passano centinaia di secondi simulati al secondo: senza un limite memoria e costo dei grafici crescono sempre. |
| Pubblicazione | Come gli altri giochi, sul sito `imaginesoftware.it` tramite `site-craft` | Da decidere ora che la fase 1 è finita. `Web/index.html` ha già canonical, og e JSON-LD verso il sito, come gli altri giochi: se non si pubblica, si tolgono. |

### Prodotto

- **Comandi**: pausa, nomi sugli animali, rendering spento, velocità ×1/×4/×16 (più passi per frame; col
  rendering spento, quanti ne stanno in un budget di tempo per frame, così pausa e comandi continuano a
  rispondere), «Nuova simulazione» con il seme in un campo, e riavvio con i parametri iniziali modificati.
  Il modulo dei parametri lascia fuori le misure del mondo e degli esseri, la durata del passo e i valori interni.
  Una simulazione nuova azzera selezione, grafici e pausa; velocità, nomi e disegno restano.
- **Selezione di un animale**: cliccandolo, una scheda accanto al mondo con nome, dieta, sesso, generazione,
  età, energia, gli otto tratti e i genitori, cliccabili se sono vivi.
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

**Il modello di oggi**, uguale per le due specie:

- **Vivere costa**: 1 di energia al secondo per un animale di riferimento, per il 40% fisso e per il resto in proporzione
  a riserva (energia massima), attacco e difesa.
- **Due andature**: di corsa per inseguire la preda e per fuggire, al 40% della velocità per tutto il resto. Chi ha la
  via di fuga occupata resta di corsa anche se va verso il partner o il gruppo. Camminare costa 1 al secondo in
  proporzione alla velocità, correre 8 col quadrato della velocità.
- **La nascita la pagano i genitori**, metà ciascuno. L'intervallo di riproduzione riparte dall'età a cui è nato il
  figlio: chi resta a lungo senza partner non recupera le nascite perse.
- **Ogni tratto viene da uno dei due genitori**, a caso, con una mutazione di ±2% del suo valore.
- **La resa di un pasto è del cibo**, non un tratto. Ogni preda si mangia una volta sola: prima la mangiava di nuovo ogni
  carnivoro a contatto nello stesso passo, ed era il 40% dei pasti.
- Nemico e vegetale scelti sono i più vicini. Un morto non si insegue, non si mangia e non fa da partner.

Misura su 100 semi da 10 minuti (`npm run simulazioni`, semi 1-100), prima (`a8bf9e4`) e dopo:

| | Estinte | Esplose | Fino in fondo | Di cui con entrambe le specie |
| --- | --- | --- | --- | --- |
| Prima | 59 (mediana 153 s) | 39 (mediana 322 s) | 2 | 0 |
| Dopo | 0 | 0 | 100 | 39 |

Nelle altre 61 restano solo gli erbivori: quando una specie sparisce, sono i carnivori.

Ai valori iniziali le specie prendono strade diverse senza una regola che lo imponga (semi 201-280): gli erbivori
diventano più veloci (+9%), i carnivori un po' più lenti (−4%), più forti (attacco +9%) e con più riserva (+7%).

**Cosa hanno detto le prove** (22 dicembre 2026). Vengono dal prototipo, prima di togliere pasti ripetuti e nascite
arretrate: valgono come direzione, i numeri del modello di oggi sono quelli della tabella.

- L'esplosione veniva dall'energia creata alle nascite: facendola pagare spariva da sola, un limite ai tratti non bastava.
- Passo e corsa danno la specializzazione, non più convivenza: rispetto agli stessi parametri senza andature la
  differenza sta nel rumore.
- Il tratto da un genitore vuole una mutazione piccola: con ±5% le specie convivevano in 2 semi su 20, con ±2% in 8.
- I parametri di partenza (40 fondatori per specie, 450 vegetali, pasto di un carnivoro 47, attacco 6, intervallo di
  riproduzione 3,4, soglia della fame 40) vengono da una ricerca a caso: quanto reggano a piccoli spostamenti non è
  misurato.
- Un pasto di un carnivoro da 70 invece di 47, misurato sul modello di oggi, non aiuta la convivenza (39 semi su 100 in
  entrambi i casi) e porta le estinzioni di tutti da 0 a 27.
- Non misurato: un mondo più grande.

**Caccia e riproduzione**, da fare insieme:

- [ ] **L'erbivoro affamato non fugge** e i carnivori vivono di quello, perciò a loro correre serve a poco. Se fugge
  anche lui, i carnivori spariscono in circa 105 s (mediana, semi 201-240); nel prototipo non bastava farli partire più
  veloci (fino a 150) né bloccare la preda durante l'attacco. Lì nei primi 100 s nascevano più carnivori (775) dei pasti
  che facevano (333, ripetuti compresi): si riproducono consumando la riserva iniziale, poi muoiono di fame.
- [ ] **Un genitore che non può pagare la nascita muore**, e ciò che manca nasce dal nulla: succede nel 32% delle nascite
  e vale il 9% dell'energia dei nati (semi 201-240). Con parametri estremi (mutazione al 50%) la popolazione esplode
  ancora. Far riprodurre solo chi può pagare, senza ritarare il resto, porta le simulazioni con entrambe
  le specie da 23 a 4 su 40.
- [ ] **Vista, durata della vita, intervallo di riproduzione e soglia della fame non costano**, e il costo di un attacco
  non dipende dalla forza.
- [ ] **Chi muore attaccando ma uccide la preda la mangia e sopravvive** (25 volte su 233 764 attacchi).

**Corretti**

- [x] Le simulazioni finivano prima che la selezione potesse agire.
- [x] I tratti potevano scendere sotto zero.
- [x] Attacco, difesa, riserva e velocità non costavano.
- [x] La mutazione era ±1 su tratti di scala molto diversa.
- [x] Le nascite arretrate si facevano una dopo l'altra, e pagandole i genitori morivano.
- [x] Il figlio ereditava la media dei genitori, che dimezza la varianza a ogni nascita.

**Comportamento**

- [ ] **Ogni animale tiene in memoria padre e madre**: la memoria cresce col totale dei nati, non coi vivi.
  La scheda dell'animale selezionato mostra i genitori, ma bastano i loro nomi più un rimando all'animale
  finché è vivo.
- [ ] **Fra gli alleati vede il primo, non il più vicino**: partner e compagno di gruppo sono il primo della lista
  entro il raggio.
- [ ] **La vista è un raggio al quadrato**: `distanzaVista = 10000` è un raggio di 100 px, perché si
  confronta con `distanzaAlQuadrato`. Qui si decide l'unità del tratto.
- [ ] **Le collisioni sfuggono**: la griglia ha celle da 1 px e il controllo guarda solo la cella di
  destinazione, mentre gli animali misurano 6×6.
- [ ] **Movimento solo in diagonale**: avvicinarsi, fuggire e il movimento casuale si muovono di ±1 su
  entrambi gli assi.
- [ ] **Unità miste**: l'età avanza di una quantità fissa per passo (`invecchia`) e il costo dell'attacco si paga a ogni
  passo a contatto, mentre consumi e velocità sono per secondo. Tutto in secondi, così i parametri hanno
  un'unità leggibile (la durata della vita di 30 vale oggi 3000 passi, cioè 50 s).

### 3. Grafica

- [ ] Valutare se sostituire quadrati e puntini colorati con una grafica più leggibile: si deve capire a
  colpo d'occhio chi è carnivoro o erbivoro, maschio o femmina, affamato, e cosa sta facendo.
