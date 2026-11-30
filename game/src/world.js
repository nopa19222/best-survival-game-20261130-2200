// Emberwild's rules and state, with no drawing and no browser in it: the
// forager, the wilds she gathers from, the day-night clock, the weather, the
// campfires, and the gloomwolves that hunt after dark. step() advances one
// fixed step and returns what happened as bit flags, so the caller can react
// (sounds, announcements) without the world knowing about screens or sound.
import {
  DAY_LENGTH, DAY_PARTS, DAYS_TO_WIN, FIRE, GATHER, NODE_COUNTS, NODE_YIELD,
  PLAYER, SCORE, WOLF, WORLD,
} from './config.js';
import { createPlayer, drainPlayer, hurtPlayer, movePlayer, resetPlayer, startSwing } from './player.js';
import { craft, RECIPES } from './crafting.js';

export const EVENT_GATHER = 1;
export const EVENT_CRAFT = 2;
export const EVENT_HIT = 4;
export const EVENT_WOLF_DIE = 8;
export const EVENT_DAY = 16;
export const EVENT_WIN = 32;
export const EVENT_OVER = 64;
export const EVENT_FIRE_OUT = 128;
export const EVENT_WOLF_SPAWN = 256;

const NODE_RADIUS = { pine: 20, rock: 22, berry: 24, herb: 16, shroom: 14 };
const NODE_SOLID = { pine: 20, rock: 24, berry: 0, herb: 0, shroom: 0 };

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

