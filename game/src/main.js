// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between six screens: title, play, paused, craft, win and game over. Events from the world
// become sounds and screen-reader announcements.
//
// ?seed=N fixes the world. ?shot=day|night|craft|start (with &seed=N) stages that scene instead
// of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  createWorld, EVENT_CRAFT, EVENT_DAY, EVENT_GATHER, EVENT_HIT, EVENT_OVER,
  EVENT_WIN, EVENT_WOLF_DIE, EVENT_WOLF_SPAWN,
} from './world.js';
import {
  ACTION_ATTACK, ACTION_CONFIRM, ACTION_CRAFT_1, ACTION_CRAFT_2, ACTION_CRAFT_3,
  ACTION_CRAFT_4, ACTION_CRAFT_5, ACTION_CRAFT_6, ACTION_CRAFT_MENU, ACTION_GATHER,
  ACTION_PAUSE, createInput,
} from './input.js';
import { craft, missingFor, RECIPES } from './crafting.js';
import { ensureAudio, playSound } from './audio.js';
import {
  createRenderer, SCREEN_CRAFT, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY,
  SCREEN_TITLE, SCREEN_WIN,
} from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
// Read-only handle for automated playtests (headless Chrome driving real keys).
window.__emberwild = world;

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best);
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
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Gather by day, build a fire before dark, survive 3 nights.');
  }

  function finishScreen(next, message) {
    screen = next;
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(message);
  }

  function craftAction(actions) {
    for (const [flag, index] of [
      [ACTION_CRAFT_1, 0], [ACTION_CRAFT_2, 1], [ACTION_CRAFT_3, 2],
      [ACTION_CRAFT_4, 3], [ACTION_CRAFT_5, 4], [ACTION_CRAFT_6, 5],
    ]) {
      if (actions & flag) return RECIPES[index].id;
    }
    return null;
  }

  function handleEvents(events) {
    if (events & EVENT_GATHER) playSound('gather');
    if (events & EVENT_CRAFT) playSound('craft');
    if (events & EVENT_HIT) {
      playSound('hurt');
      announce(`A wolf bit you. Health ${Math.ceil(world.state.player.hp)}.`);
    }
    if (events & EVENT_WOLF_DIE) playSound('wolfDie');
    if (events & EVENT_WOLF_SPAWN) playSound('howl');
    if (events & EVENT_DAY) playSound('day');
    if (events & EVENT_WIN) {
      playSound('win');
      finishScreen(SCREEN_WIN, `You survived the Emberwild. Score ${world.state.score}.`);
    } else if (events & EVENT_OVER) {
      playSound('over');
      finishScreen(SCREEN_OVER, `The wilds took you on day ${world.state.day}. Score ${world.state.score}.`);
    }
  }

  function handleActions(actions) {
    if (actions & (ACTION_CONFIRM | ACTION_ATTACK | ACTION_GATHER | ACTION_CRAFT_MENU)) ensureAudio();
    if (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN) {
      if (actions & ACTION_CONFIRM) startGame();
      return;
    }
    if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    if (screen === SCREEN_CRAFT) {
      const craftId = craftAction(actions);
      if (craftId) {
        // The menu pauses the world, so craft straight onto the state instead
        // of stepping the simulation (a step could let a wolf bite mid-menu).
        const recipe = RECIPES.find((r) => r.id === craftId);
        const message = craft(world.state, recipe);
        if (message) {
          world.state.score += 50;
          world.toast(message);
          playSound('craft');
        } else {
          world.toast(`Need ${missingFor(world.state.inv, recipe).join(', ')} for ${recipe.name}.`);
        }
        return;
      }
      if (actions & (ACTION_CRAFT_MENU | ACTION_PAUSE)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
      return;
    }
    // SCREEN_PLAY
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & ACTION_CRAFT_MENU) {
      screen = SCREEN_CRAFT;
      announce('Crafting menu. Press 1 to 6 to craft, C to close.');
    }
  }

  function step(actions) {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, attack: false, craftId: null }, true);
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const craftId = actions ? craftAction(actions) : null;
    if (actions && (actions & ACTION_ATTACK)) playSound('swing');
    const events = world.step(STEP, {
      dir: input.direction(),
      gatherHeld: input.gatherHeld(),
      attack: Boolean(actions && (actions & ACTION_ATTACK)),
      craftId,
    }, false);
    handleEvents(events);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Actions are taken once per frame and handed to the first fixed step,
    // so a press is never lost and never counted twice.
    const actions = input.takeActions();
    handleActions(actions);
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      let first = true;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(first ? actions : 0);
        first = false;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Emberwild. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
