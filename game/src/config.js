// Emberwild — every tuning number and colour in one place.
// The world is bigger than the screen (2400x1600); the camera follows the
// player, so danger walks into view before it reaches you.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { width: 2400, height: 1600 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day (dawn to dawn) in seconds of play. Three days survived wins. */
export const DAY_LENGTH = 75;
export const DAYS_TO_WIN = 3;
/** Fractions of the day: [day, dusk, night, dawn] boundaries. */
export const DAY_PARTS = { dusk: 0.55, night: 0.68, dawn: 0.96 };

export const PLAYER = {
  radius: 16,
  speed: 235,
  hp: 100,
  hunger: 100,
  hungerDrain: 0.85, // per second; halved beside a campfire
  starveDamage: 3, // hp per second while hunger is 0
  fireRegen: 2.5, // hp per second beside a campfire
  invulnerable: 0.9, // seconds after taking a hit
  spearDamage: 55,
  spearRange: 78,
  spearArc: 1.9, // radians of the swing
  swingTime: 0.35,
};

export const GATHER = {
  range: 70, // how close a node must be to work it
  secondsPerUnit: 0.45,
  respawn: 45, // seconds before a stripped node grows back
};

export const NODE_YIELD = { pine: 3, rock: 3, berry: 4, herb: 3, shroom: 3 };
export const NODE_COUNTS = { pine: 26, rock: 16, berry: 14, herb: 12, shroom: 10 };

export const WOLF = {
  radius: 15,
  speed: 165,
  hp: 100,
  damage: 12,
  attackRange: 38,
  attackCooldown: 1.2,
  spawnPerNight: 2, // plus one per day survived
  maxAtOnce: 5,
  fireKeepAway: 205, // wolves will not step inside a campfire's glow
  torchKeepAway: 120,
};

export const FIRE = {
  campfireFuel: 90, // seconds a campfire burns
  campfireLight: 260,
  torchTime: 45,
  torchLight: 175,
};

export const SCORE = { gather: 10, craft: 50, wolf: 100, day: 500, pelt: 25 };

export const PALETTE = {
  backdrop: '#0d1410',
  grassA: '#3f6b34',
  grassB: '#355c2c',
  grassDry: '#6b7a3a',
  dirt: '#6b543a',
  pine: '#1f4d2a',
  pineDark: '#16381f',
  trunk: '#5d4127',
  rock: '#8d9299',
  rockDark: '#6e7278',
  berryBush: '#2e5d2a',
  berry: '#e5484d',
  herb: '#7ec850',
  shroomCap: '#d95f4b',
  shroomStem: '#efe3c8',
  playerCloak: '#c98f2e',
  playerHood: '#8a5f1c',
  playerSkin: '#e8b98a',
  wolf: '#3a3f4a',
  wolfDark: '#262a33',
  wolfEye: '#ffb020',
  fireCore: '#ffd23e',
  fireMid: '#ff7a1a',
  fireEdge: '#e5484d',
  hp: '#e5484d',
  hunger: '#f2a33c',
  panel: '#1d241acc',
  panelSolid: '#232b1f',
  text: '#f2ead8',
  muted: '#b9b39a',
  gold: '#f2c94c',
  night: '#0a1026',
  rain: '#9fb8d8',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'emberwild.best';