export function createWorld(random) {
  const player = createPlayer();
  const state = {
    player,
    inv: { wood: 0, stone: 0, berry: 0, herb: 0, mushroom: 0, pelt: 0, meat: 0 },
    nodes: [],
    wolves: [],
    fires: [],
    particles: [],
    toasts: [],
    day: 1,
    time: 6, // seconds into the day; day 1 starts in the morning
    score: 0,
    kills: 0,
    gathered: 0,
    elapsed: 0,
    rain: 0,
    rainTarget: 0,
    rainTimer: 30,
    nightSpawned: 0,
    nightQuota: 0,
    won: false,
    over: false,
    // Decorative scatter, fixed at world creation: grass tufts, flowers, stones.
    decor: [],
  };

  function scatterNodes() {
    state.nodes = [];
    const placed = [];
    for (const [kind, count] of Object.entries(NODE_COUNTS)) {
      for (let i = 0; i < count; i += 1) {
        let x = 0;
        let y = 0;
        let ok = false;
        for (let tries = 0; tries < 40 && !ok; tries += 1) {
          x = 90 + random() * (WORLD.width - 180);
          y = 90 + random() * (WORLD.height - 180);
          ok = distance(x, y, WORLD.width / 2, WORLD.height / 2) > 160;
          for (const other of placed) {
            if (distance(x, y, other.x, other.y) < 110) { ok = false; break; }
          }
        }
        const node = { kind, x, y, amount: NODE_YIELD[kind], max: NODE_YIELD[kind], respawn: 0, radius: NODE_RADIUS[kind], solid: NODE_SOLID[kind], sway: random() * Math.PI * 2 };
        placed.push(node);
        state.nodes.push(node);
      }
    }
  }

  function scatterDecor() {
    state.decor = [];
    for (let i = 0; i < 420; i += 1) {
      state.decor.push({
        x: random() * WORLD.width,
        y: random() * WORLD.height,
        kind: random() < 0.72 ? 'tuft' : random() < 0.6 ? 'flower' : 'pebble',
        s: 0.6 + random() * 0.9,
        a: random() * Math.PI * 2,
      });
    }
  }

  function reset() {
    resetPlayer(player);
    state.inv = { wood: 0, stone: 0, berry: 0, herb: 0, mushroom: 0, pelt: 0, meat: 0 };
    state.wolves = [];
    state.fires = [];
    state.particles = [];
    state.toasts = [];
    state.day = 1;
    state.time = 6;
    state.score = 0;
    state.kills = 0;
    state.gathered = 0;
    state.elapsed = 0;
    state.rain = 0;
    state.rainTarget = 0;
    state.rainTimer = 30;
    state.nightSpawned = 0;
    state.nightQuota = 0;
    state.won = false;
    state.over = false;
    scatterNodes();
    scatterDecor();
  }

  /** 0 = high noon, 1 = deep night; smooth through dusk and dawn. */
  function darkness() {
    const f = state.time / DAY_LENGTH;
    if (f < DAY_PARTS.dusk) return 0;
    if (f < DAY_PARTS.night) return (f - DAY_PARTS.dusk) / (DAY_PARTS.night - DAY_PARTS.dusk);
    if (f < DAY_PARTS.dawn) return 1;
    return 1 - (f - DAY_PARTS.dawn) / (1 - DAY_PARTS.dawn);
  }

  function isNight() {
    const f = state.time / DAY_LENGTH;
    return f >= DAY_PARTS.night && f < DAY_PARTS.dawn;
  }

  function dayName() {
    const f = state.time / DAY_LENGTH;
    if (f < 0.12) return 'Dawn';
    if (f < DAY_PARTS.dusk) return 'Day';
    if (f < DAY_PARTS.night) return 'Dusk';
    if (f < DAY_PARTS.dawn) return 'Night';
    return 'Dawn';
  }

  function toast(text) {
    state.toasts.push({ text, t: 4 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const a = random() * Math.PI * 2;
      const v = (0.4 + random() * 0.6) * speed;
      state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, t: 0.5 + random() * 0.4, max: 0.9, color, size: 2 + random() * 3 });
    }
    if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
  }

  function nearestNode(range) {
    let best = null;
    let bestD = range;
    for (const node of state.nodes) {
      if (node.amount <= 0) continue;
      const d = distance(player.x, player.y, node.x, node.y);
      if (d < bestD) { bestD = d; best = node; }
    }
    return best;
  }

  function nearFire() {
    let warmth = 0;
    for (const fire of state.fires) {
      const d = distance(player.x, player.y, fire.x, fire.y);
      if (d < FIRE.campfireLight * 0.7) warmth = Math.max(warmth, 1 - d / (FIRE.campfireLight * 0.7));
    }
    return warmth;
  }

  function spawnWolf() {
    if (state.wolves.length >= WOLF.maxAtOnce) return false;
    // At the world's edge, on the far side from the player when possible.
    const side = Math.floor(random() * 4);
    let x = 0;
    let y = 0;
    if (side === 0) { x = random() * WORLD.width; y = 40; }
    else if (side === 1) { x = random() * WORLD.width; y = WORLD.height - 40; }
    else if (side === 2) { x = 40; y = random() * WORLD.height; }
    else { x = WORLD.width - 40; y = random() * WORLD.height; }
    state.wolves.push({
      x, y, hp: WOLF.hp, attackCd: 0, growl: 0,
      dirX: 0, dirY: 1, state: 'hunt', flee: 0, walkCycle: random() * 6,
    });
    return true;
  }

  function stepWolves(dt) {
    const p = player;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      wolf.walkCycle += dt * 8;
      if (wolf.attackCd > 0) wolf.attackCd -= dt;
      if (wolf.growl > 0) wolf.growl -= dt;
      const d = distance(wolf.x, wolf.y, p.x, p.y);
      // Dawn sends the pack running for the treeline.
      if (!isNight() && wolf.state !== 'flee') {
        wolf.state = 'flee';
        wolf.flee = 3;
      }
      if (wolf.state === 'flee') {
        wolf.flee -= dt;
        const ex = wolf.x < WORLD.width / 2 ? -1 : 1;
        const ey = wolf.y < WORLD.height / 2 ? -1 : 1;
        wolf.x += ex * WOLF.speed * 1.2 * dt;
        wolf.y += ey * WOLF.speed * 1.2 * dt;
        wolf.dirX = ex;
        wolf.dirY = ey;
        if (wolf.flee <= 0 || wolf.x < 0 || wolf.x > WORLD.width || wolf.y < 0 || wolf.y > WORLD.height) {
          state.wolves.splice(i, 1);
        }
        continue;
      }
      // A wolf will not step into firelight: it circles just outside the glow.
      let blocked = false;
      for (const fire of state.fires) {
        if (distance(wolf.x, wolf.y, fire.x, fire.y) < WOLF.fireKeepAway && d > WOLF.fireKeepAway * 0.5) { blocked = true; break; }
      }
      if (!blocked && p.torch > 0 && d < WOLF.torchKeepAway) blocked = true;
      if (blocked) {
        // Circle the light, growling: the threat stays visible, not gone.
        const angle = Math.atan2(wolf.y - p.y, wolf.x - p.x) + dt * 0.55;
        const r = Math.max(WOLF.fireKeepAway, d);
        wolf.x = p.x + Math.cos(angle) * r;
        wolf.y = p.y + Math.sin(angle) * r;
        wolf.dirX = Math.cos(angle + Math.PI / 2);
        wolf.dirY = Math.sin(angle + Math.PI / 2);
        if (wolf.growl <= 0) wolf.growl = 2.5;
        continue;
      }
      const nx = (p.x - wolf.x) / (d || 1);
      const ny = (p.y - wolf.y) / (d || 1);
      wolf.dirX = nx;
      wolf.dirY = ny;
      if (d > WOLF.attackRange) {
        wolf.x += nx * WOLF.speed * dt;
        wolf.y += ny * WOLF.speed * dt;
      } else if (wolf.attackCd <= 0) {
        const dealt = hurtPlayer(p, WOLF.damage);
        if (dealt > 0) {
          wolf.attackCd = WOLF.attackCooldown;
          p.x += nx * 26;
          p.y += ny * 26;
          burst(p.x, p.y, '#e5484d', 10, 120);
          return EVENT_HIT;
        }
      }
    }
    return 0;
  }

  function stepGather(dt, gatherHeld) {
    const p = player;
    const node = nearestNode(GATHER.range);
    if (!gatherHeld || node === null) {
      p.gatherNode = null;
      p.gatherProgress = 0;
      return 0;
    }
    if (p.gatherNode !== node) {
      p.gatherNode = node;
      p.gatherProgress = 0;
    }
    p.gatherProgress += dt;
    if (p.gatherProgress >= GATHER.secondsPerUnit) {
      p.gatherProgress = 0;
      node.amount -= 1;
      const item = node.kind === 'pine' ? 'wood' : node.kind === 'rock' ? 'stone' : node.kind === 'berry' ? 'berry' : node.kind === 'herb' ? 'herb' : 'mushroom';
      state.inv[item] += 1;
      state.gathered += 1;
      state.score += SCORE.gather;
      const colors = { wood: '#c98f2e', stone: '#b9bec6', berry: '#e5484d', herb: '#7ec850', mushroom: '#d95f4b' };
      burst(node.x, node.y - 10, colors[item], 8, 90);
      if (node.amount <= 0) {
        node.respawn = GATHER.respawn;
        toast(node.kind === 'pine' ? 'Pine stripped — it will grow back.' : node.kind === 'rock' ? 'Boulder worked out — it will reform.' : 'Bush picked clean — it will regrow.');
      }
      return EVENT_GATHER;
    }
    return 0;
  }

  function stepSwing() {
    const p = player;
    if (p.swing <= 0 || p.swingHit) return 0;
    // The hit lands mid-swing, in the arc the player faces.
    if (p.swing > PLAYER.swingTime * 0.45) return 0;
    p.swingHit = true;
    let events = 0;
    for (let i = state.wolves.length - 1; i >= 0; i -= 1) {
      const wolf = state.wolves[i];
      const d = distance(p.x, p.y, wolf.x, wolf.y);
      if (d > PLAYER.spearRange + WOLF.radius) continue;
      const ang = Math.atan2(wolf.y - p.y, wolf.x - p.x);
      const facing = Math.atan2(p.dirY, p.dirX);
      let diff = Math.abs(ang - facing);
      if (diff > Math.PI) diff = Math.PI * 2 - diff;
      if (diff > PLAYER.spearArc / 2 + 0.35) continue;
      wolf.hp -= PLAYER.spearDamage;
      const nx = (wolf.x - p.x) / (d || 1);
      const ny = (wolf.y - p.y) / (d || 1);
      wolf.x += nx * 46;
      wolf.y += ny * 46;
      burst(wolf.x, wolf.y, '#e5484d', 12, 140);
      if (wolf.hp <= 0) {
        state.wolves.splice(i, 1);
        state.kills += 1;
        state.score += SCORE.wolf;
        state.inv.pelt += 1;
        state.inv.meat += 2;
        toast('Gloomwolf down! +1 pelt, +2 wolf meat.');
        events |= EVENT_WOLF_DIE;
      }
    }
    return events;
  }

  /**
   * One fixed step. `input` is { dir: {x, y}, gatherHeld, attack, craftId }.
   * `harmless` runs the backdrop for the title screen: the clock idles in the
   * morning and nothing can hurt the player. Returns EVENT_* bit flags.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (!harmless) state.time += dt;
    if (state.time >= DAY_LENGTH) {
      state.time -= DAY_LENGTH;
      state.day += 1;
      state.nightSpawned = 0;
      state.nightQuota = 0;
      if (state.day > DAYS_TO_WIN) {
        state.won = true;
        return EVENT_WIN;
      }
      state.score += SCORE.day;
      toast(`Day ${state.day} — you survived the night. +${SCORE.day} points.`);
      events |= EVENT_DAY;
    }

    // Weather: rain comes and goes in slow waves.
    state.rainTimer -= dt;
    if (state.rainTimer <= 0) {
      state.rainTarget = state.rainTarget > 0.5 ? 0 : 1;
      state.rainTimer = 18 + random() * 22;
    }
    state.rain += (state.rainTarget - state.rain) * Math.min(1, dt * 0.25);

    // Night brings wolves, a few at a time.
    if (!harmless && isNight()) {
      if (state.nightQuota === 0) state.nightQuota = Math.min(WOLF.spawnPerNight + state.day, WOLF.maxAtOnce);
      if (state.nightSpawned < state.nightQuota && state.wolves.length < 2) {
        if (spawnWolf()) {
          state.nightSpawned += 1;
          events |= EVENT_WOLF_SPAWN;
        }
      }
    }

    movePlayer(player, input.dir, dt, state.nodes);
    drainPlayer(player, dt, nearFire());

    if (input.attack) startSwing(player);
    events |= stepSwing();
    events |= stepGather(dt, input.gatherHeld);

    if (input.craftId) {
      const recipe = RECIPES.find((r) => r.id === input.craftId);
      if (recipe) {
        const message = craft(state, recipe);
        if (message) {
          state.score += SCORE.craft;
          toast(message);
          events |= EVENT_CRAFT;
        } else {
          toast(`Need ${missingText(state.inv, recipe)} for ${recipe.name}.`);
        }
      }
    }

    // Campfires burn down; a spent fire leaves cold stones.
    for (let i = state.fires.length - 1; i >= 0; i -= 1) {
      state.fires[i].fuel -= dt;
      if (state.fires[i].fuel <= 0) {
        state.fires.splice(i, 1);
        toast('A campfire burned out. Build another before dark.');
        events |= EVENT_FIRE_OUT;
      }
    }

    // Stripped nodes grow back.
    for (const node of state.nodes) {
      if (node.amount <= 0 && node.respawn > 0) {
        node.respawn -= dt;
        if (node.respawn <= 0) node.amount = node.max;
      }
    }

    events |= stepWolves(dt);

    // Particles and toasts age out.
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const pt = state.particles[i];
      pt.t -= dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 60 * dt;
      if (pt.t <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].t -= dt;
      if (state.toasts[i].t <= 0) state.toasts.splice(i, 1);
    }

    if (player.hp <= 0 && !state.over) {
      state.over = true;
      return events | EVENT_OVER;
    }
    return events;
  }

  reset();
  return { state, reset, step, darkness, isNight, dayName, toast };
}

function missingText(inv, recipe) {
  const missing = [];
  for (const [item, count] of Object.entries(recipe.cost)) {
    const have = inv[item] ?? 0;
    if (have < count) missing.push(`${count - have} ${item}`);
  }
  return missing.join(', ');
}
