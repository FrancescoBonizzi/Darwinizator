import { isAudioUnlocked, unlockHowler } from "../services/AudioUnlocker.ts";
import { SoundManagerInstance } from "../services/SoundInstance.ts";
import router from "./router.ts";

// Menu e pagine di contorno sono HTML: testo, bottoni e layout costano meno in CSS che in Pixi,
// e il canvas esiste solo durante la partita.
export function renderMenuPage(container: HTMLElement): void {
  container.innerHTML = `
    <main class="page">
      <h1 class="title">DARWINIZATOR</h1>
      <p class="subtitle">Erbivori, carnivori e vegetali: quali tratti sopravvivono?</p>
      <nav class="actions">
        <button id="btn-play" class="button">GIOCA</button>
        <button id="btn-audio" class="button button--secondary">ATTIVA AUDIO</button>
      </nav>
    </main>
  `;

  container.querySelector("#btn-play")?.addEventListener("click", () => router.navigate("/game"));

  // Il bottone esplicito serve a chi arriva sul menu e non ha ancora toccato niente: senza gesto
  // la musica non può partire, e senza bottone non saprebbe che c'è.
  const audioButton = container.querySelector<HTMLButtonElement>("#btn-audio");
  const showAudioOn = () => {
    if (!audioButton) return;
    audioButton.textContent = "AUDIO ATTIVO ✓";
    audioButton.classList.add("disabled");
  };

  if (isAudioUnlocked()) {
    showAudioOn();
    SoundManagerInstance.playMusic("menuMusic");
  } else {
    audioButton?.addEventListener("click", async () => {
      await unlockHowler();
      showAudioOn();
      SoundManagerInstance.playMusic("menuMusic");
    });
  }
}
