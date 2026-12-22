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
| Fine della simulazione | Estinzione di entrambe le specie, o più di 5000 animali vivi («esplosione»), controllate dopo ogni passo. Stessa regola nel browser e nel runner (`esito.ts`) | In un'esplosione, ancora possibile con parametri estremi (consumi a zero e vegetali al massimo), la popolazione si moltiplica in pochi passi: senza un tetto la pagina si blocca. |
| Campioni dei grafici | Uno al secondo simulato fino a 1200; poi se ne tiene uno su due e l'intervallo raddoppia | A disegno spento passano centinaia di secondi simulati al secondo: senza un limite memoria e costo dei grafici crescono sempre. |
| Pubblicazione | Come gli altri giochi, sul sito `imaginesoftware.it` tramite `site-craft` | Da decidere. La pagina ora si spiega da sola (legenda e «Cosa guardare»); resta da provarla su un telefono vero. Va presentata fra i progetti e non come un gioco: non si gioca, si guarda; i metadati la dichiarano ancora `VideoGame`. `Web/index.html` ha già canonical, og e JSON-LD verso il sito, come gli altri giochi: se non si pubblica, si tolgono. |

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
  mondo 500×500. I vegetali compaiono in dissolvenza nei primi 0,8 s di età (`etaComparsaVegetale`). Forme, fame e
  scie sono della fase 3.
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

**Il modello di oggi**, con le stesse leggi per le due specie:

- **Vivere costa** 0,9 di energia al secondo a un animale di riferimento: per il 10% fisso, il resto in proporzione a
  riserva (energia massima), attacco, difesa, raggio della vista e durata della vita, e al contrario dell'intervallo di
  riproduzione: tenersi pronti a un figlio più spesso costa di più.
- **Tre andature**: di corsa per inseguire e per fuggire, al passo per tutto il resto, fermo chi riposa. Il passo è
  uguale per tutti, 50 px/s, e costa 1 al secondo; correre costa 3,2 col quadrato della velocità, stare fermi niente.
- **Non si corre sempre uguale**: giovani e vecchi perdono fino al 30% della velocità di corsa, e chi ha poca energia
  fino a un altro 30%. Lo sforzo pagato resta quello della velocità piena.
- **La preda fugge quando il predatore è vicino**, entro il 30% della sua vista, anche se ha fame. Più lontano lo ignora.
  Sceglie la via che fra un secondo la porta più lontano, contando il bordo del mondo; se è chiusa nel gruppo aspetta.
- **Mangia chi ha fame, e anche chi non ne ha** se un pasto intero non va sprecato. Ai valori iniziali vale solo per gli
  erbivori: un pasto di carne non ci sta finché il carnivoro non è affamato. Una preda rende in proporzione alla
  sua energia massima, non a quella che le resta: il corpo vale più della riserva. Chi muore attaccando non mangia.
- **La nascita la pagano i genitori**, ciascuno metà del 45% della propria energia massima, e si riproduce solo chi dopo
  non avrebbe fame. L'intervallo di riproduzione riparte dall'età a cui è nato il figlio.
- **Lottare costa** 4,8 al secondo in proporzione ad attacco e difesa, e chi ha la peggio perde 60 al secondo per ogni
  punto di differenza.
- **Ci si muove in ogni direzione.** Chi trova la strada occupata gira intorno. Chi non ha altro da fare, o ha
  fame e non vede cibo, segue il compagno più anziano in vista e si riposa se gli altri gli chiudono la strada; se è già a
  contatto o non vede nessuno, vaga: dritto, con una direzione nuova ogni tanto.
- **Ogni tratto viene da uno dei due genitori**, a caso, con una mutazione di ±2% del suo valore.
- **I vegetali ricrescono di continuo**, 42 al secondo fino a 650.
- **I fondatori hanno corpi diversi**: 25 carnivori più veloci (175 contro 100) e più forti (attacco 7 contro 5), che
  vedono più lontano (120 px contro 100) e si riproducono meno spesso (ogni 12 s contro 5,3); 65 erbivori.
- Nemico, vegetale e partner scelti sono i più vicini. Un morto non si insegue, non si mangia e non fa da partner.

Misura su 100 semi da 10 minuti (`npm run simulazioni`, semi 1-100):

| | Estinte | Esplose | Fino in fondo | Di cui con entrambe le specie |
| --- | --- | --- | --- | --- |
| Prima della fase 2 (`a8bf9e4`) | 59 | 39 | 2 | 0 |
| Energia, passo e corsa (`0c2212b`) | 0 | 0 | 100 | 39 |
| Caccia e riproduzione (`f9aea86`) | 0 | 0 | 100 | 91 |
| Passo separato dallo scatto, fuga e collisioni | 0 | 0 | 100 | 97 |

Nelle altre 3 spariscono i carnivori. Nei 97 semi vivono in media 40 carnivori e 241 erbivori. Il 49% delle prede uccise
è nel primo terzo di vita, il 23% nel secondo e il 29% nell'ultimo. In 447 mila nascite nessun genitore è rimasto con la
fame e nessuna energia è nata dal nulla.

**Più a lungo** (con entrambe le specie fino in fondo): 40 semi su 51 a 30 minuti, 1 su 9 a un'ora. I 51 semi sono due
gruppi molto diversi, 25 su 27 (501-527) e 15 su 24 (700-723): con una trentina di semi il caso pesa ancora molto.

**Cosa viene selezionato**: a 10 minuti (medie dei 97 semi) gli erbivori vedono più lontano del 5% e il resto si sposta al
massimo del 3%. A 30 minuti (25 semi, 501-527) gli erbivori vedono più lontano del 29%, corrono più veloci del 19% e vivono
più a lungo del 12%; i carnivori vivono più a lungo del 13%, attaccano il 9% più forte e si riproducono più spesso: il loro
intervallo scende del 9%.

