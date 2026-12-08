import { wireAudioUnlockOnce } from "./services/AudioUnlocker.ts";
import { initializeRouter } from "./pages/router.ts";

// Niente zoom col pinch in Safari (iOS e trackpad del Mac), che ignora user-scalable=no del viewport: touch-action:
// manipulation, in styles.css, toglie solo il doppio tocco.
for (const evento of ["gesturestart", "gesturechange"]) document.addEventListener(evento, (e) => e.preventDefault());

// Prima lo sblocco audio: il router disegna subito il menu, che prova a far partire la musica.
wireAudioUnlockOnce();
initializeRouter();
