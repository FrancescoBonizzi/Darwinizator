// "Un tasto o un tocco qualsiasi": basta per i giochi a un comando. Con più azioni, una mappa
// event.code → azione che tiene lo stesso modello premuto / appena premuto per ciascuna.
class Controller {
  private _pressed = false;
  private _justPressed = false;

  constructor(private readonly _target: EventTarget = window) {
    _target.addEventListener("keydown", this.downHandler);
    _target.addEventListener("keyup", this.upHandler);
    _target.addEventListener("pointerdown", this.downHandler);
    _target.addEventListener("pointerup", this.upHandler);
    // Un tocco annullato dal sistema (gesto di navigazione, notifica) non manda pointerup.
    _target.addEventListener("pointercancel", this.upHandler);

    // Senza reset, un tasto rilasciato mentre la finestra non ha il fuoco resta "premuto" per sempre.
    window.addEventListener("blur", this.reset);
    document.addEventListener("visibilitychange", this.reset);
  }

  private downHandler = (e: Event) => {
    // L'autorepeat della tastiera non è una nuova pressione.
    if (e instanceof KeyboardEvent && e.repeat) return;
    if (!this._pressed) {
      this._pressed = true;
      this._justPressed = true;
    }
  };

  private upHandler = () => {
    this._pressed = false;
    this._justPressed = false;
  };

  private reset = () => {
    this._pressed = false;
    this._justPressed = false;
  };

  /** true una volta sola per pressione: per salti, spari, conferme. */
  consumePress(): boolean {
    if (this._justPressed) {
      this._justPressed = false;
      return true;
    }
    return false;
  }

  /** true finché il tasto resta giù: per volo, carica, movimento continuo. */
  get isPressed(): boolean {
    return this._pressed;
  }

  // WARNING: senza dispose ogni partita lascia i suoi listener sulla finestra, e restano vivi per sempre.
  dispose(): void {
    this._target.removeEventListener("keydown", this.downHandler);
    this._target.removeEventListener("keyup", this.upHandler);
    this._target.removeEventListener("pointerdown", this.downHandler);
    this._target.removeEventListener("pointerup", this.upHandler);
    this._target.removeEventListener("pointercancel", this.upHandler);
    window.removeEventListener("blur", this.reset);
    document.removeEventListener("visibilitychange", this.reset);
  }
}

export default Controller;
