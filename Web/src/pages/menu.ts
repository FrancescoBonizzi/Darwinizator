export function mostraMenu(contenitore: HTMLElement): void {
  contenitore.innerHTML = `
    <main class="page">
      <h1 class="title">Darwinizator</h1>
      <p class="subtitle">Erbivori, carnivori e vegetali: quali tratti sopravvivono?</p>
      <nav class="actions"><a class="button" href="#/simulazione">Apri la simulazione</a></nav>
    </main>
  `;
}
