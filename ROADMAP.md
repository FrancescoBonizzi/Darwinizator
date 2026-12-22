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

**Il modello di oggi**, con le stesse leggi per le due specie:

- **Vivere costa** 0,9 di energia al secondo a un animale di riferimento: per il 10% fisso, il resto in proporzione a
  riserva (energia massima), attacco, difesa, raggio della vista e durata della vita, e al contrario dell'intervallo di
  riproduzione: tenersi pronti a un figlio più spesso costa di più.
- **Tre andature**: di corsa per inseguire e per fuggire, a metà velocità per tutto il resto, fermo chi riposa. Camminare
  costa 1 al secondo in proporzione alla velocità, correre 3,2 col suo quadrato, stare fermi niente.
- **Non si corre sempre uguale**: giovani e vecchi perdono fino al 30% della velocità di corsa, e chi ha poca energia
  fino a un altro 30%. Lo sforzo pagato resta quello della velocità piena.
- **La preda fugge quando il predatore è vicino**, entro il 30% della sua vista, anche se ha fame. Più lontano lo ignora.
- **Mangia chi ha fame, e anche chi non ne ha** se un pasto intero non va sprecato. Ai valori iniziali vale solo per gli
  erbivori: un pasto di carne non ci sta finché il carnivoro non è affamato. Una preda rende in proporzione alla
  sua energia massima, non a quella che le resta: il corpo vale più della riserva. Chi muore attaccando non mangia.
- **La nascita la pagano i genitori**, ciascuno metà del 45% della propria energia massima, e si riproduce solo chi dopo
  non avrebbe fame. L'intervallo di riproduzione riparte dall'età a cui è nato il figlio.
- **Attaccare e difendersi costano** in proporzione al tratto.
- **Ci si muove in ogni direzione.** Chi non ha altro da fare, o ha fame e non vede cibo, va verso il gruppo
  e si riposa se i compagni gli chiudono la strada; se è già a contatto o non vede nessuno, vaga: dritto, con una
  direzione nuova ogni tanto.
- **Ogni tratto viene da uno dei due genitori**, a caso, con una mutazione di ±2% del suo valore.
- **I vegetali ricrescono di continuo**, 42 al secondo fino a 650.
- **I fondatori hanno corpi diversi**: 25 carnivori più veloci (175 contro 100) e più forti (attacco 7 contro 5), che
  vedono più lontano (120 px contro 100) e si riproducono meno spesso (7,2 contro 3,2); 65 erbivori.
- Nemico e vegetale scelti sono i più vicini. Un morto non si insegue, non si mangia e non fa da partner.

Misura su 100 semi da 10 minuti (`npm run simulazioni`, semi 1-100):

| | Estinte | Esplose | Fino in fondo | Di cui con entrambe le specie |
| --- | --- | --- | --- | --- |
| Prima della fase 2 (`a8bf9e4`) | 59 | 39 | 2 | 0 |
| Energia, passo e corsa (`0c2212b`) | 0 | 0 | 100 | 39 |
| Caccia e riproduzione | 0 | 0 | 100 | 91 |

Nelle altre 9 spariscono i carnivori. Nei 91 semi vivono in media 39 carnivori e 224 erbivori. Metà delle prede uccise
è nel primo terzo di vita, il 23% nel secondo e il 26% nell'ultimo. In oltre 430 mila nascite nessun genitore è
rimasto con la fame e nessuna energia è nata dal nulla.

**Cosa viene selezionato** (medie dei 91 semi a 10 minuti): gli erbivori diventano più veloci del 19% in 54 generazioni;
nei carnivori, in 29 generazioni, nessun tratto si sposta più del 3%.

**Quanto è solido** (22 dicembre 2026, semi mai usati per cercare i parametri):

- Con tutti i parametri spostati a caso fino al 10% le specie convivono in 23 semi su 40: i valori iniziali vengono da una
  ricerca, e il modello ne dipende.
- Il pasto di un carnivoro è passato da 47 a 62: ora le prede fuggono anche affamate e cacciare rende meno. Con
  47, a parità del resto, le specie convivono in 10 semi su 20 invece che in 19 (semi 1-20).
- Togliendo un pezzo alla volta (12 semi ciascuno), la convivenza crolla senza il gruppo (2), se si fugge appena si vede
  il predatore (0), con lo stesso corpo per le due specie (0) e se si mangia solo per fame (0). Regge senza il calo della
  corsa per età (10), senza quello a digiuno (8) e senza il controllo dell'energia prima della nascita (12).
