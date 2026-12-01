// Rendering: starfield background, HUD, banners and screen overlays.
// The world owns the entities; this module owns everything drawn on top.
import { Container, FillGradient, Graphics, Sprite, Text } from 'pixi.js';
import { PALETTE } from './config.js';

const TITLE_FONT = 'Arial Black, Arial, sans-serif';
const BODY_FONT = 'Arial, sans-serif';

function label(text, size, color, x, y, anchorX = 0) {
  const t = new Text({
    text,
    style: { fontFamily: BODY_FONT, fontSize: size, fontWeight: 'bold', fill: color },
  });
  t.anchor.set(anchorX, 0);
  t.position.set(x, y);
  return t;
}

function bigLabel(text, size, color, x, y) {
  const t = new Text({
    text,
    style: {
      fontFamily: TITLE_FONT, fontSize: size, fontWeight: '900', fill: color,
      stroke: { color: 0x0a0d24, width: 6 }, dropShadow: { color: 0x000000, alpha: 0.6, blur: 6, distance: 3 },
    },
  });
  t.anchor.set(0.5, 0);
  t.position.set(x, y);
  return t;
}

export function createBackground(app, textures, random) {
  const layer = new Container();
  const gradient = new Graphics();
  layer.addChild(gradient);

  const nebulae = [];
  const nebDefs = [
    { color: PALETTE.nebulaEmber, x: 0.16, y: 0.24, size: 640, alpha: 0.22 },
    { color: PALETTE.nebulaTeal, x: 0.84, y: 0.68, size: 720, alpha: 0.2 },
    { color: 0x7b2fbe, x: 0.62, y: 0.12, size: 520, alpha: 0.16 },
    { color: PALETTE.nebulaEmber, x: 0.9, y: 0.3, size: 420, alpha: 0.14 },
  ];
  for (const d of nebDefs) {
    const s = new Sprite(textures.glow);
    s.anchor.set(0.5);
    s.tint = d.color;
    s.width = d.size;
    s.height = d.size;
    s.alpha = d.alpha;
    s.blendMode = 'add';
    layer.addChild(s);
    nebulae.push({ s, fx: d.x, fy: d.y, phase: random() * 6.28 });
  }

  const stars = [];
  for (let i = 0; i < 110; i++) {
    const s = new Sprite(textures.star);
    s.anchor.set(0.5);
    const near = i < 40;
    const sz = near ? 3 + random() * 3 : 1.5 + random() * 2;
    s.width = sz;
    s.height = sz;
    s.alpha = 0.3 + random() * 0.6;
    layer.addChild(s);
    stars.push({ s, fx: random(), fy: random(), base: s.alpha, speed: 0.5 + random() * 2, phase: random() * 6.28, drift: near ? 14 : 6 });
  }

  const frame = new Graphics();
  layer.addChild(frame);
  app.stage.addChildAt(layer, 0);

  let time = 0;
  function layout(w, h) {
    const grad = new FillGradient({
      start: { x: 0, y: 0 },
      end: { x: 0, y: h },
      textureSpace: 'global',
      colorStops: [
        { offset: 0, color: PALETTE.bgTop },
        { offset: 0.55, color: 0x120e28 },
        { offset: 1, color: PALETTE.bgBottom },
      ],
    });
    gradient.clear();
    gradient.rect(0, 0, w, h).fill(grad);
    for (const n of nebulae) n.s.position.set(n.fx * w, n.fy * h);
    for (const st of stars) st.s.position.set(st.fx * w, st.fy * h);
    frame.clear();
    frame.rect(6, 6, w - 12, h - 12).stroke({ width: 2, color: 0xffffff, alpha: 0.1 });
  }

  function update(dt) {
    time += dt;
    for (const n of nebulae) {
      n.s.x += Math.sin(time * 0.08 + n.phase) * 0.06;
      n.s.y += Math.cos(time * 0.06 + n.phase) * 0.05;
    }
    for (const st of stars) {
      st.s.x -= st.drift * dt;
      if (st.s.x < -4) st.s.x += app.screen.width + 8;
      st.s.alpha = st.base * (0.72 + 0.28 * Math.sin(time * st.speed + st.phase));
    }
  }

  layout(app.screen.width, app.screen.height);
  return { layer, layout, update };
}