**Quanto è solido** (22 dicembre 2026, 10 minuti, semi mai usati per cercare i parametri):

- Con tutti i parametri spostati a caso fino al 10% le specie convivono in 30 semi su 40 (prima 23): i valori iniziali
  vengono da una ricerca, e il modello ne dipende.
- Cambiando un pezzo alla volta (12 semi ciascuno), la convivenza sparisce se si fugge appena si vede il predatore (0) e
  con lo stesso corpo per le due specie (0), e cala col pasto di carne a 47 invece di 62 (4). Regge senza il calo della
  corsa per età (11) e senza quello a digiuno (11).

**Provato e scartato**: il riparo dell'erba, la crescita dei giovani, i costi quadratici del corpo, la preda bloccata
durante l'attacco (18 semi su 20 senza, 19 con), più erba (850 vegetali e 55 al secondo: 96 semi su 100 a 10 minuti, 22
su 27 a 30, 4 su 9 a un'ora). Un prototipo precedente arrivava a 68 semi su 100, ma solo perché i
carnivori restavano incastrati fra loro: liberandoli cadeva da 25 a 11 semi su 31.

**Caccia e riproduzione**

- [x] L'erbivoro affamato non fuggiva.
- [x] Un genitore che non poteva pagare la nascita moriva, e ciò che mancava nasceva dal nulla.
- [x] Vista e durata della vita non costavano, e il costo di un attacco non dipendeva dalla forza.
- [x] Chi moriva attaccando ma uccideva la preda la mangiava e sopravviveva.
- [x] **Oltre i 10 minuti i carnivori sparivano**, in 16 semi su 16 entro 25 minuti: le prede diventavano sempre più
  veloci (+51%). Non era una rincorsa coi predatori: senza carnivori acceleravano altrettanto (151-176 px/s in 10 minuti
  con la mutazione al 4%, contro 160-166 con loro, 4 semi). Si camminava a metà della velocità di corsa, quindi chi aveva
  più scatto arrivava prima all'erba. Col passo uguale per tutti, senza carnivori la velocità resta ferma.
- [ ] **Entro un'ora una specie quasi sempre si estingue**: in 8 semi su 9, 7 volte i carnivori. A 30 minuti succede in 11
  semi su 51. La causa non è ancora misurata.
- [x] L'intervallo di riproduzione non costava. Partendo da 0,3, con la mutazione al 4%, ora in 10 minuti risale del 6%
  (12 semi); senza il costo restava lì. Dai valori iniziali scende ancora di poco: l'1-2% in 10 minuti, il 6-9% in 30.
- [x] **La soglia della fame resta senza un costo suo**, per scelta: è un comportamento, non una parte del corpo da
  mantenere. Partendo da 50 scende del 2% in 10 minuti; partendo da 15 o da 5, con la mutazione al 4%, resta ferma.
  Provati e scartati: figli più deboli da genitori magri (nessun effetto), combattimento più debole a digiuno (carnivori
  estinti in 18 semi su 18) e corsa più penalizzata a digiuno (in 16 su 18).

**Corretti**

- [x] Le simulazioni finivano prima che la selezione potesse agire.
- [x] I tratti potevano scendere sotto zero.
- [x] Attacco, difesa, riserva e velocità non costavano.
- [x] La mutazione era ±1 su tratti di scala molto diversa.
- [x] Le nascite arretrate si facevano una dopo l'altra, e pagandole i genitori morivano.
- [x] Il figlio ereditava la media dei genitori, che dimezza la varianza a ogni nascita.

**Comportamento**

- [x] Ogni animale teneva in memoria padre e madre, quindi tutti gli antenati: ora solo i loro nomi.
- [x] Il partner era il primo della lista: ora è il più vicino. **Il gruppo segue ancora il più anziano in vista**, per
  scelta: fra gli animali è comune che guidi un anziano, e seguendo il più vicino le specie convivono in 4 semi su 12.
- [x] La vista era un raggio al quadrato: ora è in px.
- [x] Le collisioni sfuggivano, perché si guardava solo la cella di destinazione; due animali quasi sovrapposti si
  bloccavano a vicenda, e un carnivoro molto veloce si fermava accanto alla preda. Restano fermi solo gli animali chiusi
  dal gruppo da ogni lato, circa il 2% dei passi verso cibo e partner (semi 201-203).
- [x] Chi fuggiva non vedeva il bordo del mondo: le uccisioni contro il muro scendono dal 16-22% allo 0,1-0,5% (semi
  201-203).
- [x] Chi fuggiva con la via occupata pagava la corsa camminando, o andava per cibo verso il predatore.
- [x] Ci si muoveva solo in diagonale.
- [x] Età, intervalli e lotta non erano in secondi.

### 3. Grafica

- [x] Forme al posto dei quadrati, per capire a colpo d'occhio chi è un animale e cosa sta facendo: i carnivori sono punte
  e gli erbivori gocce, girati dove vanno; le femmine hanno la tinta chiara della specie; chi ha fame ingrigisce, e non
  diventa più trasparente; chi corre lascia una scia; un lampo segna le prede mangiate. Le nascite non hanno un segno: sono
  sette od otto al secondo. Provati e scartati: cerchi col muso, solo contorno per chi ha fame.
- [x] Riquadro «Cosa guardare» accanto al mondo: cosa succede ai tratti, e la legenda. A 20 minuti gli erbivori
  vedono più lontano in 51 semi su 51 (501-527 e 700-723), di almeno il 4,9%.
