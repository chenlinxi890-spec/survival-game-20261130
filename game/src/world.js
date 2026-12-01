// Emberfall — the valley itself: terrain, plants, rocks, weather, the clock,
// campfires and walls, and the survival needs that tick every frame.
// Creatures live in entities.js; this file owns the ground they walk on.
import {
  TILE, WORLD_W, WORLD_H, SPAWN, DAY_SECONDS, START_TIME, DAY_START, NIGHT_START,
  WOLF_HOUR, NODE_HP, NODE_YIELD, WARMTH_DRAIN_NIGHT, WARMTH_DRAIN_RAIN,
  WARMTH_NEAR_FIRE, HUNGER_DRAIN, STARVE_DPS, FREEZE_DPS,
} from './config.js';
import { mulberry32, makeNoise, range, pick, chance } from './random.js';

// Tile codes.
export const T_GRASS = 0; export const T_MEADOW = 1; export const T_FOREST = 2;
export const T_WATER = 3; export const T_SAND = 4; export const T_ROCK = 5;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const noise = makeNoise(seed);
  const forestNoise = makeNoise(seed ^ 0x51ab);
  const tiles = new Uint8Array(WORLD_W * WORLD_H);
  const shade = new Float32Array(WORLD_W * WORLD_H);
  for (let ty = 0; ty < WORLD_H; ty += 1) {
    for (let tx = 0; tx < WORLD_W; tx += 1) {
      const n = noise(tx, ty);
      const f = forestNoise(tx, ty);
      let t = T_GRASS;
      if (n < 0.20) t = T_WATER;
      else if (n < 0.26) t = T_SAND;
      else if (f > 0.62) t = T_FOREST;
      else if (f < 0.30) t = T_MEADOW;
      else if (n > 0.86) t = T_ROCK;
      tiles[ty * WORLD_W + tx] = t;
      shade[ty * WORLD_W + tx] = rng();
    }
  }
  // The spawn clearing: dry grass, no water, room to build.
  for (let ty = SPAWN.ty - 7; ty <= SPAWN.ty + 7; ty += 1) {
    for (let tx = SPAWN.tx - 7; tx <= SPAWN.tx + 7; tx += 1) {
      const d = Math.max(Math.abs(tx - SPAWN.tx), Math.abs(ty - SPAWN.ty));
      if (d <= 7) { tiles[ty * WORLD_W + tx] = d <= 2 ? T_MEADOW : T_GRASS; shade[ty * WORLD_W + tx] = rng(); }
    }
  }

  const features = [];
  function addFeature(kind, tx, ty) {
    const hp = NODE_HP[kind] || 1;
    features.push({
      kind, tx, ty,
      x: (tx + 0.5) * TILE, y: (ty + 0.5) * TILE,
      hp, maxHp: hp, variant: Math.floor(rng() * 3), phase: rng() * Math.PI * 2,
      regrow: 0, gone: false,
    });
  }
  for (let ty = 2; ty < WORLD_H - 2; ty += 1) {
    for (let tx = 2; tx < WORLD_W - 2; tx += 1) {
      const t = tiles[ty * WORLD_W + tx];
      const nearSpawn = Math.max(Math.abs(tx - SPAWN.tx), Math.abs(ty - SPAWN.ty)) <= 7;
      if (nearSpawn) continue;
      const r = rng();
      if (t === T_FOREST && r < 0.30) addFeature('tree', tx, ty);
      else if (t === T_GRASS && r < 0.05) addFeature('tree', tx, ty);
      else if (t === T_ROCK && r < 0.22) addFeature('rock', tx, ty);
      else if (t === T_MEADOW && r < 0.10) addFeature('bush', tx, ty);
      else if (t === T_GRASS && r < 0.10) addFeature('tuft', tx, ty);
      else if (t === T_FOREST && r < 0.06) addFeature('mushroom', tx, ty);
      else if (t === T_MEADOW && r < 0.05) addFeature('flower', tx, ty);
    }
  }
  // A friendly start: a pine, a berry bush and a boulder just outside the clearing.
  addFeature('tree', SPAWN.tx - 5, SPAWN.ty - 4);
  addFeature('tree', SPAWN.tx + 6, SPAWN.ty - 3);
  addFeature('bush', SPAWN.tx + 4, SPAWN.ty + 5);
  addFeature('rock', SPAWN.tx - 6, SPAWN.ty + 4);
  addFeature('tuft', SPAWN.tx + 3, SPAWN.ty - 6);
  addFeature('tuft', SPAWN.tx - 4, SPAWN.ty + 6);

  return {
    seed, rng, noise,
    tiles, shade, features,
    structures: [], // {kind:'campfire'|'wall'|'shelter', x, y, lit, fuel}
    time: START_TIME, day: 1,
    weather: { kind: 'clear', t: 0, until: 70 },
    wolves: [], rabbits: [], particles: [], floaters: [],
    stats: { gathered: 0, crafted: 0, kills: 0, chops: 0 },
    rainDrops: [],
    fireflies: [],
    announcedNight: false, announcedDawn: false,
  };
}

