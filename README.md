# makefun-survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/lacolavietnam/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/lacolavietnam/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Mosslight Hollow** — a 2D survival game for one player, written as a fully offline static web app (vanilla HTML/CSS/JS on a canvas, no libraries, no network). You wake in a mossy hollow at dawn: chop pines for wood, crack stones, pick mossberries to eat, and raise a campfire before dusk — because when night falls the wolves come out, and only firelight keeps them at bay. A full day-night cycle drives the danger: daylight is for gathering and building, dusk is the warning, night is the hunt. Build torches, a shelter and a spear; eat to keep hunger from eating your health; survive as many nights as you can. Procedural canvas art, fireflies and rain, and WebAudio sounds synthesised in code. The `main.ts` hand-in program copies `game/` and `screenshots/` to `/output` and writes the judge's `dossier.json` with the vendored make.fun library.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser and press Space to survive
# hand the entry in locally with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **WASD / arrows** — walk the hollow. **Mouse click** — swing your spear (or fist).
- **E (hold)** — gather: chop pines for wood, crack stones, pick mossberries.
- **Q** — eat a mossberry (+25 food, +5 health).
- **B** — build & craft menu: campfire (5 wood, 3 stone), torch (2 wood), shelter (8 wood, 4 stone), spear (3 wood, 2 stone). Press 1–4 to place.
- **P / Esc** — pause.

One day lasts 3 minutes: daylight for gathering, dusk as the warning, night when wolves hunt. Firelight keeps wolves at bay and slowly heals you; hunger drains your health when it hits zero. Survive as many nights as you can — the best run is saved in your browser.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
