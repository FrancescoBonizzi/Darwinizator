import { Application, Container, Graphics, Rectangle, Text, Texture, Ticker } from "pixi.js";
import type GameAssets from "./assets/GameAssets.ts";
import { GAME } from "./config.ts";
import Controller from "./interaction/Controller.ts";
import ParticleSystem from "./particles/ParticleSystem.ts";
import CollisionSolver from "./services/CollisionSolver.ts";
import Numbers from "./services/Numbers.ts";
import SoundManager from "./services/SoundManager.ts";
import Camera from "./world/Camera.ts";

// Partita dimostrativa: esercita ciclo di vita, input, audio, telecamera, particelle, riciclo degli
// oggetti e punteggio. In un gioco vero si svuota e si tiene la forma: costruttore, update, destroy.

type GameState = "playing" | "dying" | "over";

const GRAVITY = 2200; // px/s², positiva: tira verso il terreno (y = 0)
const JUMP_IMPULSE = -820; // px/s, negativa: verso l'alto
const PLAYER_SIZE = 40;
const OBSTACLE_COUNT = 3;
const DYING_SECONDS = 1;

class Game {
  private readonly _camera: Camera;
  private readonly _controller = new Controller();
  private readonly _player = new Graphics().rect(0, 0, PLAYER_SIZE, PLAYER_SIZE).fill(0x22d3ee);
  private readonly _obstacles: Graphics[] = [];
  private readonly _jumpParticles: ParticleSystem;
  private readonly _scoreText: Text;
  // Riquadri di collisione creati una volta e aggiornati a ogni frame.
  private readonly _playerBox = new Rectangle(0, 0, PLAYER_SIZE, PLAYER_SIZE);
  private readonly _obstacleBoxes = Array.from({ length: OBSTACLE_COUNT }, () => new Rectangle(0, 0, 22, 56));

  private _state: GameState = "playing";
  private _velocityY = 0;
  private _speed = 300; // px/s
  private _aliveSeconds = 0;
  private _dyingSeconds = 0;

  constructor(
    app: Application,
    _assets: GameAssets,
    private readonly _sounds: SoundManager,
    // Una callback e non il router: Game non sa in quale pagina vive, e resta provabile da solo.
    private readonly _onGameOver: (score: number) => void,
  ) {
    this._camera = new Camera(app);
    // Il terreno a 60 px dal bordo basso: la camera guarda un po' sotto l'origine del mondo.
    this._camera.y = 60;

    const ground = new Graphics().rect(-100, 0, GAME.width + 200, 200).fill(0x1e293b);
    this._camera.world.addChild(ground);

    this._player.position.set(120, -PLAYER_SIZE);
    this._camera.world.addChild(this._player);

    for (let i = 0; i < OBSTACLE_COUNT; i++) {
      const obstacle = new Graphics().rect(0, 0, 30, 60).fill(0xf97316);
      obstacle.position.set(GAME.width + i * 320, -60);
      this._obstacles.push(obstacle);
      this._camera.world.addChild(obstacle);
    }

    // Container proprio: lo zIndex della prospettiva riordinerebbe tutto il mondo (vedi Particle).
    const particlesLayer = new Container();
    this._camera.world.addChild(particlesLayer);
    this._jumpParticles = new ParticleSystem(particlesLayer, {
      texture: Texture.WHITE,
      density: 3,
      numParticles: { min: 8, max: 12 },
      speed: { min: 60, max: 160 },
      acceleration: { min: 10, max: 40 },
      rotationSpeed: { min: -Math.PI, max: Math.PI },
      lifetimeSeconds: { min: 0.4, max: 0.7 },
      scale: { min: 4, max: 8 }, // Texture.WHITE è un pixel solo: la scala è il lato in px
      spawnAngleDegrees: { min: 20, max: 160 },
      blendMode: "add",
      colors: [0x22d3ee, 0xa5f3fc, 0xffffff],
    });

    this._scoreText = new Text({
      text: "0",
      style: { fontFamily: GAME.fontFamily, fontSize: 28, fill: 0xffffff },
    });
    this._scoreText.position.set(16, 12);
    // Sullo stage e non nel mondo: l'HUD non si muove con la telecamera.
    app.stage.addChild(this._scoreText);
  }

  get score(): number {
    return Math.floor(this._aliveSeconds * 10);
  }

  update(ticker: Ticker): void {
    // NOTE: sempre deltaMS. elapsedMS non è limitato: dopo una scheda rimasta nascosta vale minuti, e la
    // fisica salta. deltaMS è tagliato a 100 ms da Pixi.
    const dt = ticker.deltaMS / 1000;

    this._camera.update(dt);
    this._jumpParticles.update(dt);

    if (this._state === "dying") {
      this._dyingSeconds += dt;
      if (this._dyingSeconds >= DYING_SECONDS) {
        // Una volta sola: se l'uscita dalla pagina non è immediata, update gira ancora qualche frame.
        this._state = "over";
        this._onGameOver(this.score);
      }
      return;
    }
    if (this._state === "over") {
      return;
    }

    this._aliveSeconds += dt;
    this._speed += 8 * dt;
    this._scoreText.text = this.score.toString();

    this.updatePlayer(dt);
    this.updateObstacles(dt);

    this._playerBox.x = this._player.x;
    this._playerBox.y = this._player.y;
    this._obstacles.forEach((o, i) => {
      // Riquadro un po' più stretto della figura: un urto di striscio non deve far perdere.
      this._obstacleBoxes[i]!.x = o.x + 4;
      this._obstacleBoxes[i]!.y = o.y + 4;
    });
    if (CollisionSolver.checkCollisions(this._playerBox, this._obstacleBoxes)) {
      this._state = "dying";
      this._sounds.play("gameOver");
      this._camera.shake(12);
    }
  }

  private updatePlayer(dt: number): void {
    const onGround = this._player.y >= -PLAYER_SIZE;
    if (onGround && this._controller.consumePress()) {
      this._velocityY = JUMP_IMPULSE;
      this._sounds.play("jump");
      this._jumpParticles.emit(this._player.x + PLAYER_SIZE / 2, 0);
    }

    this._velocityY += GRAVITY * dt;
    this._player.y = Math.min(-PLAYER_SIZE, this._player.y + this._velocityY * dt);
    if (this._player.y === -PLAYER_SIZE) this._velocityY = 0;
  }

  // Riciclo invece di creare e distruggere: un ostacolo uscito a sinistra si riaggancia dopo l'ultimo
  // della fila. Un numero fisso di oggetti per tutta la partita, nessuna allocazione per frame.
  private updateObstacles(dt: number): void {
    for (const obstacle of this._obstacles) obstacle.x -= this._speed * dt;

    for (const obstacle of this._obstacles) {
      if (!this._camera.isOutOfCameraLeft(obstacle)) continue;
      let lastX = 0;
      for (const other of this._obstacles) lastX = Math.max(lastX, other.x);
      obstacle.x = Math.max(GAME.width, lastX + Numbers.randomBetween(260, 520));
    }
  }

  destroy(): void {
    this._controller.dispose();
    this._jumpParticles.destroy();
  }
}

export default Game;
