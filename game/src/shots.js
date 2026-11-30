// The screenshot scenes behind ?shot=day|night|craft|start. Each one plays the
// real rules forward from a fresh world, steered by a small bot that walks to
// the nearest resource, gathers it, and crafts what it can — so the frame is
// what real play looks like and the same seed always gives the same frame.
// A scene may then set the clock (dusk, night) and place wolves, because a
// screenshot needs the threat in frame; everything shown is still the game's
// own state, drawn by the game's own renderer.
import { DAY_LENGTH, GATHER, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_CRAFT, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** The bot's next input: walk to the nearest useful node and work it. */
function botInput(state) {
  const p = state.player;
  const input = { dir: { x: 0, y: 0 }, gatherHeld: false, attack: false, craftId: null };
  // A wolf in spear range: turn and swing.
  if (p.spear) {
    for (const wolf of state.wolves) {
      const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
      if (d < 80) {
        input.dir = { x: (wolf.x - p.x) / (d || 1), y: (wolf.y - p.y) / (d || 1) };
        input.attack = true;
        return input;
      }
    }
  }
  // Craft what the moment needs, in priority order.
  const inv = state.inv;
  if (state.fires.length === 0 && inv.wood >= 5 && inv.stone >= 3) {
    input.craftId = 'campfire';
    return input;
  }
  if (!p.spear && inv.wood >= 3 && inv.stone >= 2) {
    input.craftId = 'spear';
    return input;
  }
  if (p.torch <= 0 && inv.wood >= 2 && inv.herb >= 1) {
    input.craftId = 'torch';
    return input;
  }
  // Walk to the nearest node that still has something to give, choosing the
  // kind the moment needs: firewood and stone first, then spear material,
  // then torch resin, then food.
  let target = null;
  let bestD = Infinity;
  let want = ['berry', 'shroom', 'pine', 'rock', 'herb'];
  if (state.fires.length === 0) {
    if (inv.wood < 5) want = ['pine'];
    else if (inv.stone < 3) want = ['rock'];
  } else if (!p.spear) {
    if (inv.wood < 3) want = ['pine'];
    else if (inv.stone < 2) want = ['rock'];
  } else if (p.torch <= 0) {
    if (inv.herb < 1) want = ['herb'];
    else if (inv.wood < 2) want = ['pine'];
  } else if (inv.wood < 6) {
    // Stock up for the next fire before wandering off for food.
    want = ['pine'];
  } else if (inv.stone < 3) {
    want = ['rock'];
  }
  for (const kind of want) {
    for (const node of state.nodes) {
      if (node.kind !== kind || node.amount <= 0) continue;
      const d = Math.hypot(node.x - p.x, node.y - p.y);
      if (d < bestD) { bestD = d; target = node; }
    }
    if (target) break;
  }
  if (!target) return input;
  const d = Math.hypot(target.x - p.x, target.y - p.y);
  if (d <= GATHER.range * 0.8) {
    input.gatherHeld = true;
    return input;
  }
  input.dir = { x: (target.x - p.x) / d, y: (target.y - p.y) / d };
  return input;
}

function runBot(world, seconds) {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.step(STEP, botInput(world.state), false) & EVENT_OVER) break;
  }
}

function placeWolf(state, dx, dy) {
  state.wolves.push({
    x: state.player.x + dx, y: state.player.y + dy, hp: 100, attackCd: 0, growl: 2,
    dirX: -Math.sign(dx), dirY: 0, state: 'hunt', flee: 0, walkCycle: 1,
  });
}

/** Stand the player beside the campfire, so the fire is in frame; build one if the bot never did. */
function standByFire(state) {
  if (state.fires.length === 0) {
    state.fires.push({ x: state.player.x, y: state.player.y + 26, fuel: 90, maxFuel: 90 });
    return;
  }
  const fire = state.fires[0];
  state.player.x = fire.x + 70;
  state.player.y = fire.y + 50;
  state.player.dirX = -0.7;
  state.player.dirY = -0.7;
}

/**
 * Set `world` to the named scene and return the screen to draw over it and
 * the best score to show.
 */
export function stageShot(name, world) {
  const state = world.state;
  world.reset();
  if (name === 'start') {
    for (let i = 0; i < 8 / STEP; i += 1) world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, attack: false, craftId: null }, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'craft') {
    runBot(world, 26);
    standByFire(state);
    state.time = DAY_LENGTH * 0.6; // dusk: the fire matters now
    for (let i = 0; i < 1 / STEP; i += 1) world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, attack: false, craftId: null }, false);
    return { screen: SCREEN_CRAFT, best: state.score };
  }
  if (name === 'night') {
    runBot(world, 30);
    standByFire(state);
    state.time = DAY_LENGTH * 0.8; // deep night
    state.nightQuota = 3;
    state.nightSpawned = 3;
    placeWolf(state, 320, -160);
    placeWolf(state, -300, 140);
    placeWolf(state, 180, 260);
    // Idle steps: the player holds by the fire while the pack closes in.
    for (let i = 0; i < 4 / STEP; i += 1) {
      world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, attack: false, craftId: null }, false);
    }
    return { screen: SCREEN_PLAY, best: state.score };
  }
  // 'day' (the cover): a golden late afternoon, campfire built, pack full,
  // spear in hand, and a gloomwolf already circling the treeline.
  runBot(world, 34);
  standByFire(state);
  state.time = DAY_LENGTH * 0.52;
  for (let i = 0; i < 2 / STEP; i += 1) {
    world.step(STEP, { dir: { x: 0, y: 0 }, gatherHeld: false, attack: false, craftId: null }, false);
  }
  // The wolf goes in after the last step: in daylight it would run for the
  // treeline, and the cover needs the threat in frame.
  placeWolf(state, 330, -120);
  return { screen: SCREEN_PLAY, best: state.score };
}
