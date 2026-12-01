// EMBER DASH world: entities, waves, collisions, scoring, particles.
// Plain data plus PixiJS sprites; the renderer owns the HUD and screens.
import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { ENEMIES, GAME, POWERUPS, pickSpawnType, waveSpec } from './config.js';
import { clamp, dist2, range } from './random.js';
import { makeGlow } from './textures.js';

const TAU = Math.PI * 2;

export function createWorld(app, textures, audio, random) {
  const layer = new Container(); // entities (shaken)
  const fx = new Container(); // particles, rings, floating texts (shaken too)
  layer.sortableChildren = false;
  app.stage.addChild(layer, fx);

  const state = {
    screen: 'title',
    score: 0,
    best: 0,
    lives: GAME.startLives,
    wave: 0,
    kills: 0,
    shots: 0,
    hits: 0,
    comboChain: 0,
    comboTimer: 0,
    waveState: 'idle', // idle | spawning | fighting | clear
    waveTimer: 0,
    spawnBudget: 0,
    spawnTimer: 0,
    time: 0,
    shake: 0,
    over: false,
    finalScore: 0,
  };

  const events = [];
  const enemies = [];
  const bullets = [];
  const ebullets = [];
  const powerups = [];
  const particles = [];
  const rings = [];
  const floatTexts = [];

  const player = {
    x: 640, y: 240, vx: 0, vy: 0, angle: 0, radius: GAME.playerRadius,
    fireTimer: 0, dashTimer: 0, dashCooldown: 0, dashDirX: 1, dashDirY: 0,
    invuln: 0, alive: false, spread: 0, rapid: 0, shield: 0, magnet: 0,
    trailTimer: 0, sprite: null, glow: null, shieldRing: null,
  };

  function makePlayerSprites() {
    const s = new Sprite(textures.ship);
    s.anchor.set(0.5);
    const glow = makeGlow(textures, 0xff7a18, 90);
    glow.alpha = 0.7;
    const ring = new Graphics();
    ring.circle(0, 0, 26).stroke({ width: 3, color: 0x7bf1a8 });
    ring.visible = false;
    layer.addChild(glow, s, ring);
    player.sprite = s;
    player.glow = glow;
    player.shieldRing = ring;
  }
  makePlayerSprites();

  function W() { return app.screen.width; }
  function H() { return app.screen.height; }

  function addFloatText(x, y, str, color, size = 16) {
    const t = new Text({
      text: str,
      style: { fontFamily: 'Arial Black, Arial, sans-serif', fontSize: size, fontWeight: '900', fill: color, stroke: { color: 0x0a0d24, width: 4 } },
    });
    t.anchor.set(0.5);
    t.position.set(x, y);
    fx.addChild(t);
    floatTexts.push({ obj: t, life: 0.9, max: 0.9, vy: -46 });
  }

  function burst(x, y, color, n, speed, size = 5) {
    for (let i = 0; i < n; i++) {
      const a = random() * TAU;
      const sp = speed * (0.35 + random() * 0.85);
      const s = new Sprite(textures.glow);
      s.anchor.set(0.5);
      s.tint = color;
      const sz = size * (0.6 + random() * 0.9);
      s.width = sz;
      s.height = sz;
      s.position.set(x, y);
      s.blendMode = 'add';
      fx.addChild(s);
      particles.push({ obj: s, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.45 + random() * 0.4, max: 0.85, drag: 0.9, grow: -0.4 });
    }
  }

  function addRing(x, y, color, maxR = 90) {
    const s = new Sprite(textures.ring);
    s.anchor.set(0.5);
    s.tint = color;
    s.position.set(x, y);
    s.width = 20;
    s.height = 20;
    fx.addChild(s);
    rings.push({ obj: s, life: 0.45, max: 0.45, maxR });
  }

  function spawnEnemy(type, x, y, opts = {}) {
    const def = ENEMIES[type];
    const spec = waveSpec(Math.max(1, state.wave));
    const sprite = new Sprite(textures.enemies[type]);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    const glow = makeGlow(textures, def.color, def.radius * 4.4);
    glow.alpha = 0.5;
    glow.position.set(x, y);
    layer.addChild(glow, sprite);
    const e = {
      type, x, y, vx: 0, vy: 0, angle: random() * TAU,
      hp: def.hp + (type === 'boss' ? 0 : spec.hpBonus),
      maxHp: def.hp + (type === 'boss' ? 0 : spec.hpBonus),
      radius: def.radius, score: def.score, color: def.color,
      speed: def.speed * spec.speedMul * (opts.speedMul ?? 1),
      sprite, glow, t: random() * 10, spawnT: 0,
      fireTimer: 1 + random() * 1.5, burstTimer: 2.5, minionTimer: 5,
      weavePhase: random() * TAU, boss: type === 'boss',
      rotSpeed: (random() - 0.5) * 1.4,
    };
    enemies.push(e);
    return e;
  }

  function spawnPoint() {
    const w = W();
    const h = H();
    const side = Math.floor(random() * 4);
    const m = 30;
    if (side === 0) return { x: range(random, m, w - m), y: -m };
    if (side === 1) return { x: range(random, m, w - m), y: h + m };
    if (side === 2) return { x: -m, y: range(random, m, h - m) };
    return { x: w + m, y: range(random, m, h - m) };
  }

  function startWave(n) {
    state.wave = n;
    const spec = waveSpec(n);
    state.spawnBudget = spec.budget;
    state.spawnTimer = 0.6;
    state.waveState = 'spawning';
    state.waveTimer = 0;
    if (spec.boss) {
      const b = spawnEnemy('boss', W() / 2, -70);
      b.y = -70;
      events.push({ type: 'boss' });
      audio.boss();
    } else {
      events.push({ type: 'wave', n });
      audio.wave();
    }
  }

  function waveCleared() {
    const bonus = 250 * state.wave;
    state.score += bonus;
    state.waveState = 'clear';
    state.waveTimer = 2.4;
    addFloatText(W() / 2, H() / 2 - 40, `WAVE ${state.wave} CLEAR  +${bonus}`, 0xffd166, 26);
    events.push({ type: 'clear', bonus });
    audio.waveClear();
  }

  function dropPowerup(x, y) {
    if (random() > GAME.powerupDropChance) return;
    const kinds = Object.keys(POWERUPS);
    const kind = kinds[Math.floor(random() * kinds.length)];
    const sprite = new Sprite(textures.powerups[kind]);
    sprite.anchor.set(0.5);
    sprite.position.set(x, y);
    layer.addChild(sprite);
    const glow = makeGlow(textures, POWERUPS[kind].color, 70);
    glow.alpha = 0.6;
    glow.position.set(x, y);
    layer.addChild(glow);
    powerups.push({ kind, x, y, vx: 0, vy: 26, sprite, glow, life: GAME.powerupLife, t: 0 });
  }

  function killEnemy(e, award = true) {
    const idx = enemies.indexOf(e);
    if (idx < 0) return;
    enemies.splice(idx, 1);
    layer.removeChild(e.sprite, e.glow);
    e.sprite.destroy();
    e.glow.destroy();
    burst(e.x, e.y, e.color, e.boss ? 60 : 16, e.boss ? 420 : 260, e.boss ? 9 : 5);
    addRing(e.x, e.y, e.color, e.boss ? 260 : 90);
    state.shake = Math.min(14, state.shake + (e.boss ? 14 : 3));
    if (award) {
      state.kills += 1;
      state.comboChain += 1;
      state.comboTimer = GAME.comboWindow;
      const mult = comboMult();
      const pts = e.score * mult;
      state.score += pts;
      addFloatText(e.x, e.y - 10, `+${pts}`, mult > 1 ? 0xffe66d : 0xf8f9fa, mult > 1 ? 20 : 16);
      dropPowerup(e.x, e.y);
      audio.explosion(e.boss);
    }
    if (e.type === 'splitter') {
      for (let i = 0; i < 3; i++) {
        const m = spawnEnemy('mini', e.x + range(random, -14, 14), e.y + range(random, -14, 14));
        const a = (i / 3) * TAU + random();
        m.vx = Math.cos(a) * 170;
        m.vy = Math.sin(a) * 170;
      }
    }
    if (e.boss) {
      for (let i = 0; i < 5; i++) dropPowerup(e.x + range(random, -80, 80), e.y + range(random, -40, 40));
    }
  }

  function comboMult() {
    return Math.min(8, 1 + Math.floor(state.comboChain / 4));
  }

  function damagePlayer() {
    if (player.invuln > 0 || player.dashTimer > 0) return;
    if (player.shield > 0) {
      player.shield = 0;
      player.invuln = 1.2;
      addRing(player.x, player.y, 0x7bf1a8, 120);
      burst(player.x, player.y, 0x7bf1a8, 20, 300, 6);
      events.push({ type: 'shieldBreak' });
      audio.hit();
      return;
    }
    state.lives -= 1;
    state.comboChain = 0;
    state.comboTimer = 0;
    player.invuln = GAME.hitInvuln;
    state.shake = 16;
    burst(player.x, player.y, 0xff4d6d, 36, 380, 7);
    addRing(player.x, player.y, 0xff4d6d, 160);
    audio.hit();
    events.push({ type: 'lifeLost', lives: state.lives });
    if (state.lives <= 0) {
      gameOver();
    }
  }

  function gameOver() {
    state.over = true;
    state.finalScore = state.score;
    if (state.score > state.best) state.best = state.score;
    state.screen = 'over';
    player.alive = false;
    player.sprite.visible = false;
    player.glow.visible = false;
    player.shieldRing.visible = false;
    burst(player.x, player.y, 0xffd166, 70, 460, 8);
    addRing(player.x, player.y, 0xffd166, 300);
    audio.gameOver();
    events.push({ type: 'gameover', score: state.finalScore });
  }

  function bomb() {
    for (const e of [...enemies]) {
      if (!e.boss) killEnemy(e);
      else {
        e.hp = Math.max(1, e.hp - 40);
        burst(e.x, e.y, 0xff6b35, 30, 380, 8);
      }
    }
    for (const b of [...ebullets]) {
      fx.removeChild(b.sprite);
      b.sprite.destroy();
    }
    ebullets.length = 0;
    state.shake = 18;
    addRing(player.x, player.y, 0xff6b35, 420);
    audio.explosion(true);
  }

  function fireBullet(angle, speedMul = 1) {
    const s = new Sprite(textures.bullet);
    s.anchor.set(0.5);
    s.rotation = angle;
    s.tint = 0xffe66d;
    const nx = player.x + Math.cos(angle) * 26;
    const ny = player.y + Math.sin(angle) * 26;
    s.position.set(nx, ny);
    s.blendMode = 'add';
    layer.addChild(s);
    bullets.push({ x: nx, y: ny, vx: Math.cos(angle) * GAME.bulletSpeed * speedMul, vy: Math.sin(angle) * GAME.bulletSpeed * speedMul, sprite: s, life: 1.1 });
    state.shots += 1;
  }

  function fireEnemyOrb(x, y, angle) {
    const s = new Sprite(textures.orb);
    s.anchor.set(0.5);
    s.tint = 0xff5da2;
    s.position.set(x, y);
    s.blendMode = 'add';
    layer.addChild(s);
    ebullets.push({ x, y, vx: Math.cos(angle) * GAME.enemyBulletSpeed, vy: Math.sin(angle) * GAME.enemyBulletSpeed, sprite: s, life: 6, r: 8 });
  }

  function playerFire() {
    const spread = player.spread > 0;
    const n = spread ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const off = spread ? (i - 1) * 0.14 : 0;
      fireBullet(player.angle + off);
    }
    audio.shoot();
    player.fireTimer = player.rapid > 0 ? GAME.fireInterval * 0.55 : GAME.fireInterval;
  }

  function reset() {
    for (const e of [...enemies]) killEnemy(e, false);
    for (const b of [...bullets]) { layer.removeChild(b.sprite); b.sprite.destroy(); }
    for (const b of [...ebullets]) { layer.removeChild(b.sprite); b.sprite.destroy(); }
    for (const p of [...powerups]) { layer.removeChild(p.sprite, p.glow); p.sprite.destroy(); p.glow.destroy(); }
    bullets.length = 0;
    ebullets.length = 0;
    powerups.length = 0;
    state.score = 0;
    state.lives = GAME.startLives;
    state.wave = 0;
    state.kills = 0;
    state.shots = 0;
    state.hits = 0;
    state.comboChain = 0;
    state.comboTimer = 0;
    state.waveState = 'idle';
    state.over = false;
    state.shake = 0;
    player.x = W() / 2;
    player.y = H() * 0.62;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invuln = 0;
    player.spread = 0;
    player.rapid = 0;
    player.shield = 0;
    player.magnet = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.sprite.visible = true;
    player.glow.visible = true;
  }

  function startGame() {
    reset();
    player.alive = true;
    state.screen = 'play';
    startWave(1);
  }

  function stepPlayer(dt, input) {
    const dir = input.direction();
    const mx = input.state.mx;
    const my = input.state.my;
    player.angle = Math.atan2(my - player.y, mx - player.x);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);
    player.invuln = Math.max(0, player.invuln - dt);
    player.spread = Math.max(0, player.spread - dt);
    player.rapid = Math.max(0, player.rapid - dt);
    player.shield = Math.max(0, player.shield - dt);
    player.magnet = Math.max(0, player.magnet - dt);
    player.fireTimer -= dt;

    if (player.dashTimer > 0) {
      player.dashTimer -= dt;
      player.x += player.dashDirX * GAME.dashSpeed * dt;
      player.y += player.dashDirY * GAME.dashSpeed * dt;
      player.trailTimer -= dt;
      if (player.trailTimer <= 0) {
        player.trailTimer = 0.03;
        const g = makeGlow(textures, 0xffb703, 46);
        g.alpha = 0.55;
        g.position.set(player.x, player.y);
        fx.addChild(g);
        particles.push({ obj: g, vx: 0, vy: 0, life: 0.3, max: 0.3, drag: 1, grow: -0.6 });
      }
    } else {
      const tx = dir.x * GAME.playerSpeed;
      const ty = dir.y * GAME.playerSpeed;
      player.vx += (tx - player.vx) * Math.min(1, dt * 14);
      player.vy += (ty - player.vy) * Math.min(1, dt * 14);
      player.x += player.vx * dt;
      player.y += player.vy * dt;
    }
    player.x = clamp(player.x, 24, W() - 24);
    player.y = clamp(player.y, 24, H() - 24);

    if (input.firing() && player.fireTimer <= 0) playerFire();

    // Engine trail.
    if (Math.abs(player.vx) + Math.abs(player.vy) > 60 && random() < 0.5) {
      const bx = player.x - Math.cos(player.angle) * 18;
      const by = player.y - Math.sin(player.angle) * 18;
      burst(bx, by, 0xff7a18, 1, 40, 4);
    }

    player.sprite.position.set(player.x, player.y);
    player.sprite.rotation = player.angle;
    player.glow.position.set(player.x, player.y);
    player.glow.alpha = player.invuln > 0 ? 0.25 + 0.45 * Math.abs(Math.sin(state.time * 18)) : 0.7;
    player.sprite.alpha = player.invuln > 0 ? 0.45 + 0.4 * Math.sin(state.time * 22) : 1;
    player.shieldRing.visible = player.shield > 0;
    player.shieldRing.position.set(player.x, player.y);
    player.shieldRing.rotation = state.time * 1.5;
  }

  function stepEnemies(dt) {
    const px = player.x;
    const py = player.y;
    for (const e of [...enemies]) {
      e.t += dt;
      if (e.spawnT < 1) {
        e.spawnT = Math.min(1, e.spawnT + dt * 2.2);
        const s = 0.3 + 0.7 * e.spawnT;
        e.sprite.scale.set(s);
        e.glow.alpha = 0.5 * e.spawnT;
      }
      const dx = px - e.x;
      const dy = py - e.y;
      const d = Math.hypot(dx, dy) || 1;
      if (e.type === 'chaser') {
        e.vx += (dx / d) * e.speed * dt * 3;
        e.vy += (dy / d) * e.speed * dt * 3;
        const sp = Math.hypot(e.vx, e.vy);
        const cap = e.speed * 1.5;
        if (sp > cap) { e.vx *= cap / sp; e.vy *= cap / sp; }
        e.angle = Math.atan2(e.vy, e.vx);
      } else if (e.type === 'weaver') {
        const base = Math.atan2(dy, dx);
        const wob = Math.sin(e.t * 4 + e.weavePhase) * 0.9;
        e.vx = Math.cos(base + wob) * e.speed;
        e.vy = Math.sin(base + wob) * e.speed;
        e.angle += dt * 3;
      } else if (e.type === 'splitter' || e.type === 'mini') {
        e.vx += (dx / d) * e.speed * dt * 2;
        e.vy += (dy / d) * e.speed * dt * 2;
        e.angle += e.rotSpeed * dt;
      } else if (e.type === 'spitter') {
        const want = 260;
        const toward = d > want ? 1 : -0.7;
        e.vx += (dx / d) * e.speed * toward * dt * 2;
        e.vy += (dy / d) * e.speed * toward * dt * 2;
        e.angle += dt * 0.8;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && d < 520 && player.alive) {
          e.fireTimer = 2.4 + random() * 0.8;
          fireEnemyOrb(e.x, e.y, Math.atan2(dy, dx));
          audio.enemyShoot();
        }
      } else if (e.boss) {
        const cy = 210;
        e.vx += ((W() / 2 + Math.sin(e.t * 0.5) * 260 - e.x) * 0.6 - e.vx) * dt;
        e.vy += ((cy - e.y) * 0.8 - e.vy) * dt;
        e.angle += dt * 0.5;
        e.burstTimer -= dt;
        if (e.burstTimer <= 0 && player.alive) {
          e.burstTimer = 2.3;
          const n = 12;
          for (let i = 0; i < n; i++) fireEnemyOrb(e.x, e.y, (i / n) * TAU + e.t);
          audio.enemyShoot();
        }
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && player.alive) {
          e.fireTimer = 1.5;
          const base = Math.atan2(dy, dx);
          for (let i = -1; i <= 1; i++) fireEnemyOrb(e.x, e.y, base + i * 0.22);
        }
        e.minionTimer -= dt;
        if (e.minionTimer <= 0) {
          e.minionTimer = 6;
          spawnEnemy('mini', e.x - 40, e.y + 30);
          spawnEnemy('mini', e.x + 40, e.y + 30);
        }
      }
      e.x += e.vx * dt;
      e.y += e.vy * dt;
      e.x = clamp(e.x, 10, W() - 10);
      e.y = clamp(e.y, 10, H() - 10);
      e.sprite.position.set(e.x, e.y);
      e.sprite.rotation = e.angle;
      e.glow.position.set(e.x, e.y);
      // Flash red briefly after a hit (hp bar via scale pulse).
      const pulse = 1 + Math.sin(e.t * 6) * 0.03;
      if (e.spawnT >= 1) e.sprite.scale.set(pulse);
    }
  }

  function stepBullets(dt) {
    for (const b of [...bullets]) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.sprite.position.set(b.x, b.y);
      if (b.life <= 0 || b.x < -30 || b.x > W() + 30 || b.y < -30 || b.y > H() + 30) {
        layer.removeChild(b.sprite);
        b.sprite.destroy();
        bullets.splice(bullets.indexOf(b), 1);
      }
    }
    for (const b of [...ebullets]) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      b.sprite.position.set(b.x, b.y);
      b.sprite.rotation += dt * 2;
      if (b.life <= 0 || b.x < -30 || b.x > W() + 30 || b.y < -30 || b.y > H() + 30) {
        layer.removeChild(b.sprite);
        b.sprite.destroy();
        ebullets.splice(ebullets.indexOf(b), 1);
      }
    }
  }

  function stepCollisions() {
    if (!player.alive) return;
    for (const b of [...bullets]) {
      for (const e of [...enemies]) {
        if (e.spawnT < 0.6) continue;
        const rr = e.radius + GAME.bulletRadius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          state.hits += 1;
          e.hp -= 1;
          burst(b.x, b.y, 0xffe66d, 4, 160, 4);
          layer.removeChild(b.sprite);
          b.sprite.destroy();
          bullets.splice(bullets.indexOf(b), 1);
          if (e.hp <= 0) killEnemy(e);
          else e.sprite.tint = 0xffffff;
          break;
        }
      }
    }
    if (player.invuln <= 0 && player.dashTimer <= 0) {
      for (const e of [...enemies]) {
        if (e.spawnT < 0.6) continue;
        const rr = e.radius + player.radius - 2;
        if (dist2(player.x, player.y, e.x, e.y) < rr * rr) {
          if (player.dashTimer > 0) {
            killEnemy(e);
          } else {
            damagePlayer();
            if (!e.boss) killEnemy(e, false);
          }
          break;
        }
      }
      for (const b of [...ebullets]) {
        const rr = b.r + player.radius - 2;
        if (dist2(player.x, player.y, b.x, b.y) < rr * rr) {
          layer.removeChild(b.sprite);
          b.sprite.destroy();
          ebullets.splice(ebullets.indexOf(b), 1);
          damagePlayer();
          break;
        }
      }
    } else if (player.dashTimer > 0) {
      // Dashing through enemies destroys them.
      for (const e of [...enemies]) {
        const rr = e.radius + player.radius + 6;
        if (dist2(player.x, player.y, e.x, e.y) < rr * rr) killEnemy(e);
      }
    }
    for (const p of [...powerups]) {
      const rr = 30 + player.radius;
      if (dist2(player.x, player.y, p.x, p.y) < rr * rr) {
        collectPowerup(p);
      }
    }
  }

  function collectPowerup(p) {
    const idx = powerups.indexOf(p);
    if (idx < 0) return;
    powerups.splice(idx, 1);
    layer.removeChild(p.sprite, p.glow);
    p.sprite.destroy();
    p.glow.destroy();
    const info = POWERUPS[p.kind];
    if (p.kind === 'bomb') {
      bomb();
      state.score += 250;
      addFloatText(player.x, player.y - 30, 'NOVA BOMB! +250', 0xff6b35, 22);
    } else {
      player[p.kind] = info.time;
      state.score += 150;
      addFloatText(player.x, player.y - 30, `${info.label} +150`, info.color, 18);
    }
    burst(player.x, player.y, info.color, 18, 260, 6);
    events.push({ type: 'powerup', kind: p.kind });
    audio.powerup();
  }

  function stepPowerups(dt) {
    for (const p of [...powerups]) {
      p.t += dt;
      p.life -= dt;
      if (player.magnet > 0 && player.alive) {
        const dx = player.x - p.x;
        const dy = player.y - p.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d < 260) {
          p.vx += (dx / d) * 900 * dt;
          p.vy += (dy / d) * 900 * dt;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy = Math.min(p.vy, 40);
      p.sprite.position.set(p.x, p.y + Math.sin(p.t * 3) * 3);
      p.sprite.rotation = Math.sin(p.t * 2) * 0.15;
      p.glow.position.set(p.x, p.y);
      p.glow.alpha = p.life < 3 ? 0.25 + 0.35 * Math.abs(Math.sin(p.t * 8)) : 0.6;
      if (p.life <= 0) {
        layer.removeChild(p.sprite, p.glow);
        p.sprite.destroy();
        p.glow.destroy();
        powerups.splice(powerups.indexOf(p), 1);
      }
    }
  }

  function stepFx(dt) {
    for (const p of [...particles]) {
      p.life -= dt;
      if (p.life <= 0) {
        fx.removeChild(p.obj);
        p.obj.destroy();
        particles.splice(particles.indexOf(p), 1);
        continue;
      }
      p.obj.x += p.vx * dt;
      p.obj.y += p.vy * dt;
      p.vx *= Math.pow(p.drag, dt * 60);
      p.vy *= Math.pow(p.drag, dt * 60);
      const k = p.life / p.max;
      p.obj.alpha = Math.min(1, k * 1.6);
      const s = Math.max(1, p.obj.width * (1 + p.grow * dt));
      p.obj.width = s;
      p.obj.height = s;
    }
    for (const r of [...rings]) {
      r.life -= dt;
      if (r.life <= 0) {
        fx.removeChild(r.obj);
        r.obj.destroy();
        rings.splice(rings.indexOf(r), 1);
        continue;
      }
      const k = 1 - r.life / r.max;
      const s = 20 + k * r.maxR;
      r.obj.width = s;
      r.obj.height = s;
      r.obj.alpha = (1 - k) * 0.9;
    }
    for (const t of [...floatTexts]) {
      t.life -= dt;
      if (t.life <= 0) {
        fx.removeChild(t.obj);
        t.obj.destroy();
        floatTexts.splice(floatTexts.indexOf(t), 1);
        continue;
      }
      t.obj.y += t.vy * dt;
      t.obj.alpha = Math.min(1, (t.life / t.max) * 2);
    }
  }

  function stepSpawner(dt) {
    if (state.waveState === 'spawning' || state.waveState === 'fighting') {
      state.spawnTimer -= dt;
      if (state.spawnBudget > 0 && state.spawnTimer <= 0) {
        const spec = waveSpec(state.wave);
        state.spawnTimer = spec.interval * (0.7 + random() * 0.6);
        const type = pickSpawnType(random, state.spawnBudget);
        state.spawnBudget -= ENEMIES[type].cost;
        const pt = spawnPoint();
        spawnEnemy(type, pt.x, pt.y);
        if (state.spawnBudget <= 0) state.waveState = 'fighting';
      }
      if (state.waveState === 'fighting' && enemies.length === 0 && state.spawnBudget <= 0) {
        waveCleared();
      }
    } else if (state.waveState === 'clear') {
      state.waveTimer -= dt;
      if (state.waveTimer <= 0) startWave(state.wave + 1);
    }
  }

  /** One fixed step of live play. */
  function step(dt, input) {
    state.time += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) state.comboChain = 0;
    }
    state.shake = Math.max(0, state.shake - dt * 30);
    if (player.alive) stepPlayer(dt, input);
    stepEnemies(dt);
    stepBullets(dt);
    stepPowerups(dt);
    stepFx(dt);
    if (state.screen === 'play') {
      stepSpawner(dt);
      stepCollisions();
    }
    const sx = state.shake > 0 ? (random() - 0.5) * state.shake : 0;
    const sy = state.shake > 0 ? (random() - 0.5) * state.shake : 0;
    layer.position.set(sx, sy);
    fx.position.set(sx, sy);
  }

  /** Ambient drift behind the title screen: no player, no scoring. */
  function demoStep(dt) {
    state.time += dt;
    if (enemies.length < 9 && random() < 0.02) {
      const types = ['chaser', 'weaver', 'splitter', 'spitter'];
      const type = types[Math.floor(random() * types.length)];
      const e = spawnEnemy(type, range(random, 60, W() - 60), range(random, 60, H() - 60));
      e.spawnT = 1;
    }
    for (const e of [...enemies]) {
      e.t += dt;
      e.angle += dt * 0.6;
      e.x += Math.cos(e.t * 0.7 + e.weavePhase) * 26 * dt;
      e.y += Math.sin(e.t * 0.9 + e.weavePhase) * 18 * dt;
      e.sprite.position.set(e.x, e.y);
      e.sprite.rotation = e.angle;
      e.glow.position.set(e.x, e.y);
      if (random() < 0.004) burst(e.x, e.y, e.color, 6, 120, 4);
    }
    stepFx(dt);
  }

  /** Staged scene helpers (screenshots): build an exact, seeded scene. */
  function stageScene(name) {
    reset();
    state.best = 24800;
    if (name === 'start') {
      state.screen = 'title';
      player.alive = false;
      player.sprite.visible = false;
      player.glow.visible = false;
      const spots = [
        ['chaser', 150, 120], ['weaver', 1080, 100], ['splitter', 980, 330],
        ['spitter', 220, 350], ['chaser', 640, 90], ['weaver', 420, 300],
        ['mini', 700, 380], ['splitter', 1120, 220],
      ];
      for (const [t, x, y] of spots) {
        const e = spawnEnemy(t, x, y);
        e.spawnT = 1;
      }
      burst(640, 200, 0xffb703, 14, 200, 5);
      burst(300, 320, 0x4cc9f0, 10, 160, 5);
      burst(1000, 140, 0xff4d6d, 10, 160, 5);
    } else if (name === 'play') {
      state.screen = 'play';
      state.score = 12450;
      state.lives = 2;
      state.wave = 4;
      state.kills = 87;
      state.comboChain = 9;
      state.comboTimer = 2.1;
      state.waveState = 'fighting';
      player.alive = true;
      player.x = 560;
      player.y = 300;
      player.angle = -0.5;
      player.spread = 6;
      player.sprite.visible = true;
      player.glow.visible = true;
      const spots = [
        ['chaser', 820, 140], ['chaser', 900, 220], ['weaver', 760, 90],
        ['splitter', 1010, 300], ['spitter', 1080, 150], ['weaver', 700, 180],
        ['chaser', 980, 380], ['mini', 860, 300], ['mini', 900, 330],
        ['splitter', 620, 110], ['chaser', 1120, 260], ['weaver', 480, 160],
        ['chaser', 300, 200], ['weaver', 180, 300],
      ];
      for (const [t, x, y] of spots) {
        const e = spawnEnemy(t, x, y);
        e.spawnT = 1;
      }
      for (let i = 0; i < 7; i++) {
        const a = -0.5 + (i - 3) * 0.07;
        const s = new Sprite(textures.bullet);
        s.anchor.set(0.5);
        s.rotation = a;
        s.tint = 0xffe66d;
        s.blendMode = 'add';
        const bx = 600 + Math.cos(a) * (60 + i * 42);
        const by = 280 + Math.sin(a) * (60 + i * 42);
        s.position.set(bx, by);
        layer.addChild(s);
        bullets.push({ x: bx, y: by, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, sprite: s, life: 1 });
      }
      fireEnemyOrb(1080, 150, Math.PI * 0.9);
      fireEnemyOrb(1080, 150, Math.PI * 1.05);
      fireEnemyOrb(1010, 300, -Math.PI * 0.6);
      burst(880, 200, 0xff4d6d, 18, 300, 6);
      burst(760, 90, 0x4cc9f0, 12, 220, 5);
      addRing(880, 200, 0xff4d6d, 110);
      addFloatText(880, 170, '+400', 0xffe66d, 20);
      addFloatText(760, 60, '+150', 0xf8f9fa, 16);
      const p = new Sprite(textures.powerups.rapid);
      p.anchor.set(0.5);
      p.position.set(420, 380);
      layer.addChild(p);
      const pg = makeGlow(textures, 0x4cc9f0, 70);
      pg.alpha = 0.6;
      pg.position.set(420, 380);
      layer.addChild(pg);
      powerups.push({ kind: 'rapid', x: 420, y: 380, vx: 0, vy: 26, sprite: p, glow: pg, life: 9, t: 0 });
    } else if (name === 'boss') {
      state.screen = 'play';
      state.score = 18200;
      state.lives = 3;
      state.wave = 5;
      state.kills = 121;
      state.comboChain = 5;
      state.comboTimer = 1.6;
      state.waveState = 'fighting';
      player.alive = true;
      player.x = 620;
      player.y = 360;
      player.angle = -1.2;
      player.rapid = 5;
      player.sprite.visible = true;
      player.glow.visible = true;
      const b = spawnEnemy('boss', 640, 210);
      b.spawnT = 1;
      b.hp = 62;
      spawnEnemy('mini', 520, 290).spawnT = 1;
      spawnEnemy('mini', 760, 290).spawnT = 1;
      spawnEnemy('chaser', 980, 320).spawnT = 1;
      for (let i = 0; i < 12; i++) {
        fireEnemyOrb(640, 210, (i / 12) * TAU + 0.3);
      }
      for (let i = 0; i < 4; i++) {
        const a = -1.2 + (i - 1.5) * 0.1;
        const s = new Sprite(textures.bullet);
        s.anchor.set(0.5);
        s.rotation = a;
        s.tint = 0xffe66d;
        s.blendMode = 'add';
        const bx = 620 + Math.cos(a) * (50 + i * 40);
        const by = 330 + Math.sin(a) * (50 + i * 40);
        s.position.set(bx, by);
        layer.addChild(s);
        bullets.push({ x: bx, y: by, vx: Math.cos(a) * 760, vy: Math.sin(a) * 760, sprite: s, life: 1 });
      }
      burst(640, 210, 0xff3d00, 24, 320, 7);
      addFloatText(800, 250, '+5000', 0xffe66d, 22);
    } else if (name === 'end') {
      state.screen = 'over';
      state.score = 24800;
      state.finalScore = 24800;
      state.best = 24800;
      state.lives = 0;
      state.wave = 6;
      state.kills = 142;
      state.shots = 612;
      state.hits = 431;
      state.over = true;
      player.alive = false;
      player.sprite.visible = false;
      player.glow.visible = false;
      const spots = [
        ['chaser', 200, 120], ['weaver', 1060, 110], ['splitter', 980, 340],
        ['spitter', 260, 350], ['chaser', 700, 90],
      ];
      for (const [t, x, y] of spots) {
        const e = spawnEnemy(t, x, y);
        e.spawnT = 1;
      }
      burst(640, 240, 0xffd166, 30, 320, 7);
      burst(500, 200, 0xff4d6d, 14, 240, 6);
      burst(780, 280, 0x4cc9f0, 14, 240, 6);
    }
  }

  return {
    state, player, events, layer, fx, enemies, bullets, ebullets, powerups,
    reset, startGame, step, demoStep, stepFx, startWave, comboMult, stageScene,
    burst, addRing, addFloatText,
    get boss() {
      return enemies.find((e) => e.boss) ?? null;
    },
    get foesLeft() {
      return enemies.length + state.spawnBudget;
    },
  };
}
