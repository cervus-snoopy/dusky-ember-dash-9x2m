// EMBER DASH — config: palette, tuning, enemy and wave tables.
// One source of truth for numbers the world, renderer and shot stager share.
export const GAME = {
  title: 'EMBER DASH',
  tagline: 'DASH THROUGH THE SWARM',
  width: 1280,
  height: 480,
  startLives: 3,
  playerSpeed: 360,
  playerRadius: 14,
  dashSpeed: 980,
  dashTime: 0.16,
  dashCooldown: 1.5,
  dashInvuln: 0.35,
  hitInvuln: 1.6,
  fireInterval: 0.15,
  bulletSpeed: 760,
  bulletRadius: 5,
  enemyBulletSpeed: 170,
  comboWindow: 2.5,
  powerupDropChance: 0.16,
  powerupLife: 9,
};

export const PALETTE = {
  bgTop: 0x0a0d24,
  bgBottom: 0x1a0b1e,
  nebulaEmber: 0xff6b35,
  nebulaTeal: 0x118ab2,
  player: 0xffd166,
  playerGlow: 0xff7a18,
  bullet: 0xffe66d,
  enemyBullet: 0xff5da2,
  chaser: 0xff4d6d,
  spitter: 0xc77dff,
  splitter: 0x7bf1a8,
  mini: 0x90e0a0,
  weaver: 0x4cc9f0,
  boss: 0xff3d00,
  text: 0xf8f9fa,
  dim: 0x9aa5c1,
  amber: 0xffb703,
  powerSpread: 0xffd166,
  powerRapid: 0x4cc9f0,
  powerShield: 0x7bf1a8,
  powerMagnet: 0xc77dff,
  powerBomb: 0xff6b35,
};

export const ENEMIES = {
  chaser:   { hp: 1, speed: 120, radius: 15, score: 100, cost: 1, color: PALETTE.chaser,   name: 'EMBERLING' },
  weaver:   { hp: 1, speed: 210, radius: 13, score: 150, cost: 2, color: PALETTE.weaver,   name: 'WEAVER' },
  splitter: { hp: 3, speed: 85,  radius: 20, score: 150, cost: 2, color: PALETTE.splitter, name: 'HEX SPLITTER' },
  mini:     { hp: 1, speed: 190, radius: 9,  score: 50,  cost: 0, color: PALETTE.mini,     name: 'SPARK' },
  spitter:  { hp: 2, speed: 70,  radius: 17, score: 200, cost: 3, color: PALETTE.spitter,  name: 'SPITTER' },
  boss:     { hp: 140, speed: 46, radius: 52, score: 5000, cost: 0, color: PALETTE.boss,   name: 'MAGMA MAW' },
};

export const POWERUPS = {
  spread: { label: 'SPREAD SHOT', color: PALETTE.powerSpread, letter: 'S', time: 12 },
  rapid:  { label: 'RAPID FIRE',  color: PALETTE.powerRapid,  letter: 'R', time: 10 },
  shield: { label: 'SHIELD',      color: PALETTE.powerShield, letter: 'H', time: 10 },
  magnet: { label: 'MAGNET',      color: PALETTE.powerMagnet, letter: 'M', time: 10 },
  bomb:   { label: 'NOVA BOMB',   color: PALETTE.powerBomb,   letter: 'B', time: 0 },
};

/** Wave n: spawn budget in cost points, interval between spawns, boss on every 5th. */
export function waveSpec(n) {
  return {
    budget: 6 + n * 4,
    interval: Math.max(0.32, 1.05 - n * 0.055),
    boss: n % 5 === 0,
    hpBonus: Math.floor(n / 3),
    speedMul: Math.min(1.6, 1 + n * 0.03),
  };
}

/** Pick an enemy type the budget affords (boss/mini never picked by the spawner). */
export function pickSpawnType(random, budget) {
  const pool = ['chaser', 'chaser', 'weaver', 'splitter', 'spitter', 'chaser', 'weaver'];
  for (let tries = 0; tries < 8; tries++) {
    const t = pool[Math.floor(random() * pool.length)];
    if (ENEMIES[t].cost <= budget) return t;
  }
  return 'chaser';
}
