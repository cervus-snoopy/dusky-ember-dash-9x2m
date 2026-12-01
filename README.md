# EMBER DASH

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/cervus-snoopy/dusky-ember-dash-9x2m/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/cervus-snoopy/dusky-ember-dash-9x2m/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

EMBER DASH is a neon arena dash-shooter: pilot the last ember through endless
waves of the swarm. Move with WASD or the arrow keys, aim with the mouse, fire
with click or Space — and dash straight through enemies to smash them. Chain
kills for a combo multiplier up to x8, grab power-ups, and face the MAGMA MAW
boss every 5 waves. Three lives, one arena, no mercy.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` from any static server — the game loads nothing over
the network (PixiJS v8 is vendored under `game/vendor/`).

## Controls

- **WASD / Arrows** — move
- **Mouse** — aim
- **Click / Space** — fire
- **Shift / Right-click** — dash (briefly invincible, smashes enemies you pass through)
- **P / Esc** — pause
- **M** — mute

## The game

- **Enemies:** Emberling chasers, sine-weaving Weavers, Hex Splitters (split into
  3 Sparks), orb-spitting Spitters, and the MAGMA MAW boss every 5th wave with
  radial bullet bursts, aimed spreads and minion spawns.
- **Waves:** each wave spawns a bigger, faster budget of enemies; clearing a wave
  pays a bonus and the next wave starts.
- **Power-ups:** Spread Shot, Rapid Fire, Shield, Magnet, Nova Bomb.
- **Scoring:** kills pay their value times the combo multiplier (chain kills
  within 2.5 s to raise it, up to x8); wave-clear and power-up bonuses on top.
  The best score is kept in local storage.
- **HUD:** score at the top, lives in the top-left corner, wave number top-right,
  combo meter under the score, boss health bar, dash cooldown and active
  power-up timers at the bottom. Game over shows the final score with wave,
  kills and accuracy.

## Layout

- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to the output
  dir and writes `dossier.json` (see `vendor/makefun-game.ts`, copied from the
  make.fun kit unchanged).
- `game/` — the playable game as static files: `index.html`, `src/*.js`,
  `vendor/pixi.min.mjs`.
- `screenshots/` — real renders of the game: gameplay (cover), title screen,
  boss fight, game over.
- `serve.ts` — a tiny static server for local play-testing.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3bzndvs8&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
