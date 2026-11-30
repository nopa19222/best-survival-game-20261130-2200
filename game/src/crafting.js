// Crafting: what the forager can make from what she gathers. Each recipe is
// one clear trade — a resource spent to answer a danger — and crafting never
// touches the screen: it reads the inventory, applies the effect, and reports
// what happened so the caller can announce and play a sound.
import { FIRE, PLAYER } from './config.js';

export const INV_LABELS = {
  wood: 'Wood',
  stone: 'Stone',
  berry: 'Berries',
  herb: 'Herbs',
  mushroom: 'Mushrooms',
  pelt: 'Pelts',
  meat: 'Wolf meat',
};

export const RECIPES = [
  {
    id: 'campfire', key: '1', name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    desc: 'Light and warmth. Wolves will not cross its glow. Heals you beside it.',
  },
  {
    id: 'torch', key: '2', name: 'Pine Torch',
    cost: { wood: 2, herb: 1 },
    desc: 'A light you carry. 45 seconds of safe dark around you.',
  },
  {
    id: 'stew', key: '3', name: 'Hearty Stew',
    cost: { berry: 2, mushroom: 1 },
    desc: 'Cooked and eaten at once: +45 hunger, +20 health.',
  },
  {
    id: 'spear', key: '4', name: 'Hunting Spear',
    cost: { wood: 3, stone: 2 },
    desc: 'Space swings it. Two good hits bring a gloomwolf down.',
  },
  {
    id: 'eatberry', key: '5', name: 'Eat Berries',
    cost: { berry: 1 },
    desc: 'A quick snack: +12 hunger.',
  },
  {
    id: 'eatmeat', key: '6', name: 'Eat Wolf Meat',
    cost: { meat: 1 },
    desc: 'Tough but filling: +25 hunger.',
  },
];

/** True when the inventory holds every cost of the recipe. */
export function canCraft(inv, recipe) {
  for (const [item, count] of Object.entries(recipe.cost)) {
    if ((inv[item] ?? 0) < count) return false;
  }
  return true;
}

/** Missing ingredients, as "3 Wood" strings, for the hint line. */
export function missingFor(inv, recipe) {
  const missing = [];
  for (const [item, count] of Object.entries(recipe.cost)) {
    const have = inv[item] ?? 0;
    if (have < count) missing.push(`${count - have} ${INV_LABELS[item]}`);
  }
  return missing;
}

function spend(inv, cost) {
  for (const [item, count] of Object.entries(cost)) inv[item] -= count;
}

/**
 * Apply a recipe to the world state. Returns a message for the toast line, or
 * null when it cannot be made (caller shows the missing ingredients instead).
 * The world owns fires and the player; this module only edits them.
 */
export function craft(state, recipe) {
  const inv = state.inv;
  const player = state.player;
  if (!canCraft(inv, recipe)) return null;
  spend(inv, recipe.cost);
  switch (recipe.id) {
    case 'campfire': {
      state.fires.push({ x: player.x, y: player.y + 26, fuel: FIRE.campfireFuel, maxFuel: FIRE.campfireFuel });
      return 'Campfire built — its light keeps the wolves back.';
    }
    case 'torch':
      player.torch = FIRE.torchTime;
      return 'Torch lit. The dark shrinks back.';
    case 'stew':
      player.hunger = Math.min(PLAYER.hunger, player.hunger + 45);
      player.hp = Math.min(PLAYER.hp, player.hp + 20);
      return 'Hearty stew eaten. Warmth spreads through you.';
    case 'spear':
      player.spear = true;
      return 'Hunting spear ready — Space swings it.';
    case 'eatberry':
      player.hunger = Math.min(PLAYER.hunger, player.hunger + 12);
      return 'Berries eaten. A little less hungry.';
    case 'eatmeat':
      player.hunger = Math.min(PLAYER.hunger, player.hunger + 25);
      return 'Wolf meat eaten. Tough, but filling.';
    default:
      return null;
  }
}
