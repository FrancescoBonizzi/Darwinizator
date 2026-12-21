import { defineConfig } from "vite";

export default defineConfig({
  // NOTE: la sottocartella in cui il sito pubblicherebbe la pagina (public/<nome>-play/ di imagine-software).
  // La "/" finale serve: i percorsi a runtime si compongono come `${BASE_URL}assets/...`.
  base: "/darwinizator-play/",
});
