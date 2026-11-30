// Keyboard and pointer input for Emberwild. Held keys give a 2D steering
// direction; one-shot presses (start, pause, gather, craft, attack) are queued
// as bit flags and taken once by the loop, so a press between two frames is
// never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_GATHER = 4; // E, held: the loop reads it as a held key too
export const ACTION_CRAFT_MENU = 8; // C
export const ACTION_ATTACK = 16; // Space in play, or click
export const ACTION_CRAFT_1 = 32;
export const ACTION_CRAFT_2 = 64;
export const ACTION_CRAFT_3 = 128;
export const ACTION_CRAFT_4 = 256;
export const ACTION_CRAFT_5 = 512;
export const ACTION_CRAFT_6 = 1024;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const CRAFT_KEYS = new Map([
  ['Digit1', ACTION_CRAFT_1],
  ['Digit2', ACTION_CRAFT_2],
  ['Digit3', ACTION_CRAFT_3],
  ['Digit4', ACTION_CRAFT_4],
  ['Digit5', ACTION_CRAFT_5],
  ['Digit6', ACTION_CRAFT_6],
]);

export function createInput(target) {
  let left = false;
  let right = false;
  let up = false;
  let down = false;
  let gatherHeld = false;
  let actions = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (UP.has(event.code)) up = true;
    else if (DOWN.has(event.code)) down = true;
    else if (event.code === 'KeyE') {
      gatherHeld = true;
      if (!event.repeat) actions |= ACTION_GATHER;
    } else if (event.code === 'KeyC') {
      if (!event.repeat) actions |= ACTION_CRAFT_MENU;
    } else if (CRAFT_KEYS.has(event.code)) {
      if (!event.repeat) actions |= CRAFT_KEYS.get(event.code);
    } else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM | ACTION_ATTACK;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (UP.has(event.code)) up = false;
    else if (DOWN.has(event.code)) down = false;
    else if (event.code === 'KeyE') gatherHeld = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    up = false;
    down = false;
    gatherHeld = false;
  });
  target.addEventListener('pointerdown', () => {
    actions |= ACTION_CONFIRM | ACTION_ATTACK;
  });

  return {
    /** Steering: {x, y} each -1, 0 or 1, normalised by the caller. */
    direction() {
      return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
    },
    gatherHeld() {
      return gatherHeld;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
