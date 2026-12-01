// Emberfall — configuration: every tunable number of the game lives here,
// so balance changes never touch the simulation or the renderer.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const TILE = 40;
export const WORLD_W = 110;
export const WORLD_H = 110;
export const SPAWN = { tx: 55, ty: 55 };

// A full day/night cycle, in real seconds. The clock starts at 08:00 on day 1.
export const DAY_SECONDS = 240;
export const START_TIME = 8 * 3600;
export const DAY_START = 6 * 3600; // sunrise
export const NIGHT_START = 19.5 * 3600; // dusk settles into night
export const WOLF_HOUR = 20 * 3600; // wolves start hunting

export const PLAYER_SPEED = 178;
export const PLAYER_SPRINT = 268;
export const PLAYER_RADIUS = 14;
export const REACH = 84; // how far the player can chop, mine, pick or strike
export const SWING_SECONDS = 0.55;

// Drains per second. Hunger empties in about five minutes of play;
// warmth only falls after dark or in the rain.
export const HUNGER_DRAIN = 0.34;
export const STAMINA_DRAIN_SPRINT = 26;
export const STAMINA_REGEN = 14;
export const WARMTH_DRAIN_NIGHT = 1.5;
export const WARMTH_DRAIN_RAIN = 1.1;
export const WARMTH_NEAR_FIRE = 9;
export const STARVE_DPS = 2.2;
export const FREEZE_DPS = 2.6;

export const NODE_HP = { tree: 3, rock: 4, bush: 3, tuft: 1, mushroom: 1 };
export const NODE_YIELD = {
  tree: { wood: 2 },
  rock: { stone: 2 },
  bush: { berries: 3 },
  tuft: { fiber: 2 },
  mushroom: { mushroom: 2 },
};
export const TOOL_BONUS = { axe: 2, none: 1 }; // chops per swing with / without an axe

// Crafting recipes: what each thing costs. Cooked meat needs a lit campfire nearby.
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', cost: { wood: 8, stone: 4 }, place: true, desc: 'Light, warmth, cooking. Wolves keep their distance.' },
  { id: 'torch', name: 'Torch', cost: { wood: 2, fiber: 1 }, place: false, desc: 'Carried light. Warms you a little on cold nights.' },
  { id: 'axe', name: 'Stone Axe', cost: { wood: 3, stone: 2 }, place: false, desc: 'Chop trees twice as fast. A tool, not a weapon.' },
  { id: 'spear', name: 'Wooden Spear', cost: { wood: 4, stone: 2 }, place: false, desc: 'Your weapon. Reach out and keep the wolves off.' },
  { id: 'wall', name: 'Log Wall', cost: { wood: 6 }, place: true, desc: 'Blocks wolves. Build a ring around your fire.' },
  { id: 'shelter', name: 'Shelter', cost: { wood: 12, fiber: 6 }, place: true, desc: 'A roof of boughs. Rest here to heal and stay warm.' },
  { id: 'cooked', name: 'Cooked Meat', cost: { meat: 1 }, place: false, needsFire: true, desc: 'Roast raw meat at a lit campfire. Fills you right up.' },
];

export const FOOD = {
  berries: { hunger: 16, health: 2 },
  mushroom: { hunger: 10, health: 0 },
  meat: { hunger: 12, health: -4 }, // raw meat is a bad idea
  cooked: { hunger: 42, health: 10 },
};

export const WOLF = { hp: 42, speed: 132, stalkSpeed: 62, damage: 9, attackRange: 34, attackCooldown: 1.1, meat: 2, hide: 1 };
export const RABBIT = { hp: 12, speed: 150, meat: 1 };
export const SPEAR_DAMAGE = 26;
export const AXE_DAMAGE = 12;
export const FIST_DAMAGE = 8;

export const ITEM_NAMES = {
  wood: 'Wood', stone: 'Stone', fiber: 'Fiber', berries: 'Berries',
  mushroom: 'Mushroom', meat: 'Raw Meat', cooked: 'Cooked Meat', hide: 'Hide',
};
export const ITEM_COLORS = {
  wood: '#b07a3e', stone: '#9aa0a8', fiber: '#a8c686', berries: '#d6456b',
  mushroom: '#c9a86a', meat: '#c25b4e', cooked: '#e08a3c', hide: '#8a6f4d',
};
