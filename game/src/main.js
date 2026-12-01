// EMBER DASH — boot and the one loop.
// Screens: title -> play <-> paused -> over. ?shot=start|play|boss|end stages a
// deterministic scene for screenshots instead of running the loop.
import { Application } from 'pixi.js';
import { GAME } from './config.js';
import { createRandom } from './random.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_DASH, ACTION_MUTE, ACTION_PAUSE, createInput } from './input.js';
import { createTextures } from './textures.js';
import { createWorld } from './world.js';
import { createBackground, createHud } from './render.js';
import { makeSeededRandom, stageShot } from './shots.js';

const STEP = 1 / 60;
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const random = shot ? makeSeededRandom(params) : createRandom((Math.random() * 4294967296) >>> 0);

const app = new Application();
await app.init({
  resizeTo: window,
  background: 0x0a0d24,
  antialias: true,
  autoDensity: true,
  resolution: Math.min(window.devicePixelRatio || 1, 2),
});
document.body.appendChild(app.canvas);
app.canvas.id = 'game';
app.canvas.setAttribute('aria-label', 'EMBER DASH: a neon arena shooter. Move with WASD or arrow keys, aim with the mouse, click or Space to fire, Shift to dash.');

const audio = createAudio();
const textures = createTextures(app.renderer);
const background = createBackground(app, textures, random);
const world = createWorld(app, textures, audio, random);
const hud = createHud(app, world, textures);
const input = createInput(app.canvas);

const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem('ember-dash-best') ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}
function saveBest(value) {
  try {
    window.localStorage.setItem('ember-dash-best', String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

world.state.best = readBest();
world.state.screen = 'title';
hud.showOverlay('title');

function announce(message) {
  status.textContent = message;
}

function startGame() {
  audio.unlock();
  world.startGame();
  hud.showOverlay(null);
  hud.showBanner('WAVE 1', 'CLEAR THE SWARM', 1.6);
  announce(`Playing. ${GAME.startLives} lives.`);
}

function endGame() {
  if (world.state.score > readBest()) saveBest(world.state.score);
  world.state.best = Math.max(world.state.best, world.state.score);
  hud.showOverlay('over');
  announce(`Game over. Final score ${world.state.finalScore}.`);
}

function togglePause() {
  if (world.state.screen === 'play') {
    world.state.screen = 'paused';
    hud.showOverlay('pause');
    announce('Paused.');
  } else if (world.state.screen === 'paused') {
    world.state.screen = 'play';
    hud.showOverlay(null);
    announce('Playing.');
  }
}

// Drain world events into banners and announcements.
function drainEvents() {
  for (const ev of world.events.splice(0)) {
    if (ev.type === 'wave') hud.showBanner(`WAVE ${ev.n}`, ev.n % 5 === 0 ? 'SOMETHING BIG IS COMING' : 'CLEAR THE SWARM', 1.6);
    else if (ev.type === 'boss') hud.showBanner('MAGMA MAW', 'BOSS — WAVE 5', 2.0);
    else if (ev.type === 'clear') hud.showBanner('WAVE CLEAR', `BONUS +${ev.bonus}`, 1.6);
    else if (ev.type === 'lifeLost') announce(`Hit. ${ev.lives} lives left.`);
    else if (ev.type === 'gameover') endGame();
  }
}

app.renderer.on('resize', (w, h) => {
  background.layout(w, h);
  hud.layout(w, h);
});

if (shot) {
  // Screenshot mode: stage the scene, sync the HUD once, paint twice, signal readiness.
  hud.showOverlay(shot === 'end' ? 'over' : shot === 'start' ? 'title' : null);
  stageShot(shot, { app, world, background });
  hud.update(1 / 60);
} else {
  const loop = (() => {
    let accumulator = 0;
    let last = performance.now();
    function frame(now) {
      requestAnimationFrame(frame);
      let elapsed = (now - last) / 1000;
      last = now;
      if (elapsed > MAX_FRAME) elapsed = MAX_FRAME;
      if (elapsed <= 0) return;
      const actions = input.takeActions();
      if (actions & ACTION_MUTE) {
        const muted = audio.toggleMute();
        announce(muted ? 'Muted.' : 'Sound on.');
      }
      if (actions & ACTION_DASH && world.state.screen === 'play' && world.player.alive) {
        const p = world.player;
        if (p.dashCooldown <= 0 && p.dashTimer <= 0) {
          const dir = input.direction();
          const mx = input.state.mx - p.x;
          const my = input.state.my - p.y;
          const ml = Math.hypot(mx, my) || 1;
          if (dir.x !== 0 || dir.y !== 0) {
            p.dashDirX = dir.x;
            p.dashDirY = dir.y;
          } else {
            p.dashDirX = mx / ml;
            p.dashDirY = my / ml;
          }
          p.dashTimer = GAME.dashTime;
          p.dashCooldown = GAME.dashCooldown;
          p.invuln = Math.max(p.invuln, GAME.dashInvuln);
          audio.dash();
        }
      }
      if (actions & ACTION_CONFIRM) {
        if (world.state.screen === 'title' || world.state.screen === 'over') startGame();
        else if (world.state.screen === 'paused') togglePause();
      }
      if (actions & ACTION_PAUSE) togglePause();
      if (world.state.screen === 'play' || world.state.screen === 'paused') {
        accumulator += elapsed;
        let n = 0;
        while (accumulator >= STEP && n < 5) {
          if (world.state.screen === 'play') world.step(STEP, input);
          accumulator -= STEP;
          n += 1;
        }
        if (n === 5) accumulator = 0;
        background.update(elapsed);
        hud.update(elapsed);
      } else if (world.state.screen === 'title') {
        world.demoStep(elapsed);
        background.update(elapsed);
        hud.update(elapsed);
      } else {
        world.stepFx(elapsed);
        background.update(elapsed);
        hud.update(elapsed);
      }
      drainEvents();
    }
    return frame;
  })();
  requestAnimationFrame(loop);
}

// Probe surface for automated play-testing (Playwright QA).
window.__game = {
  get screen() { return world.state.screen; },
  get score() { return world.state.score; },
  get best() { return world.state.best; },
  get lives() { return world.state.lives; },
  get wave() { return world.state.wave; },
  get kills() { return world.state.kills; },
  get foes() { return world.foesLeft; },
  get combo() { return world.comboMult(); },
  get muted() { return audio.muted; },
  get player() { return { x: world.player.x, y: world.player.y, alive: world.player.alive }; },
  get enemies() { return world.enemies.map((e) => ({ x: e.x, y: e.y, type: e.type, hp: e.hp })); },
  get bullets() { return world.bullets.length; },
  start: () => startGame(),
};
