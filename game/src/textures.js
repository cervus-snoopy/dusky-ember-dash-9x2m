// All art is generated at boot from PixiJS Graphics — no image files, nothing
// loaded over the network. Every texture is drawn once, then Sprites reuse it.
import { Container, FillGradient, Graphics, Rectangle, Sprite, Text } from 'pixi.js';
import { PALETTE } from './config.js';

function tex(renderer, container, size) {
  const frame = new Rectangle(-size / 2, -size / 2, size, size);
  return renderer.generateTexture({ target: container, frame, resolution: 2 });
}

function glowTexture(renderer) {
  const g = new Graphics();
  // NOTE: FillGradient colorStops carry no alpha field — alpha rides in the
  // color itself as an 8-digit hex string ('#rrggbbaa').
  const grad = new FillGradient({
    type: 'radial',
    center: { x: 0.5, y: 0.5 },
    innerRadius: 0,
    outerCenter: { x: 0.5, y: 0.5 },
    outerRadius: 0.5,
    colorStops: [
      { offset: 0, color: '#ffffffff' },
      { offset: 0.35, color: '#ffffff8c' },
      { offset: 1, color: '#ffffff00' },
    ],
  });
  g.rect(-32, -32, 64, 64).fill(grad);
  return tex(renderer, g, 64);
}

function shipTexture(renderer) {
  const g = new Graphics();
  const body = new FillGradient({
    start: { x: 0, y: 0 },
    end: { x: 1, y: 0 },
    colorStops: [
      { offset: 0, color: 0xffe66d },
      { offset: 0.6, color: 0xffb703 },
      { offset: 1, color: 0xff7a18 },
    ],
  });
  // Sleek dart pointing +X.
  g.poly([30, 0, -16, -18, -8, 0, -16, 18], true).fill(body).stroke({ width: 2, color: 0xfff3b0 });
  g.circle(8, 0, 5).fill(0xffffff);
  g.poly([30, 0, -16, -18, -8, 0, -16, 18], true).fill({ color: 0xffffff, alpha: 0.08 });
  return tex(renderer, g, 72);
}

function enemyTexture(renderer, kind, color, r) {
  const g = new Graphics();
  const dark = 0x1a0b1e;
  if (kind === 'chaser') {
    g.star(0, 0, 3, r + 4, r * 0.45, -Math.PI / 2).fill(color).stroke({ width: 2.5, color: 0xffffff });
    g.circle(0, 0, r * 0.35).fill(dark);
    g.circle(0, 0, r * 0.18).fill(0xffffff);
  } else if (kind === 'weaver') {
    g.poly([r + 2, 0, 0, r * 0.72, -r - 2, 0, 0, -r * 0.72], true).fill(color).stroke({ width: 2.5, color: 0xffffff });
    g.poly([r * 0.45, 0, 0, r * 0.32, -r * 0.45, 0, 0, -r * 0.32], true).fill(dark);
  } else if (kind === 'splitter') {
    g.regularPoly(0, 0, r + 2, 6).fill(color).stroke({ width: 2.5, color: 0xffffff });
    g.regularPoly(0, 0, r * 0.55, 6).fill(dark);
    g.circle(0, 0, r * 0.22).fill(0xffffff);
  } else if (kind === 'mini') {
    g.regularPoly(0, 0, r + 2, 3, -Math.PI / 2).fill(color).stroke({ width: 2, color: 0xffffff });
  } else if (kind === 'spitter') {
    g.circle(0, 0, r).fill(color).stroke({ width: 2.5, color: 0xffffff });
    g.circle(0, 0, r * 0.55).fill(dark);
    g.circle(-r * 0.3, -r * 0.25, r * 0.16).fill(0xffffff);
    g.circle(r * 0.32, r * 0.2, r * 0.16).fill(0xffffff);
  } else if (kind === 'boss') {
    g.regularPoly(0, 0, r + 4, 8).fill(color).stroke({ width: 4, color: 0xffffff });
    g.star(0, 0, 8, r * 0.78, r * 0.5).fill(0x7f1d00).stroke({ width: 2, color: 0xffb703 });
    g.circle(0, 0, r * 0.42).fill(dark).stroke({ width: 3, color: 0xffb703 });
    g.circle(0, 0, r * 0.2).fill(0xffe66d);
  }
  return tex(renderer, g, (r + 8) * 2);
}

function bulletTexture(renderer) {
  const g = new Graphics();
  g.roundRect(-11, -3.5, 22, 7, 3.5).fill(0xffffff);
  g.circle(9, 0, 3).fill(0xffffff);
  return tex(renderer, g, 28);
}

function orbTexture(renderer) {
  const g = new Graphics();
  g.circle(0, 0, 7).fill(0xffffff).stroke({ width: 2, color: 0xffffff });
  g.circle(0, 0, 3).fill(0xffffff);
  return tex(renderer, g, 20);
}

function ringTexture(renderer) {
  const g = new Graphics();
  g.circle(0, 0, 30).stroke({ width: 5, color: 0xffffff });
  return tex(renderer, g, 72);
}

function powerupTexture(renderer, letter, color) {
  const c = new Container();
  const g = new Graphics();
  g.circle(0, 0, 16).fill({ color: 0x0a0d24, alpha: 0.92 }).stroke({ width: 3, color });
  const t = new Text({
    text: letter,
    style: { fontFamily: 'Arial Black, Arial, sans-serif', fontSize: 20, fontWeight: '900', fill: color },
  });
  t.anchor.set(0.5);
  c.addChild(g, t);
  return tex(renderer, c, 40);
}

export function createTextures(renderer) {
  const glow = glowTexture(renderer);
  const enemies = {};
  const defs = {
    chaser: 15, weaver: 13, splitter: 20, mini: 9, spitter: 17, boss: 52,
  };
  const colors = {
    chaser: PALETTE.chaser, weaver: PALETTE.weaver, splitter: PALETTE.splitter,
    mini: PALETTE.mini, spitter: PALETTE.spitter, boss: PALETTE.boss,
  };
  for (const kind of Object.keys(defs)) {
    enemies[kind] = enemyTexture(renderer, kind, colors[kind], defs[kind]);
  }
  const powerups = {};
  const letters = { spread: 'S', rapid: 'R', shield: 'H', magnet: 'M', bomb: 'B' };
  const pcolors = {
    spread: PALETTE.powerSpread, rapid: PALETTE.powerRapid, shield: PALETTE.powerShield,
    magnet: PALETTE.powerMagnet, bomb: PALETTE.powerBomb,
  };
  for (const kind of Object.keys(letters)) {
    powerups[kind] = powerupTexture(renderer, letters[kind], pcolors[kind]);
  }
  return {
    glow,
    ship: shipTexture(renderer),
    bullet: bulletTexture(renderer),
    orb: orbTexture(renderer),
    ring: ringTexture(renderer),
    enemies,
    powerups,
    star: glow,
  };
}

/** A reusable glow sprite (additive) for ships, enemies and explosions. */
export function makeGlow(textures, color, size) {
  const s = new Sprite(textures.glow);
  s.anchor.set(0.5);
  s.tint = color;
  s.width = size;
  s.height = size;
  s.blendMode = 'add';
  return s;
}