export function tileAt(world, px, py) {
  const tx = Math.floor(px / TILE); const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return T_ROCK;
  return world.tiles[ty * WORLD_W + tx];
}

export function shadeAt(world, px, py) {
  const tx = Math.floor(px / TILE); const ty = Math.floor(py / TILE);
  if (tx < 0 || ty < 0 || tx >= WORLD_W || ty >= WORLD_H) return 0.5;
  return world.shade[ty * WORLD_W + tx];
}

export function isWaterAt(world, x, y) { return tileAt(world, x, y) === T_WATER; }

// Solid things a walker bumps into: water, boulders, walls, tree trunks.
export function blockedAt(world, x, y, radius) {
  if (isWaterAt(world, x, y)) return true;
  for (const s of world.structures) {
    if (s.kind === 'wall' && Math.hypot(s.x - x, s.y - y) < 26 + radius) return true;
    if (s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < 30 + radius) return true;
  }
  for (const f of world.features) {
    if (f.gone) continue;
    if (f.kind === 'rock' && Math.hypot(f.x - x, f.y - y) < 18 + radius) return true;
    if (f.kind === 'tree' && Math.hypot(f.x - x, f.y - y) < 10 + radius) return true;
  }
  return false;
}

// What stops an animal: water and walls. Wolves and rabbits slip between
// the trunks the way real animals do, so they never wedge in the forest.
export function blockedAtCreature(world, x, y, radius) {
  if (isWaterAt(world, x, y)) return true;
  for (const s of world.structures) {
    if (s.kind === 'wall' && Math.hypot(s.x - x, s.y - y) < 26 + radius) return true;
    if (s.kind === 'shelter' && Math.hypot(s.x - x, s.y - y) < 30 + radius) return true;
  }
  return false;
}

export function nearestFeature(world, x, y, maxDist, kinds) {
  let best = null; let bestD = maxDist;
  for (const f of world.features) {
    if (f.gone || (kinds && !kinds.includes(f.kind))) continue;
    const d = Math.hypot(f.x - x, f.y - y);
    if (d < bestD) { best = f; bestD = d; }
  }
  return best;
}

export function nearestFire(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const s of world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

export function nearestStructure(world, x, y, kind, maxDist) {
  let best = null; let bestD = maxDist;
  for (const s of world.structures) {
    if (s.kind !== kind) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < bestD) { best = s; bestD = d; }
  }
  return best;
}

// Daylight factor 0 (deep night) .. 1 (noon). Dusk and dawn pass through amber.
export function daylight(world) {
  const t = world.time;
  if (t < DAY_START || t >= NIGHT_START + 3600) return 0;
  if (t < DAY_START + 3600) return (t - DAY_START) / 3600;
  if (t < NIGHT_START) return 1;
  return 1 - (t - NIGHT_START) / 3600;
}

export function isNight(world) { return daylight(world) < 0.25; }
export function isDusk(world) { const d = daylight(world); return d >= 0.25 && d < 0.75 && world.time > 12 * 3600; }

