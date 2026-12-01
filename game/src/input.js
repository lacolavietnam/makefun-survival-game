// Mosslight Hollow — hands and eyes: the keyboard and mouse, read once a frame
// and handed to the loop as plain answers (a direction, a set of one-shot
// actions, a held key, a click point). Nothing about the world lives here.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_MENU = 8;
export const ACTION_COOK = 16;
export const ACTION_DRINK = 32;
export const ACTION_CONTINUE = 64;

const DIRECTION_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};
const CHOICE_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8'];

export function createInput(canvas) {
  const held = new Set();
  const tapped = new Set();
  let pointerX = 0;
  let pointerY = 0;
  let clickQueued = null;

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    held.add(event.code);
    tapped.add(event.code);
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  canvas.addEventListener('mousemove', (event) => {
    const box = canvas.getBoundingClientRect();
    pointerX = event.clientX - box.left;
    pointerY = event.clientY - box.top;
  });
  canvas.addEventListener('mousedown', (event) => {
    const box = canvas.getBoundingClientRect();
    pointerX = event.clientX - box.left;
    pointerY = event.clientY - box.top;
    clickQueued = { x: pointerX, y: pointerY };
  });
  // A right-click strike should never summon the browser's own menu.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** The walk direction the held keys ask for (not normalised; player.js does that). */
  function direction() {
    let x = 0;
    let y = 0;
    for (const code of held) {
      const step = DIRECTION_KEYS[code];
      if (step) {
        x += step[0];
        y += step[1];
      }
    }
    return { x, y };
  }

  /** One-shot actions tapped since the last call; reading them spends them. */
  function takeActions() {
    let actions = 0;
    if (tapped.has('Space') || tapped.has('Enter')) actions |= ACTION_CONFIRM;
    if (tapped.has('KeyP') || tapped.has('Escape')) actions |= ACTION_PAUSE;
    if (tapped.has('KeyQ')) actions |= ACTION_EAT;
    if (tapped.has('KeyB')) actions |= ACTION_BUILD_MENU;
    if (tapped.has('KeyF')) actions |= ACTION_COOK;
    if (tapped.has('KeyR')) actions |= ACTION_DRINK;
    if (tapped.has('KeyC')) actions |= ACTION_CONTINUE;
    tapped.clear();
    return actions;
  }

  /** Is the work key (E) being held down right now? */
  function working() {
    return held.has('KeyE');
  }

  /** A build-menu number (1-8) tapped since the last call, or 0 when none. */
  function takeChoice() {
    for (const code of CHOICE_KEYS) {
      if (tapped.has(code)) {
        tapped.delete(code);
        return Number(code.slice(-1));
      }
    }
    return 0;
  }

  /** The click point queued since the last call, in canvas pixels, or null. */
  function takeClick() {
    const click = clickQueued;
    clickQueued = null;
    return click;
  }

  /** Where the pointer rests, in canvas pixels. */
  function pointer() {
    return { x: pointerX, y: pointerY };
  }

  return { direction, takeActions, working, takeChoice, takeClick, pointer };
}
