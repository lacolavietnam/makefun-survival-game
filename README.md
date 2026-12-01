# makefun-survival-game

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/lacolavietnam/makefun-survival-game/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/lacolavietnam/makefun-survival-game/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Mosslight Hollow** — a 2D survival game for one player, a fully offline static web app (vanilla HTML/CSS/JS on a canvas, no libraries, no network). You wake in a mossy hollow with **two ways out**: endure **seven nights** and walk out at dawn — or complete the four-errand quest chain printed on screen: make a home, gather **sparkshards** from the pale crystals of the stone country, raise the **Signal Beacon**, light it at dusk and hold one burning night while its beam sweeps the sky and the whole pack comes to see it. Survive that night and the rescue arrives at dawn.

Four needs run your body: **health, hunger, thirst and warmth**, each with its own bar. Drink at the pond in the mire (R), eat mossberries, glowcaps, rabbit meat and hearth stew (Q), and thaw by the fire — rain soaks the warmth out of you, fog closes the world in, and storms break overhead with lightning and thunder. By day you cross five wild grounds — the meadow heart, the dark pinewood, the grey boulderfield, the pond mire and the glowcap grove — chopping pines, cracking boulders, picking berries, cutting flax, gathering glowcaps and mining sparkshard crystals. By dusk you spend it all: a campfire whose light is a wall, torches, a stone fence the pack cannot pass, a shelter, a spear, a stone axe, snares for rabbits — and the beacon itself. By day the tusked **Thornback boar** owns the stone country and charges anyone who strays close; by night the wolves circle the light, and on later nights the black **Ashmane** leads them, faster and braver than the pack.

Your run is **saved at every dawn** (and whenever you pause): the title screen offers *Continue* and gives your camp back — seed, structures, pack, quest and all. Procedural canvas art throughout: day/night colour grading, firelight with holes of dark, drifting fog, heel-dust, embers and golden quest sparks; WebAudio sound synthesised in code, from the hatchet's knock to the beacon's flare and far thunder. The `main.ts` hand-in program copies `game/` and `screenshots/` to `/output` and writes the judge's `dossier.json` with the vendored make.fun library.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser and press Space to survive
# hand the entry in locally with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How to play

- **WASD / arrows** — walk the hollow (the pond is a wall; slide along its shore).
- **E (hold)** — work the nearest node: pines give wood, boulders stone, bushes mossberries, flax fiber, glowcap clusters mushrooms, crystals sparkshards.
- **Mouse click** — strike: fists, or the spear once crafted (longer reach, double damage). Mind the Thornback's wind-up — sidestep the charge.
- **B** — build & craft menu, then **1–8**: campfire (5 wood, 3 stone), torch (2 wood, 1 fiber), stone fence (3 stone), shelter (8 wood, 4 stone), spear (3 wood, 2 stone, 1 fiber), stone axe (2 wood, 3 stone — works nodes in half the hits), snare trap (1 wood, 2 fiber — catches rabbits for meat), **Signal Beacon (10 wood, 8 stone, 5 sparkshards — the way out)**.
- **F** — cook at a lit campfire: 1 mossberry + 1 glowcap → 1 hearth stew, the best meal in the hollow. Beside an unlit beacon at dusk, **F** lights the signal instead.
- **Q** — eat your richest food. **R** — drink at the pond's shore. **P / Esc** — pause (your camp is saved). **C** on the title screen — continue a saved run.

One day lasts 3 minutes: daylight for gathering, dusk as the warning, night when the pack hunts. Firelight keeps wolves at bay and slowly mends and warms you; a shelter's lee does the same; hunger, thirst and cold each drain health when they run dry. Each night the pack is larger and quicker, and the Ashmane comes on nights 2, 4 and 6. A lit beacon draws an even bigger pack — that is the bargain of the signal night. Win by rescue at the dawn after a held signal night, or by surviving to the dawn of the eighth day.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