export function createHud(app, world, textures) {
  const hud = new Container();
  app.stage.addChild(hud);

  // ---- top-left: lives
  const livesLabel = label('LIVES', 13, PALETTE.dim, 20, 12);
  hud.addChild(livesLabel);
  const lifeIcons = [];
  for (let i = 0; i < 5; i++) {
    const s = new Sprite(textures.ship);
    s.anchor.set(0.5);
    s.scale.set(0.42);
    s.rotation = -Math.PI / 2;
    s.position.set(34 + i * 30, 50);
    hud.addChild(s);
    lifeIcons.push(s);
  }

  // ---- top-center: score
  const scoreLabel = label('SCORE', 13, PALETTE.dim, 0, 10);
  scoreLabel.anchor.set(0.5, 0);
  hud.addChild(scoreLabel);
  const scoreText = bigLabel('0', 36, 0xffffff, 0, 26);
  hud.addChild(scoreText);
  const bestText = label('BEST 0', 13, PALETTE.amber, 0, 68);
  bestText.anchor.set(0.5, 0);
  hud.addChild(bestText);
  const comboText = bigLabel('', 20, 0xffe66d, 0, 88);
  hud.addChild(comboText);
  const comboBar = new Graphics();
  hud.addChild(comboBar);

  // ---- top-right: wave
  const waveLabel = label('WAVE', 13, PALETTE.dim, 0, 12);
  waveLabel.anchor.set(1, 0);
  hud.addChild(waveLabel);
  const waveText = bigLabel('01', 36, 0xffffff, 0, 26);
  hud.addChild(waveText);
  const foesText = label('FOES 0', 13, PALETTE.dim, 0, 68);
  foesText.anchor.set(1, 0);
  hud.addChild(foesText);

  // ---- boss bar
  const bossBox = new Container();
  const bossLabel = label('MAGMA MAW', 13, 0xff8a5c, 0, 0);
  bossLabel.anchor.set(0.5, 0);
  const bossBarBg = new Graphics();
  const bossBarFg = new Graphics();
  bossBox.addChild(bossLabel, bossBarBg, bossBarFg);
  bossBox.visible = false;
  hud.addChild(bossBox);

  // ---- bottom-left: dash + weapons
  const dashLabel = label('DASH  [SHIFT / RIGHT-CLICK]', 12, PALETTE.dim, 20, 0);
  hud.addChild(dashLabel);
  const dashBarBg = new Graphics();
  const dashBarFg = new Graphics();
  hud.addChild(dashBarBg, dashBarFg);
  const weaponText = label('', 13, 0x7bf1a8, 20, 0);
  hud.addChild(weaponText);

  // ---- bottom-right: hint
  const hint = label('WASD / ARROWS MOVE  ·  MOUSE AIM  ·  CLICK / SPACE FIRE  ·  SHIFT DASH  ·  P PAUSE  ·  M MUTE', 11, PALETTE.dim, 0, 0);
  hint.anchor.set(1, 0);
  hint.alpha = 0.75;
  hud.addChild(hint);

  // ---- center banner
  const banner = new Container();
  const bannerMain = bigLabel('', 54, 0xffd166, 0, 0);
  const bannerSub = label('', 16, 0xf8f9fa, 0, 62);
  bannerSub.anchor.set(0.5, 0);
  banner.addChild(bannerMain, bannerSub);
  banner.visible = false;
  hud.addChild(banner);
  let bannerT = 0;
  let bannerDur = 0;

  // ---- overlays
  function makeOverlay() {
    const c = new Container();
    const dim = new Graphics();
    c.addChild(dim);
    c.visible = false;
    hud.addChild(c);
    return { c, dim };
  }
  const titleOv = makeOverlay();
  const pauseOv = makeOverlay();
  const overOv = makeOverlay();

  const titleText = bigLabel('EMBER DASH', 88, 0xffd166, 0, 0);
  const titleTag = label('DASH THROUGH THE SWARM', 20, 0x4cc9f0, 0, 0);
  titleTag.anchor.set(0.5, 0);
  const titleControls = new Text({
    text: 'WASD / ARROWS — MOVE      MOUSE — AIM\nCLICK / SPACE — FIRE      SHIFT / RIGHT-CLICK — DASH (INVINCIBLE)\nDASH THROUGH ENEMIES TO SMASH THEM  ·  GRAB POWER-UPS  ·  SURVIVE THE WAVES\nBOSS EVERY 5 WAVES  ·  CHAIN KILLS FOR COMBO MULTIPLIER UP TO x8',
    style: { fontFamily: BODY_FONT, fontSize: 16, fill: 0xf8f9fa, align: 'center', lineHeight: 26 },
  });
  titleControls.anchor.set(0.5, 0);
  const titleBest = label('', 16, PALETTE.amber, 0, 0);
  titleBest.anchor.set(0.5, 0);
  const titlePlay = bigLabel('CLICK OR PRESS ENTER TO PLAY', 24, 0xffffff, 0, 0);
  const titleFoot = label('A NEON ARENA SHOOTER  ·  BUILT FOR MAKE.FUN', 11, PALETTE.dim, 0, 0);
  titleFoot.anchor.set(0.5, 0);
  titleOv.c.addChild(titleText, titleTag, titleControls, titleBest, titlePlay, titleFoot);

  const pauseText = bigLabel('PAUSED', 64, 0xffffff, 0, 0);
  const pauseSub = label('PRESS P TO RESUME', 16, PALETTE.dim, 0, 0);
  pauseSub.anchor.set(0.5, 0);
  pauseOv.c.addChild(pauseText, pauseSub);

  const overText = bigLabel('GAME OVER', 72, 0xff4d6d, 0, 0);
  const overScoreLabel = label('FINAL SCORE', 15, PALETTE.dim, 0, 0);
  overScoreLabel.anchor.set(0.5, 0);
  const overScore = bigLabel('0', 64, 0xffffff, 0, 0);
  const overStats = label('', 16, 0xf8f9fa, 0, 0);
  overStats.anchor.set(0.5, 0);
  const overBest = label('', 16, PALETTE.amber, 0, 0);
  overBest.anchor.set(0.5, 0);
  const overRetry = bigLabel('PRESS ENTER — PLAY AGAIN', 22, 0xffffff, 0, 0);
  overOv.c.addChild(overText, overScoreLabel, overScore, overStats, overBest, overRetry);

  let blinkT = 0;
  const cache = {};

  function setText(obj, key, value) {
    if (cache[key] !== value) {
      cache[key] = value;
      obj.text = value;
    }
  }

  function showBanner(main, sub, dur = 1.6) {
    bannerMain.text = main;
    bannerSub.text = sub;
    bannerT = 0;
    bannerDur = dur;
    banner.visible = true;
  }

  function showOverlay(which) {
    titleOv.c.visible = which === 'title';
    pauseOv.c.visible = which === 'pause';
    overOv.c.visible = which === 'over';
  }

  function layout(w, h) {
    const cx = w / 2;
    scoreLabel.position.set(cx, 10);
    scoreText.position.set(cx, 26);
    bestText.position.set(cx, 68);
    comboText.position.set(cx, 88);
    waveLabel.position.set(w - 20, 12);
    waveText.position.set(w - 20, 26);
    foesText.position.set(w - 20, 68);
    bossBox.position.set(cx, 130);
    bossLabel.position.set(0, 0);
    bossBarBg.clear();
    bossBarBg.rect(-210, 20, 420, 10).fill({ color: 0xffffff, alpha: 0.18 });
    dashLabel.position.set(20, h - 36);
    dashBarBg.clear();
    dashBarBg.rect(20, h - 18, 130, 8).fill({ color: 0xffffff, alpha: 0.18 });
    weaponText.position.set(20, h - 58);
    hint.position.set(w - 20, h - 24);
    banner.position.set(cx, h * 0.34);
    bannerMain.position.set(0, 0);
    bannerSub.position.set(0, 62);
    for (const ov of [titleOv, pauseOv, overOv]) {
      ov.dim.clear();
      ov.dim.rect(0, 0, w, h).fill({ color: 0x05060f, alpha: 0.62 });
    }
    titleText.position.set(cx, h * 0.12);
    titleTag.position.set(cx, h * 0.12 + 96);
    titleControls.position.set(cx, h * 0.42);
    titleBest.position.set(cx, h * 0.42 + 108);
    titlePlay.position.set(cx, h * 0.42 + 138);
    titleFoot.position.set(cx, h - 28);
    pauseText.position.set(cx, h * 0.36);
    pauseSub.position.set(cx, h * 0.36 + 84);
    overText.position.set(cx, h * 0.1);
    overScoreLabel.position.set(cx, h * 0.1 + 84);
    overScore.position.set(cx, h * 0.1 + 104);
    overStats.position.set(cx, h * 0.1 + 178);
    overBest.position.set(cx, h * 0.1 + 208);
    overRetry.position.set(cx, h * 0.1 + 246);
  }

  function update(dt) {
    const st = world.state;
    const p = world.player;
    blinkT += dt;
    // The game-over overlay carries the final score itself: hide the HUD score block.
    const showScore = st.screen !== 'over';
    scoreLabel.visible = showScore;
    scoreText.visible = showScore;
    bestText.visible = showScore;
    setText(scoreText, 'score', st.score.toLocaleString('en-US'));
    setText(bestText, 'best', `BEST ${Math.max(st.best, st.score).toLocaleString('en-US')}`);
    // No wave yet on the title screen: hide the wave block instead of showing '--'.
    const showWave = st.screen !== 'title';
    waveLabel.visible = showWave;
    waveText.visible = showWave;
    foesText.visible = showWave;
    setText(waveText, 'wave', st.wave > 0 ? String(st.wave).padStart(2, '0') : '--');
    setText(foesText, 'foes', `FOES ${world.foesLeft}`);
    for (let i = 0; i < lifeIcons.length; i++) {
      lifeIcons[i].visible = i < st.lives;
    }
    const mult = world.comboMult();
    if (st.comboChain >= 4 && st.comboTimer > 0) {
      setText(comboText, 'combo', `COMBO x${mult}`);
      comboText.visible = true;
      comboBar.visible = true;
      comboBar.clear();
      const bw = 150;
      const bx = app.screen.width / 2 - bw / 2;
      comboBar.rect(bx, 116, bw, 5).fill({ color: 0xffffff, alpha: 0.2 });
      comboBar.rect(bx, 116, bw * (st.comboTimer / 2.5), 5).fill(0xffe66d);
    } else {
      comboText.visible = false;
      comboBar.visible = false;
    }
    const boss = world.boss;
    if (boss) {
      bossBox.visible = true;
      bossBarFg.clear();
      const frac = Math.max(0, boss.hp / boss.maxHp);
      bossBarFg.rect(-210, 20, 420 * frac, 10).fill(0xff3d00);
    } else {
      bossBox.visible = false;
    }
    // Dash bar.
    const dashFrac = p.dashCooldown <= 0 ? 1 : 1 - p.dashCooldown / 1.5;
    dashBarFg.clear();
    dashBarFg.rect(20, app.screen.height - 18, 130 * dashFrac, 8).fill(dashFrac >= 1 ? 0xffb703 : 0x7bf1a8);
    const chips = [];
    if (p.spread > 0) chips.push(`SPREAD ${Math.ceil(p.spread)}s`);
    if (p.rapid > 0) chips.push(`RAPID ${Math.ceil(p.rapid)}s`);
    if (p.shield > 0) chips.push(`SHIELD ${Math.ceil(p.shield)}s`);
    if (p.magnet > 0) chips.push(`MAGNET ${Math.ceil(p.magnet)}s`);
    setText(weaponText, 'weapons', chips.join('   '));
    // Banner animation.
    if (banner.visible) {
      bannerT += dt;
      const k = bannerT / bannerDur;
      if (k >= 1) {
        banner.visible = false;
      } else {
        const pop = k < 0.15 ? 0.7 + (k / 0.15) * 0.3 : 1;
        banner.scale.set(pop);
        banner.alpha = k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1;
      }
    }
    // Blink prompts.
    const blink = 0.55 + 0.45 * Math.sin(blinkT * 5);
    titlePlay.alpha = blink;
    overRetry.alpha = blink;
    // Title best line.
    setText(titleBest, 'titleBest', st.best > 0 ? `BEST SCORE  ${st.best.toLocaleString('en-US')}` : 'NO GAMES PLAYED YET — SET THE FIRST SCORE');
    // Game-over numbers.
    if (st.screen === 'over') {
      setText(overScore, 'overScore', st.finalScore.toLocaleString('en-US'));
      const acc = st.shots > 0 ? Math.round((st.hits / st.shots) * 100) : 0;
      setText(overStats, 'overStats', `WAVE ${st.wave}  ·  KILLS ${st.kills}  ·  ACCURACY ${acc}%`);
      setText(overBest, 'overBest', `BEST  ${st.best.toLocaleString('en-US')}${st.finalScore >= st.best && st.finalScore > 0 ? '  ·  NEW BEST!' : ''}`);
    }
  }

  layout(app.screen.width, app.screen.height);
  return { hud, layout, update, showBanner, showOverlay };
}
