// The forager herself: movement, hunger and health, the spear swing, and
// taking a hit. Pure rules over the player object the world owns — no drawing,
// no input, no browser — so the same code drives the game and the staged
// screenshot scenes.
import { PLAYER, WORLD } from './config.js';

export function createPlayer() {
  return {
    x: WORLD.width / 2,
    y: WORLD.height / 2,
    dirX: 0,
    dirY: 1, // facing down at spawn
    hp: PLAYER.hp,
    hunger: PLAYER.hunger,
    spear: false,
    torch: 0,
    swing: 0, // seconds left in the spear swing; 0 means not swinging
    swingHit: false, // the swing already landed this time
    invulnerable: 0,
    moving: false,
    walkCycle: 0,
    gatherNode: null,
    gatherProgress: 0,
  };
}

export function resetPlayer(player) {
  const fresh = createPlayer();
  Object.assign(player, fresh);
}

/**
 * Move the player by a steering direction, clamped to the world and pushed out
 * of solid nodes (pines and boulders). Returns true when the player moved.
 */
export function movePlayer(player, dir, dt, nodes) {
  const length = Math.hypot(dir.x, dir.y);
  player.moving = length > 0;
  if (length === 0) return false;
  const nx = dir.x / length;
  const ny = dir.y / length;
  player.dirX = nx;
  player.dirY = ny;
  player.walkCycle += dt * 9;
  let x = player.x + nx * PLAYER.speed * dt;
  let y = player.y + ny * PLAYER.speed * dt;
  x = Math.max(PLAYER.radius + 8, Math.min(WORLD.width - PLAYER.radius - 8, x));
  y = Math.max(PLAYER.radius + 8, Math.min(WORLD.height - PLAYER.radius - 8, y));
  // Solid trunks and boulders push back; bushes and tufts you walk through.
  for (const node of nodes) {
    if (node.amount <= 0 || (node.kind !== 'pine' && node.kind !== 'rock')) continue;
    const dx = x - node.x;
    const dy = y - node.y;
    const min = PLAYER.radius + node.solid;
    const d2 = dx * dx + dy * dy;
    if (d2 < min * min && d2 > 0.01) {
      const d = Math.sqrt(d2);
      x = node.x + (dx / d) * min;
      y = node.y + (dy / d) * min;
    }
  }
  player.x = x;
  player.y = y;
  return true;
}

/** Hunger drains, starvation bites, campfire warmth heals. `nearFire` is 0..1. */
export function drainPlayer(player, dt, nearFire) {
  const drain = PLAYER.hungerDrain * (nearFire > 0 ? 0.5 : 1);
  player.hunger = Math.max(0, player.hunger - drain * dt);
  if (player.hunger <= 0) {
    player.hp = Math.max(0, player.hp - PLAYER.starveDamage * dt);
  } else if (nearFire > 0 && player.hp < PLAYER.hp) {
    player.hp = Math.min(PLAYER.hp, player.hp + PLAYER.fireRegen * nearFire * dt);
  }
  if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
  if (player.torch > 0) player.torch = Math.max(0, player.torch - dt);
  if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);
}

/** Start a spear swing; returns false when there is no spear or one is mid-swing. */
export function startSwing(player) {
  if (!player.spear || player.swing > 0) return false;
  player.swing = PLAYER.swingTime;
  player.swingHit = false;
  return true;
}

/** A wolf's bite. Returns the damage dealt, 0 while invulnerable. */
export function hurtPlayer(player, damage) {
  if (player.invulnerable > 0) return 0;
  player.hp = Math.max(0, player.hp - damage);
  player.invulnerable = PLAYER.invulnerable;
  return damage;
}
