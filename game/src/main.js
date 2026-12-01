// Mosslight Hollow — the boot and the heartbeat. Input is read every frame,
// the world advances in fixed 1/60 s steps, the renderer paints the world and
// the HUD frames it. Five screens: title, play, paused, fallen, walked-out
// (or rescued). The run is saved at every dawn and offered back on the title
// screen as Continue; the seed of the hollow travels with the save.
//
// ?seed=N fixes the hollow's layout. ?shot=cover|quest|night|base (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for the screenshot tool.
import { BEST_KEY, GROWL_DISTANCE, GROWL_EVERY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_BEACON_LIT, EVENT_BITE, EVENT_BUILD, EVENT_COOK, EVENT_DAY,
  EVENT_DRINK, EVENT_EAT, EVENT_GATHER, EVENT_HIT, EVENT_HOWL, EVENT_OVER,
  EVENT_QUEST, EVENT_RAM, EVENT_SWING, EVENT_THUNDER, EVENT_WIN, EVENT_WOLF_DOWN,
  playerNearFire,
} from './world.js';
import {
  ACTION_BUILD_MENU, ACTION_CONFIRM, ACTION_CONTINUE, ACTION_COOK, ACTION_DRINK,
  ACTION_EAT, ACTION_PAUSE, createInput,
} from './input.js';
import { BUILD_BOOK } from './crafting.js';
import { createAudio } from './audio.js';
import { distanceBetween } from './creatures.js';
import { createRenderer } from './render.js';
import {
  createHud, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON,
} from './hud.js';
import { stageShot } from './shots.js';
import { clearRun, loadRun, restoreRun, saveRun } from './save.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let world = createWorld(createRandom(seed));
let runSeed = seed; // a continued run keeps the seed its hollow grew from
const renderer = createRenderer(canvas);
const hud = createHud(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows refuse storage: the best then lasts the visit only.
  }
}

/** What the title screen needs to offer Continue: the saved day and errands. */
function saveInfo() {
  const data = loadRun();
  if (!data) return null;
  return { day: data.day, step: data.quest?.stepIndex ?? 0 };
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state);
    hud.draw(world.state, scene.screen, scene.best, scene.buildMenuOpen, playerNearFire(world.state));
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let buildMenuOpen = false;
  let accumulator = 0;
  let last = performance.now();
  let growlTimer = 0;
  let thunderWasUp = false;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    buildMenuOpen = false;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dark; raise the beacon or endure seven nights.');
  }

  function continueGame() {
    const data = loadRun();
    if (!data) return;
    // The saved hollow grew from its own seed: regrow it, then pour the run in.
    runSeed = data.seed;
    world = createWorld(createRandom(data.seed));
    restoreRun(world, data);
    accumulator = 0;
    buildMenuOpen = false;
    screen = SCREEN_PLAY;
    announce(`Continuing on day ${world.state.day}. The hollow remembers your camp.`);
  }

  function finishRun(wonGame) {
    screen = wonGame ? SCREEN_WON : SCREEN_OVER;
    clearRun(); // the run is over; the next wake starts from bare moss
    const nights = world.state.stats.nightsSurvived;
    if (nights > best) {
      best = nights;
      saveBest(best);
    }
    announce(wonGame
      ? (world.state.quest.rescued
        ? 'The beacon held through the night. Rescued at dawn!'
        : 'You endured seven nights and walked out of the hollow.')
      : `The hollow claims another. You endured ${nights} nights.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_HIT) audio.hit();
    else if (events & EVENT_SWING) audio.swing();
    if (events & EVENT_BITE) audio.hurt();
    if (events & EVENT_RAM) audio.squeal();
    if (events & EVENT_WOLF_DOWN) audio.growl();
    if (events & EVENT_BUILD) audio.build();
    if (events & EVENT_COOK) audio.cook();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_DRINK) audio.drink();
    if (events & EVENT_QUEST) audio.quest();
    if (events & EVENT_BEACON_LIT) audio.beacon();
    if (events & EVENT_THUNDER) audio.thunder();
    if (events & EVENT_DAY) {
      audio.daybreak();
      // Dawn writes the run down, so a closed tab loses at most one night.
      if (screen === SCREEN_PLAY) saveRun(world.state, runSeed);
    }
    if (events & EVENT_HOWL) audio.howl();
    if (events & EVENT_WIN) {
      audio.victory();
      finishRun(true);
    }
    if (events & EVENT_OVER) finishRun(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    audio.unlock();
    if (actions & ACTION_CONTINUE && screen === SCREEN_TITLE) continueGame();
    else if (actions & ACTION_CONFIRM && screen !== SCREEN_PLAY && screen !== SCREEN_PAUSED) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      if (buildMenuOpen) buildMenuOpen = false;
      else {
        screen = SCREEN_PAUSED;
        saveRun(world.state, runSeed); // pausing writes the run down too
        announce('Paused. Your camp is saved.');
      }
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_BUILD_MENU && screen === SCREEN_PLAY) buildMenuOpen = !buildMenuOpen;
    if (actions & ACTION_EAT && screen === SCREEN_PLAY) handleEvents(world.step(0, { eat: true }));
    if (actions & ACTION_COOK && screen === SCREEN_PLAY) handleEvents(world.step(0, { cook: true }));
    if (actions & ACTION_DRINK && screen === SCREEN_PLAY) handleEvents(world.step(0, { drink: true }));
    const choice = input.takeChoice();
    if (choice > 0 && buildMenuOpen && screen === SCREEN_PLAY) {
      const entry = BUILD_BOOK[choice - 1];
      if (entry) {
        handleEvents(world.step(0, { build: entry.id }));
        buildMenuOpen = false;
      }
    }
  }

  function nearestWolf() {
    const p = world.state.player;
    let bestDist = Infinity;
    for (const wolf of world.state.wolves) {
      if (wolf.dead) continue;
      bestDist = Math.min(bestDist, distanceBetween(wolf.x, wolf.y, p.x, p.y));
    }
    return bestDist;
  }

  function stepWorld() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, {});
      if (world.state.over) world.reset(); // the backdrop hollow never stays dead
      return;
    }
    const dir = input.direction();
    const click = input.takeClick();
    const pointer = input.pointer();
    const events = world.step(STEP, {
      mx: dir.x,
      my: dir.y,
      work: input.working(),
      strike: click !== null,
      strikeX: click ? click.x + renderer.camera.x : undefined,
      strikeY: click ? click.y + renderer.camera.y : undefined,
    });
    void pointer;
    handleEvents(events);
    growlTimer -= STEP;
    if (nearestWolf() < GROWL_DISTANCE && growlTimer <= 0) {
      growlTimer = GROWL_EVERY;
      audio.growl();
    }
    // Thunder answers the flash a beat later, the way real storms do.
    const lightningUp = world.state.lightning > 0.6;
    if (lightningUp && !thunderWasUp) handleEvents(EVENT_THUNDER);
    thunderWasUp = lightningUp;
    const tod = world.state.timeOfDay;
    audio.setDrone(tod >= 0.667 ? 1 : tod >= 0.55 ? 0.4 : 0);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        stepWorld();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state);
    hud.draw(world.state, screen, best, buildMenuOpen, playerNearFire(world.state), screen === SCREEN_TITLE ? saveInfo() : null);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      saveRun(world.state, runSeed);
      announce('Paused. Your camp is saved.');
    }
  });

  announce('Mosslight Hollow. Press Space to wake in the hollow, or C to continue a saved run.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
