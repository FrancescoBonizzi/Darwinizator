# Darwinizator

![Una simulazione: il mondo a sinistra, popolazione, tratti di un animale e legenda a destra](assets/darwinizator.gif)

Darwinizator è un simulatore di selezione naturale: erbivori (blu), carnivori (rossi) e vegetali (verdi) in un mondo
2D. Il figlio eredita ogni tratto (velocità, vista, attacco, difesa, energia…) da uno dei genitori, con una mutazione.
L'obiettivo è vedere quali tratti si affermano col passare delle generazioni.

Nel mondo i carnivori sono punte e gli erbivori gocce, girati dove vanno, con le femmine più chiare. Chi ha fame
ingrigisce, chi corre lascia una scia, e un lampo giallo segna le prede mangiate.

## Come funziona

Le regole sono le stesse per tutti e descrivono come funziona un corpo, senza imporre il risultato:

- **Tutto costa energia**: vivere, camminare, correre, lottare e fare figli. Più un corpo è dotato, più consuma.
- **Si corre solo per cacciare e per fuggire**, e giovani, vecchi e denutriti corrono meno.
- **Gli erbivori fuggono** dai predatori vicini, verso dove hanno più spazio.
- **Si sta in gruppo** dietro al più anziano in vista, e ci si riproduce col partner più vicino.
- **Si muore** di fame, di vecchiaia o sbranati.

Le due specie convivono per 30 minuti simulati in 40 simulazioni su 51; entro un'ora una quasi sempre si estingue. Nei
40 gli erbivori arrivano in media a vedere più lontano del 28% e a correre più veloci del 22%.

## Cosa si può fare

- Scegliere un seme: con gli stessi parametri ripete la stessa simulazione.
- Cambiare i parametri iniziali: vegetali, consumi, caccia, mutazione e fondatori.
- Accelerare fino a ×16, o spegnere il disegno per andare ancora più veloci.
- Cliccare un animale per vederne tratti e genitori.
- Seguire nei grafici come cambia ogni tratto.

| I tratti in 30 minuti simulati (seme 504) | I parametri iniziali |
| --- | --- |
| ![Grafici di animali vivi e tratti nel tempo, per carnivori ed erbivori](assets/grafici.png) | ![Modulo con seme, parametri del mondo e fondatori delle due specie](assets/parametri.png) |

## Provarlo

Serve Node 26 o successivo.

```sh
cd Web
npm install
npm run dev            # la simulazione nel browser
npm run simulazioni -- --help   # simulazioni senza grafica, con le statistiche dei tratti
```

## In futuro

Proverò ad aggiungere alla simulazione nuovi tratti ereditari.

## Contribuire

Proposte e correzioni con una pull request; le vulnerabilità si segnalano in privato (Security → Report a
vulnerability).