- Il calo per età si vede in chi viene ucciso: senza, le prede nel secondo terzo di vita sono il 31% e le vecchie il 21%.

**Provato e scartato**: il riparo dell'erba, la crescita dei giovani, i costi quadratici del corpo, la preda bloccata
durante l'attacco (18 semi su 20 senza, 19 con). Un prototipo precedente arrivava a 68 semi su 100, ma solo perché i
carnivori restavano incastrati fra loro: liberandoli cadeva da 25 a 11 semi su 31.

**Caccia e riproduzione**

- [x] L'erbivoro affamato non fuggiva.
- [x] Un genitore che non poteva pagare la nascita moriva, e ciò che mancava nasceva dal nulla.
- [x] Vista e durata della vita non costavano, e il costo di un attacco non dipendeva dalla forza.
- [x] Chi moriva attaccando ma uccideva la preda la mangiava e sopravviveva.
- [ ] **Oltre i 10 minuti i carnivori spariscono**: in 16 semi su 16 entro 25 minuti (mediana 19,5). Le prede diventano
  sempre più veloci (+51%) e i carnivori non tengono il passo. Conta soprattutto l'evoluzione: con la mutazione a zero,
  sugli stessi semi, le specie convivono per 30 minuti in 11 su 16. Far costare a riposo un corpo veloce (tre pesi
  diversi, 9 semi ciascuno, prima del costo dell'intervallo) non cambiava niente. Ipotesi non provata: gli erbivori
  hanno quasi il doppio delle generazioni nello stesso tempo e molti più individui.
- [x] L'intervallo di riproduzione non costava. Partendo da 0,3, con la mutazione al 4%, ora in 10 minuti risale del 6%
  (12 semi); senza il costo restava lì. Dai valori iniziali scende ancora di poco: l'1-2% in 10 minuti, il 3% in 30.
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

- [ ] **Ogni animale tiene in memoria padre e madre**: la memoria cresce col totale dei nati, non coi vivi.
  La scheda dell'animale selezionato mostra i genitori, ma bastano i loro nomi più un rimando all'animale
  finché è vivo.
- [ ] **Fra gli alleati vede il primo, non il più vicino**: partner e compagno di gruppo sono il primo della lista
  entro il raggio, cioè il più anziano. Il modello ci conta: in un prototipo precedente col compagno più vicino la
  convivenza era 0 semi su 20.
- [ ] **La vista è un raggio al quadrato**: `distanzaVista = 10000` è un raggio di 100 px, perché si
  confronta con `distanzaAlQuadrato`. Qui si decide l'unità del tratto.
- [ ] **Le collisioni sfuggono**: la griglia ha celle da 1 px e il controllo guarda solo la cella di
  destinazione, mentre gli animali misurano 6×6. Due animali quasi sovrapposti possono anche bloccarsi a vicenda
  andando verso lo stesso cibo: circa il 5% dei passi verso un vegetale, al massimo per 5,3 s (semi 1-6). E un
  carnivoro oltre i 360 px/s, il doppio di oggi, può fermarsi accanto alla preda senza toccarla.
- [ ] **Chi fugge non vede il bordo del mondo**: va dritto anche contro il muro, e dal 16 al 22% delle uccisioni avviene
  lì (semi 201-212). Far scivolare la preda lungo il muro non basta (14-19%, stessa convivenza): serve che scelga la
  direzione di fuga guardando lo spazio che ha.
- [ ] **Chi fugge con la via occupata può pagare la corsa camminando**: se non ha altro da fare vaga a metà velocità, ma
  il consumo resta quello della corsa. Riguarda circa lo 0,2% dei passi di corsa degli erbivori (semi 1-3).
- [x] Ci si muoveva solo in diagonale.
- [ ] **Unità miste**: l'età avanza di una quantità fissa per passo (`invecchia`) e il costo dell'attacco si paga a ogni
  passo a contatto, mentre consumi e velocità sono per secondo. Tutto in secondi, così i parametri hanno
  un'unità leggibile (la durata della vita di 30 vale oggi 3000 passi, cioè 50 s).

### 3. Grafica

- [ ] Valutare se sostituire quadrati e puntini colorati con una grafica più leggibile: si deve capire a
  colpo d'occhio chi è carnivoro o erbivoro, maschio o femmina, affamato, e cosa sta facendo.
