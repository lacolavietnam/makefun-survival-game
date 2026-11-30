// Mosslight Hollow — input: WASD/arrows to walk, mouse click to strike, E to gather,
// Q to eat, B for the build menu (1–4 to place, Esc to close), Space/Enter to confirm,
// P to pause. All keys are read once per frame and handed to the loop as actions.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;
export const ACTION_BUILD_MENU = 8;
export const ACTION_CLOSE_MENU = 16;

const MOVE_KEYS = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  let mouseDown = false;
  let mouseX = 0;
  let mouseY = 0;
  let mouseClicked = false;

  function onKeyDown(event) {
    if (event.repeat) return;
    keys.add(event.code);
    pressed.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  }

  function onKeyUp(event) {
    keys.delete(event.code);
  }

  function onMouseMove(event) {
    const rect = canvas.getBoundingClientRect();
    mouseX = event.clientX - rect.left;
    mouseY = event.clientY - rect.top;
  }

  function onMouseDown(event) {
    mouseDown = true;
    mouseClicked = true;
    onMouseMove(event);
  }

  function onMouseUp() {
    mouseDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  // Right-click is a strike like any click: never open the browser menu over the game.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  /** Movement direction this frame, normalised by the caller. */
  function direction() {
    let x = 0;
    let y = 0;
    for (const code of keys) {
      const move = MOVE_KEYS[code];
      if (move) {
        x += move[0];
        y += move[1];
      }
    }
    return { x, y };
  }

  /** Edge-triggered actions since the last call (confirm, pause, eat, build menu). */
  function takeActions() {
    let actions = 0;
    if (pressed.has('Space') || pressed.has('Enter')) actions |= ACTION_CONFIRM;
    if (pressed.has('KeyP') || pressed.has('Escape')) actions |= ACTION_PAUSE;
    if (pressed.has('KeyQ')) actions |= ACTION_EAT;
    if (pressed.has('KeyB')) actions |= ACTION_BUILD_MENU;
    pressed.clear();
    return actions;
  }

  /** Is the gather key held down right now? */
  function gathering() {
    return keys.has('KeyE');
  }

  /** A build-menu digit pressed since the last call, 1–4, or 0. */
  function takeBuildChoice() {
    for (const code of ['Digit1', 'Digit2', 'Digit3', 'Digit4']) {
      if (pressed.has(code)) {
        pressed.delete(code);
        return Number(code.slice(-1));
      }
    }
    return 0;
  }

  /** Mouse click since the last call, in canvas pixels, or null. */
  function takeClick() {
    if (!mouseClicked) return null;
    mouseClicked = false;
    return { x: mouseX, y: mouseY, down: mouseDown };
  }

  function mousePosition() {
    return { x: mouseX, y: mouseY };
  }

  return { direction, takeActions, gathering, takeBuildChoice, takeClick, mousePosition };
}
