// Mosslight Hollow — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the hollow's layout. ?shot=day|gather|night|base (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, GROWL_DISTANCE, GROWL_INTERVAL, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_DAY, EVENT_GATHER, EVENT_HIT, EVENT_OVER, EVENT_SWING, EVENT_WOLF_DOWN } from './world.js';
import { ACTION_BUILD_MENU, ACTION_CONFIRM, ACTION_EAT, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { nearestWolfDistance } from './threats.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
const BUILD_KEYS = ['campfire', 'torch', 'shelter', 'spear'];

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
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
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, false);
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

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    buildMenuOpen = false;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood and stone before dark.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const days = world.state.stats.daysSurvived;
    if (days > best) {
      best = days;
      saveBest(best);
    }
    announce(`The hollow claims another. You survived ${days} nights.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) audio.pluck();
    if (events & EVENT_HIT) audio.hit();
    else if (events & EVENT_SWING) audio.whoosh();
    if (events & EVENT_WOLF_DOWN) audio.growl();
    if (events & EVENT_DAY) audio.daybreak();
    if (events & EVENT_OVER) endGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    audio.unlock();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      if (buildMenuOpen) buildMenuOpen = false;
      else {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    if (actions & ACTION_BUILD_MENU && screen === SCREEN_PLAY) {
      buildMenuOpen = !buildMenuOpen;
    }
    if (actions & ACTION_EAT && screen === SCREEN_PLAY) {
      const events = world.step(0, { eat: true }, false);
      handleEvents(events);
      audio.eat();
    }
    const choice = input.takeBuildChoice();
    if (choice > 0 && buildMenuOpen && screen === SCREEN_PLAY) {
      const type = BUILD_KEYS[choice - 1];
      const events = world.step(0, { build: type }, false);
      if (events) audio.build();
      handleEvents(events);
      buildMenuOpen = false;
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, {}, true);
      return;
    }
    const dir = input.direction();
    const click = input.takeClick();
    const events = world.step(STEP, {
      mx: dir.x,
      my: dir.y,
      gather: input.gathering(),
      attack: click !== null,
      attackX: click ? click.x + renderer.camera.x : undefined,
      attackY: click ? click.y + renderer.camera.y : undefined,
    }, false);
    handleEvents(events);
    // Wolves growl when one closes in.
    growlTimer -= STEP;
    if (nearestWolfDistance(world.state) < GROWL_DISTANCE && growlTimer <= 0) {
      growlTimer = GROWL_INTERVAL;
      audio.growl();
    }
    audio.setDrone(world.state.timeOfDay >= 0.66 ? 1 : world.state.timeOfDay >= 0.55 ? 0.4 : 0);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best, buildMenuOpen);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Mosslight Hollow. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