export function clockString(world) {
  const h = Math.floor(world.time / 3600) % 24;
  const m = Math.floor((world.time % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function addParticles(world, x, y, n, color, speed, life, size, up) {
  for (let i = 0; i < n; i += 1) {
    const a = world.rng() * Math.PI * 2;
    const s = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (up || 0),
      life: life * (0.6 + world.rng() * 0.7), maxLife: life,
      color, size: size * (0.7 + world.rng() * 0.6),
    });
  }
  if (world.particles.length > 420) world.particles.splice(0, world.particles.length - 420);
}

export function addFloater(world, x, y, text, color) {
  world.floaters.push({ x, y, text, color: color || '#fff', life: 1.4, maxLife: 1.4 });
  if (world.floaters.length > 24) world.floaters.shift();
}

// One simulation tick for everything that is not a creature: clock, weather,
// fires, regrowth, particles, and the player's four survival needs.
export function stepWorld(world, player, dt, audio) {
  const prevTime = world.time;
  world.time += (86400 / DAY_SECONDS) * dt;
  if (world.time >= 86400) { world.time -= 86400; world.day += 1; world.announcedNight = false; world.announcedDawn = false; }
  const hour = world.time / 3600;

  // Weather drifts on its own schedule.
  world.weather.t -= dt;
  if (world.weather.t <= 0) {
    const roll = world.rng();
    const next = roll < 0.55 ? 'clear' : roll < 0.72 ? 'cloud' : roll < 0.88 ? 'rain' : 'fog';
    world.weather = { kind: next, t: 45 + world.rng() * 60, until: 0 };
    if (next === 'rain') {
      for (let i = 0; i < 90; i += 1) {
        world.rainDrops.push({ x: world.rng() * 1400, y: world.rng() * 760, s: 520 + world.rng() * 260 });
      }
    }
  }
  if (world.weather.kind === 'rain') {
    for (const d of world.rainDrops) {
      d.y += d.s * dt; d.x -= d.s * 0.18 * dt;
      if (d.y > 760) { d.y = -20; d.x = world.rng() * 1500; }
    }
  }
  if (isNight(world) && world.fireflies.length < 26 && chance(world.rng, dt * 2)) {
    world.fireflies.push({ x: player.x + range(world.rng, -320, 320), y: player.y + range(world.rng, -220, 220), p: world.rng() * 6 });
  }
  for (const f of world.fireflies) f.p += dt;
  world.fireflies = world.fireflies.filter((f) => f.p < 9 && Math.hypot(f.x - player.x, f.y - player.y) < 520);

  // Day / night announcements.
  if (!world.announcedNight && hour >= 19.5 && hour < 20.5) {
    world.announcedNight = true;
    player.log.push('Night is coming. The wolves will hunt — stay near your fire.');
    if (audio) audio.nightSting();
  }
  if (!world.announcedDawn && hour >= 6 && hour < 7) {
    world.announcedDawn = true;
    player.log.push(`Day ${world.day} — you survived the night.`);
    if (audio) audio.daySting();
  }

  // Campfires burn down; rain hurries them.
  for (const s of world.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    s.fuel -= dt * (world.weather.kind === 'rain' ? 1.1 : 0.5);
    if (world.rng() < dt * 6) {
      world.particles.push({
        x: s.x + range(world.rng, -8, 8), y: s.y - 6, vx: range(world.rng, -6, 6), vy: -34 - world.rng() * 26,
        life: 0.7, maxLife: 0.7, color: pick(world.rng, ['#ffb347', '#ff7b2f', '#ffd97a']), size: 2.5 + world.rng() * 2,
      });
    }
    if (s.fuel <= 0) {
      s.lit = false; s.fuel = 0;
      player.log.push('Your campfire has gone out. Feed it wood (F) to relight it.');
    }
  }

  // Berry bushes and mushrooms grow back.
  for (const f of world.features) {
    if (!f.gone || f.regrow <= 0) continue;
    f.regrow -= dt;
    if (f.regrow <= 0) { f.gone = false; f.hp = f.maxHp; }
  }

  // Survival needs.
  const fire = nearestFire(world, player.x, player.y, 220);
  const shelter = nearestStructure(world, player.x, player.y, 'shelter', 70);
  const night = isNight(world);
  player.hunger = Math.max(0, player.hunger - HUNGER_DRAIN * dt);
  if (player.hunger <= 0) player.health -= STARVE_DPS * dt;
  if (fire) player.warmth = Math.min(100, player.warmth + WARMTH_NEAR_FIRE * dt);
  else if (shelter) player.warmth = Math.min(100, player.warmth + 6 * dt);
  else {
    if (night) player.warmth -= WARMTH_DRAIN_NIGHT * dt;
    if (world.weather.kind === 'rain') player.warmth -= WARMTH_DRAIN_RAIN * dt;
    player.warmth = Math.max(0, player.warmth);
  }
  if (player.warmth <= 0) player.health -= FREEZE_DPS * dt;
  if (shelter && player.health < 100) player.health = Math.min(100, player.health + 1.6 * dt);
  if (player.stamina < 100 && !player.sprinting) player.stamina = Math.min(100, player.stamina + 14 * dt);

  // Particles and floating texts age out.
  for (const p of world.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 26 * dt; p.life -= dt; }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floaters) { f.y -= 26 * dt; f.life -= dt; }
  world.floaters = world.floaters.filter((f) => f.life > 0);
  return prevTime;
}

// Harvest one hit on a node. Returns the yield (possibly empty) and whether
// the node is spent. Trees fall and vanish; bushes regrow after a while.
export function hitNode(world, feature, power) {
  feature.hp -= power;
  world.stats.chops += 1;
  const kind = feature.kind;
  const burst = { tree: ['#7fae5a', '#5d8a3c', '#b07a3e'], rock: ['#9aa0a8', '#7c828c'], bush: ['#d6456b', '#7fae5a'], tuft: ['#a8c686', '#c9d68a'], mushroom: ['#c9a86a', '#e8dcc0'] }[kind] || ['#fff'];
  addParticles(world, feature.x, feature.y - 8, kind === 'tree' ? 10 : 6, pick(world.rng, burst), 90, 0.6, 3, 30);
  if (feature.hp > 0) return { yield: {}, spent: false };
  const y = { ...(NODE_YIELD[kind] || {}) };
  world.stats.gathered += 1;
  addFloater(world, feature.x, feature.y - 26, Object.entries(y).map(([k, v]) => `+${v} ${k}`).join(' '), '#ffe9a8');
  feature.gone = true;
  if (kind === 'bush' || kind === 'mushroom') feature.regrow = 150;
  if (kind === 'tree') addParticles(world, feature.x, feature.y - 20, 16, '#7fae5a', 130, 0.9, 3, 40);
  return { yield: y, spent: true };
}
