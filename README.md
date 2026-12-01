# makefun-survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/lacolavietnam/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/lacolavietnam/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Mosslight Hollow** — a 2D survival game for one player, a fully offline static web app (vanilla HTML/CSS/JS on a canvas, no libraries, no network). You wake in a mossy hollow with one promise: **endure seven nights and the hollow lets you walk out.** By day you cross five wild grounds — the meadow heart, the dark pinewood, the grey boulderfield, the pond mire and the glowcap grove — chopping pines, cracking boulders, picking mossberries, cutting flax and gathering glowcaps. By dusk you spend it all: a campfire whose light is a wall, torches, a stone fence the pack cannot pass, a shelter, a spear, a stone axe, snares for rabbits. Cook berry-and-glowcap stew at the fire, eat to keep hunger from eating your health, and hold the light while the wolves circle — on later nights the black Ashmane leads them, faster and braver than the pack. Rain, fireflies, grove wisps, drifting cloud shadows and a seven-pip night dial keep the goal on screen. Procedural canvas art throughout, and WebAudio sound synthesised in code. The `main.ts` hand-in program copies `game/` and `screenshots/` to `/output` and writes the judge's `dossier.json` with the vendored make.fun library.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser and press Space to survive
# hand the entry in locally with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **WASD / arrows** — walk the hollow (the pond is a wall; slide along its shore).
- **E (hold)** — work the nearest node: pines give wood, boulders stone, bushes mossberries, flax fiber, glowcap clusters mushrooms.
- **Mouse click** — strike: fists, or the spear once crafted (longer reach, double damage).
- **B** — build & craft menu, then **1–7**: campfire (5 wood, 3 stone), torch (2 wood, 1 fiber), stone fence (3 stone), shelter (8 wood, 4 stone), spear (3 wood, 2 stone, 1 fiber), stone axe (2 wood, 3 stone — works nodes in half the hits), snare trap (1 wood, 2 fiber — catches rabbits for meat).
- **F** — cook at a lit campfire: 1 mossberry + 1 glowcap → 1 hearth stew, the best meal in the hollow.
- **Q** — eat your richest food. **P / Esc** — pause.

One day lasts 3 minutes: daylight for gathering, dusk as the warning, night when the pack hunts. Firelight keeps wolves at bay and slowly mends you; a shelter's lee does the same; hunger drains health when it runs dry. Each night the pack is larger and quicker, and the Ashmane comes on nights 2, 4 and 6. Survive to the dawn of the eighth day to win — the best run is saved in your browser.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
