// Staged screenshots: ?shot=start|play|boss|end (with &seed=N) builds one exact
// scene instead of running the loop, paints it twice and sets window.__shotReady.
// The same seeded scene renders identically on every run.
import { createRandom } from './random.js';

export function stageShot(name, game) {
  const { world, background } = game;
  world.stageScene(name);
  // Settle a few fixed steps so particles, rings and glows read as mid-action.
  const stubInput = {
    state: { mx: 640, my: 240, mouseDown: false },
    direction: () => ({ x: 0, y: 0 }),
    firing: () => false,
    takeActions: () => 0,
  };
  const steps = name === 'start' ? 40 : name === 'boss' ? 10 : 18;
  for (let i = 0; i < steps; i++) {
    if (name === 'start') world.demoStep(1 / 60);
    else world.step(1 / 60, stubInput);
    background.update(1 / 60);
  }
  let painted = 0;
  function paint() {
    game.app.render();
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

export function shotSeed(params) {
  const n = Number.parseInt(params.get('seed') ?? '', 10);
  return Number.isInteger(n) ? n : 1;
}

export function makeSeededRandom(params) {
  return createRandom(shotSeed(params));
}
