# VEILWARDEN — Echoes of the Void

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/hioraeriska/space-exploration-game-v6/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/hioraeriska/space-exploration-game-v6/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

An original space exploration game for the make.fun bounty
**“Make the best space exploration game”**
(`best-space-exploration-game-20261204-1200`).

Command the mothership **Wayfinder** and her survey skiff **Kite** across
twelve systems of the living Veil Nebula. Sixty days, one tank of fuel,
and a signal no one can explain: six **echo signals** drift hidden
between the systems. Scan the dark to reveal them, fly the Kite close,
and decode them to learn what the signal is — before the window closes.

## The game in one paragraph

Plot courses on a star chart where every burn costs shared fuel and days.
Scan with the **Echo Scanner** to reveal systems and hidden echo signals.
Survey planets with the skiff to chart them and bring home named
discoveries — eighteen of them, from common Ashglass Nodules to the
legendary Heartstone of the Veil — each with a rarity and a reward.
Bank relics to buy eight ship upgrades (wider scans, longer tethers,
cheaper burns, storm plating). Fuel vents refill the tanks, relic caches
pay the charts, storm cells burn fuel and days. Chart all twelve systems
and decode the echoes to reach the Heart of the Veil.

## How to play

| Input | Does |
| --- | --- |
| Click | Set course for the selected vessel (or click an echo to decode it) |
| WASD / arrows | Thrust the selected vessel directly |
| 1 / 2 | Pilot the Wayfinder / the Kite |
| Space | Echo Scanner pulse — reveals systems and echo signals in range |
| E | Survey the nearest unsurveyed planet beside the Kite |
| Q | Decode the nearest revealed echo (costs fuel, pays a relic) |
| U | Ship upgrades panel (buy with relics) |
| P / Esc | Pause |
| R | Restart the expedition |
| M | Mute |
| C (title) | Continue the last saved expedition |

Progress auto-saves to local storage after every chart, decode and
purchase. The game runs from static files in desktop Chrome, offline,
with no network requests and no build step.

## Verified numbers

- 12 systems, 8 planet kinds, 6 hidden echo signals, 18 named discoveries, 8 upgrades.
- Screenshots are real renders of the game's own code (`?shot=start|play|survey|end`, seed 1, fixed clock).
- `main.ts` copies `game/` + `screenshots/` to `/output` and builds `dossier.json` with the vendored kit library.

## Files

- `main.ts` — the hand-in (mkdir + copy + buildDossier, never deletes the output dir)
- `game/index.html`, `game/style.css`
- `game/src/rng.js` — seeded random (mulberry32)
- `game/src/world.js` — the Veil Nebula: systems, planets, echo placement
- `game/src/ships.js` — Wayfinder + Kite: thrust, drift, tether, costs
- `game/src/echo.js` — echo signals, discovery catalogue, upgrades catalogue
- `game/src/scan.js` — scanning, surveying, echo decoding, log, end checks
- `game/src/render.js` — everything drawn: nebula, ships, HUD, panels
- `game/src/audio.js` — synthesized Web Audio cues, no files
- `game/src/shots.js` — deterministic screenshot states
- `game/src/main.js` — bootstrap, input, loop, save/load
- `vendor/makefun-game.ts` — the kit's dossier builder, unchanged
- `LICENSE` — MIT
