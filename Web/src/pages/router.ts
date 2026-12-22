import Navigo from "navigo";
import { mostraMenu } from "./menu.ts";
import { apriSimulazione, chiudiSimulazione } from "./simulazione.ts";

// NOTE: modalità hash (#/simulazione). È un sito statico in una sottocartella del sito che lo ospita: con l'hash
// nessuna rotta arriva al server, quindi non servono regole di rewrite.
const router = new Navigo("/", { hash: true });

export function avviaRouter(): void {
  const contenitore = document.getElementById("app");
  if (contenitore === null) throw new Error("Elemento #app non trovato");

  router
    .on("/", () => mostraMenu(contenitore))
    .on("/simulazione", () => void apriSimulazione(contenitore), {
      // Unico punto di uscita dalla simulazione, qualunque sia la strada: tasto indietro, link, indirizzo.
      leave: (fatto) => {
        chiudiSimulazione();
        fatto();
      },
    })
    .notFound(() => mostraMenu(contenitore))
    .resolve();
}
