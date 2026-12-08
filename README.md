# Darwinizator

![Darwinizator](assets/giphy.gif)

Darwinizator è un simulatore di selezione naturale: erbivori (blu), carnivori (rossi) e vegetali (verdi) in un
mondo 2D. Ogni animale cerca cibo quando ha fame, fugge dai predatori, sta in gruppo con la sua specie, si
riproduce e muore di vecchiaia; il figlio eredita i tratti dei genitori (velocità, vista, attacco, difesa,
energia…) con una mutazione. L'obiettivo è vedere quali tratti si affermano col passare delle generazioni.

Nato nel 2019 in C# con MonoGame (l'animazione qui sopra viene da quella versione), è in corso di porting sul
web: cosa è fatto e cosa manca sta in [`ROADMAP.md`](ROADMAP.md).

## Provarlo

Serve Node 26 o successivo.

```sh
cd Web
npm install
npm run dev            # lo scheletro del gioco: la simulazione nel browser arriva con la UI
npm test               # test della simulazione
npm run simulazioni -- --help   # simulazioni senza grafica, con le statistiche dei tratti
```

## Contribuire

Proposte e correzioni con una pull request; le vulnerabilità si segnalano in privato (Security → Report a
vulnerability).
