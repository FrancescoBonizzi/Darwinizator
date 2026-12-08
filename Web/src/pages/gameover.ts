import { isAudioUnlocked } from "../services/AudioUnlocker.ts";
import ScoreRepository from "../services/ScoreRepository.ts";
import { SoundManagerInstance } from "../services/SoundInstance.ts";
import router from "./router.ts";

export function renderGameOverPage(container: HTMLElement): void {
  const score = ScoreRepository.getLast();
  const record = ScoreRepository.getRecord();
  const isNewRecord = ScoreRepository.lastIsRecord();

  container.innerHTML = `
    <main class="page">
      <h1 class="title">GAME OVER</h1>
      ${isNewRecord ? `<p class="badge">&#9733; NUOVO RECORD &#9733;</p>` : ""}
      <dl class="scores">
        <div><dt>PUNTEGGIO</dt><dd>${score}</dd></div>
        <div><dt>RECORD</dt><dd>${record}</dd></div>
      </dl>
      <nav class="actions">
        <button id="btn-play-again" class="button">GIOCA ANCORA</button>
        <button id="btn-menu" class="button button--secondary">MENU</button>
      </nav>
    </main>
  `;

  container.querySelector("#btn-play-again")?.addEventListener("click", () => router.navigate("/game"));
  container.querySelector("#btn-menu")?.addEventListener("click", () => router.navigate("/"));

  if (isAudioUnlocked()) SoundManagerInstance.playMusic("menuMusic");
}
