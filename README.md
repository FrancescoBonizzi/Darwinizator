# Darwinizator

![Una simulazione: il mondo a sinistra, popolazione e tratti di un animale a destra](assets/darwinizator.gif)

Darwinizator è un simulatore di selezione naturale: erbivori (blu), carnivori (rossi) e vegetali (verdi) in un mondo
2D. Ogni animale cerca cibo, sta in gruppo con la sua specie, si riproduce quando ha energia da dare al figlio e muore
di fame, di vecchiaia o sbranato; gli erbivori fuggono dai predatori vicini. Vivere, correre e fare figli costa
energia, con le stesse leggi per tutti; giovani, vecchi e denutriti corrono meno. Il figlio eredita ogni tratto
(velocità, vista, attacco, difesa, energia…) da uno dei genitori, con una mutazione. L'obiettivo è vedere quali tratti
si affermano col passare delle generazioni.

Gira nel browser: si sceglie un seme, si accelera fino a ×16 o si spegne il disegno, si clicca un animale per
vederne tratti e genitori, e i grafici mostrano come cambia ogni tratto nel tempo. Lo stesso seme con gli stessi
parametri ripete la stessa simulazione. Cosa è fatto e cosa manca sta in [`ROADMAP.md`](ROADMAP.md).

## Provarlo

Serve Node 26 o successivo.

```sh
cd Web
npm install
npm run dev            # la simulazione nel browser
npm run simulazioni -- --help   # simulazioni senza grafica, con le statistiche dei tratti
```

## Contribuire

Proposte e correzioni con una pull request; le vulnerabilità si segnalano in privato (Security → Report a
vulnerability).
