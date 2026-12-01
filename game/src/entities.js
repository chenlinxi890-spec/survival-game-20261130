// Emberfall — the living things: the survivor, the wolves that hunt at
// night, and the rabbits that feed a hungry player. Movement, combat and
// the little AI that makes the valley feel alive.
import {
  TILE, WORLD_W, WORLD_H, PLAYER_SPEED, PLAYER_SPRINT, PLAYER_RADIUS, REACH,
  SWING_SECONDS, WOLF, RABBIT, SPEAR_DAMAGE, AXE_DAMAGE, FIST_DAMAGE,
  STAMINA_DRAIN_SPRINT, TOOL_BONUS, FOOD, ITEM_NAMES,
} from './config.js';
import { blockedAt, blockedAtCreature, isWaterAt, nearestFire, addParticles, addFloater, hitNode, isNight } from './world.js';
import { range, pick } from './random.js';
import { axis } from './input.js';

export function createPlayer(world) {
  const sx = (55 + 0.5) * TILE; const sy = (55 + 0.5) * TILE;
  return {
    x: sx, y: sy, dir: 1, faceX: 0, faceY: 1, moving: false, sprinting: false,
    health: 100, hunger: 100, stamina: 100, warmth: 100,
    inv: { wood: 0, stone: 0, fiber: 0, berries: 2, mushroom: 0, meat: 0, cooked: 0, hide: 0 },
    tools: { axe: false, spear: false, torch: false },
    torchLit: false,
    swing: 0, swingKind: null, swingTarget: null, hurtFlash: 0,
    selected: 0, // hotbar slot
    log: ['Day 1 — gather wood and stone before dark. Press C to craft.'],
    dead: false, deadReason: '',
    walkPhase: 0,
  };
}

function moveWithCollision(world, e, dx, dy, radius, ghost) {
  const blocked = ghost ? blockedAtCreature : blockedAt;
  // Small sub-steps so a walker slides around trunks instead of stopping
  // dead on them; when fully wedged, sidestep perpendicular to the push.
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 4));
  const sx = dx / steps; const sy = dy / steps;
  for (let i = 0; i < steps; i += 1) {
    const ox = e.x; const oy = e.y;
    if (!blocked(world, e.x + sx, e.y, radius)) e.x += sx;
    if (!blocked(world, e.x, e.y + sy, radius)) e.y += sy;
    if (e.x === ox && e.y === oy && (sx !== 0 || sy !== 0)) {
      const px = sy !== 0 ? Math.sign(sy) * 4 : 0;
      const py = sx !== 0 ? -Math.sign(sx) * 4 : 4;
      if (!blocked(world, e.x + px, e.y + py, radius)) { e.x += px; e.y += py; }
      else if (!blocked(world, e.x - px, e.y - py, radius)) { e.x -= px; e.y -= py; }
    }
  }
  e.x = Math.max(20, Math.min(WORLD_W * TILE - 20, e.x));
  e.y = Math.max(20, Math.min(WORLD_H * TILE - 20, e.y));
}

function nearestWolf(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const w of world.wolves) {
    const d = Math.hypot(w.x - x, w.y - y);
    if (d < bestD) { best = w; bestD = d; }
  }
  return best;
}

function nearestRabbit(world, x, y, maxDist) {
  let best = null; let bestD = maxDist;
  for (const r of world.rabbits) {
    const d = Math.hypot(r.x - x, r.y - y);
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
}

// What the player's click means right now: a node to work, a wolf to hit,
// or empty air (a swing that still scares rabbits).
export function aimTarget(world, player, mouseWorld) {
  const wolves = world.wolves.filter((w) => Math.hypot(w.x - player.x, w.y - player.y) < REACH + 20);
  let wolf = null; let wd = Infinity;
  for (const w of wolves) {
    const d = Math.hypot(w.x - mouseWorld.x, w.y - mouseWorld.y);
    if (d < wd) { wolf = w; wd = d; }
  }
  if (wolf && wd < 60) return { type: 'wolf', target: wolf };
  const rabbit = nearestRabbit(world, mouseWorld.x, mouseWorld.y, 46);
  if (rabbit && Math.hypot(rabbit.x - player.x, rabbit.y - player.y) < REACH + 20) return { type: 'rabbit', target: rabbit };
  let node = null; let nd = Infinity;
  for (const f of world.features) {
    if (f.gone || f.kind === 'flower') continue;
    const d = Math.hypot(f.x - mouseWorld.x, f.y - mouseWorld.y);
    const pd = Math.hypot(f.x - player.x, f.y - player.y);
    if (pd < REACH && d < nd) { node = f; nd = d; }
  }
  if (node && nd < 52) return { type: 'node', target: node };
  return { type: 'air', target: null };
}

function applyYield(player, y) {
  for (const [k, v] of Object.entries(y)) player.inv[k] = (player.inv[k] || 0) + v;
}

export function eatFood(player, key, audio) {
  const count = player.inv[key] || 0;
  if (count <= 0) return false;
  const f = FOOD[key];
  if (!f) return false;
  player.inv[key] -= 1;
  player.hunger = Math.min(100, player.hunger + f.hunger);
  player.health = Math.max(0, Math.min(100, player.health + f.health));
  if (audio) audio.eat();
  return true;
}

export function stepPlayer(world, player, input, mouseWorld, dt, audio) {
  if (player.dead) return;
  if (player.hurtFlash > 0) player.hurtFlash -= dt;
  if (player.swing > 0) player.swing -= dt;

  // Movement.
  const mx = axis(input, 'KeyA', 'KeyD') + axis(input, 'ArrowLeft', 'ArrowRight');
  const my = axis(input, 'KeyW', 'KeyS') + axis(input, 'ArrowUp', 'ArrowDown');
  const wantSprint = (input.keys.has('ShiftLeft') || input.keys.has('ShiftRight')) && player.stamina > 1;
  player.sprinting = wantSprint && (mx !== 0 || my !== 0);
  const speed = player.sprinting ? PLAYER_SPRINT : PLAYER_SPEED;
  if (mx !== 0 || my !== 0) {
    const len = Math.hypot(mx, my);
    moveWithCollision(world, player, (mx / len) * speed * dt, (my / len) * speed * dt, PLAYER_RADIUS);
    player.moving = true;
    player.walkPhase += dt * (player.sprinting ? 13 : 9);
    player.dir = mx !== 0 ? Math.sign(mx) : player.dir;
    if (player.sprinting) player.stamina = Math.max(0, player.stamina - STAMINA_DRAIN_SPRINT * dt);
  } else player.moving = false;

  // Face the mouse.
  const dx = mouseWorld.x - player.x; const dy = mouseWorld.y - player.y;
  if (Math.hypot(dx, dy) > 4) { player.faceX = dx / Math.hypot(dx, dy); player.faceY = dy / Math.hypot(dx, dy); }

  // Hotbar keys and eating.
  for (let i = 0; i < 5; i += 1) {
    if (input.pressed.has(`Digit${i + 1}`)) player.selected = i;
  }
  if (input.pressed.has('KeyQ')) {
    const food = player.selected === 3 ? 'berries' : player.selected === 4 ? 'cooked' : null;
    if (food) { if (!eatFood(player, food, audio)) player.log.push(`No ${ITEM_NAMES[food].toLowerCase()} left.`); }
  }
  if (input.pressed.has('Digit3') || input.pressed.has('KeyT')) {
    if (player.tools.torch) { player.torchLit = !player.torchLit; player.log.push(player.torchLit ? 'Torch lit.' : 'Torch put out.'); }
  }

  // Feed the fire / relight it.
  if (input.pressed.has('KeyF')) {
    const fire = nearestFire(world, player.x, player.y, 130);
    const dead = world.structures.find((s) => s.kind === 'campfire' && !s.lit && Math.hypot(s.x - player.x, s.y - player.y) < 130);
    if (fire && player.inv.wood >= 5) {
      player.inv.wood -= 5; fire.fuel = Math.min(100, fire.fuel + 50);
      player.log.push('You feed the campfire. It burns bright again.');
      if (audio) audio.fireIgnite();
    } else if (dead && player.inv.wood >= 1) {
      player.inv.wood -= 1; dead.lit = true; dead.fuel = 60;
      player.log.push('You relight the campfire.');
      if (audio) audio.fireIgnite();
    } else if (fire || dead) player.log.push('Not enough wood — you need 5 to feed the fire, 1 to relight it.');
  }

  // Swing: gather, mine, pick — or strike a wolf.
  if (input.clicked && player.swing <= 0) {
    const aim = aimTarget(world, player, mouseWorld);
    player.swing = SWING_SECONDS;
    player.swingKind = aim.type;
    player.swingTarget = aim.target;
    if (aim.type === 'node') {
      const node = aim.target;
      const power = node.kind === 'tree' ? (player.tools.axe ? TOOL_BONUS.axe : TOOL_BONUS.none) : 1;
      const res = hitNode(world, node, power);
      applyYield(player, res.yield);
      if (audio) (node.kind === 'rock' ? audio.mine() : audio.chop());
      if (res.spent && node.kind === 'tree') player.log.push('The pine comes down. +2 wood.');
      if (res.spent && node.kind === 'rock') player.log.push('You pry loose stone. +2 stone.');
      if (res.spent && node.kind === 'bush') player.log.push('Berries picked. Eat them with Q (slot 4).');
    } else if (aim.type === 'wolf' || aim.type === 'rabbit') {
      const target = aim.target;
      const dmg = player.tools.spear ? SPEAR_DAMAGE : player.tools.axe ? AXE_DAMAGE : FIST_DAMAGE;
      target.hp -= dmg;
      const kx = (target.x - player.x) / Math.max(1, Math.hypot(target.x - player.x, target.y - player.y));
      const ky = (target.y - player.y) / Math.max(1, Math.hypot(target.x - player.x, target.y - player.y));
      target.x += kx * 26; target.y += ky * 26;
      addParticles(world, target.x, target.y, 8, '#c25b4e', 110, 0.5, 3, 20);
      addFloater(world, target.x, target.y - 20, `-${dmg}`, '#ff8a7a');
      if (audio) audio.chop();
      if (target.hp <= 0) killCreature(world, player, target, audio);
    } else if (audio) audio.chop();
  }

  // Wolves already biting, starvation and freezing can end the run.
  if (player.health <= 0) {
    player.dead = true;
    player.deadReason = player.hunger <= 0 ? 'starved' : player.warmth <= 0 ? 'froze' : 'slain';
  }
}

function killCreature(world, player, target, audio) {
  if (target.kind === 'wolf') {
    world.wolves = world.wolves.filter((w) => w !== target);
    world.stats.kills += 1;
    applyYield(player, { meat: WOLF.meat, hide: WOLF.hide });
    addFloater(world, target.x, target.y - 30, '+2 meat  +1 hide', '#ffe9a8');
    player.log.push('Wolf slain. +2 raw meat, +1 hide.');
    if (audio) audio.wolfDie();
  } else {
    world.rabbits = world.rabbits.filter((r) => r !== target);
    applyYield(player, { meat: RABBIT.meat });
    addFloater(world, target.x, target.y - 30, '+1 meat', '#ffe9a8');
    if (audio) audio.pickup();
  }
}

// --- Wolves ---

export function spawnWolf(world, player, nearX, nearY) {
  const a = world.rng() * Math.PI * 2;
  const d = 430 + world.rng() * 160;
  let x = (nearX ?? player.x) + Math.cos(a) * d;
  let y = (nearY ?? player.y) + Math.sin(a) * d;
  x = Math.max(30, Math.min(WORLD_W * TILE - 30, x));
  y = Math.max(30, Math.min(WORLD_H * TILE - 30, y));
  if (isWaterAt(world, x, y)) return;
  world.wolves.push({
    kind: 'wolf', x, y, hp: WOLF.hp, state: 'stalk', tx: x, ty: y,
    attackCd: 0, growled: false, phase: world.rng() * 6, wanderT: 0,
  });
}

export function stepWolves(world, player, dt, audio) {
  // Night brings the pack. Dawn sends them home.
  const night = isNight(world);
  const want = night ? Math.min(2 + Math.floor(world.day / 2), 5) : 0;
  if (world.wolves.length < want && world.rng() < dt * 0.55) spawnWolf(world, player);
  if (!night) {
    for (const w of world.wolves) {
      w.state = 'flee';
      const dx = w.x - player.x; const dy = w.y - player.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      moveWithCollision(world, w, (dx / len) * 190 * dt, (dy / len) * 190 * dt, 12, true);
    }
    world.wolves = world.wolves.filter((w) => Math.hypot(w.x - player.x, w.y - player.y) < 700);
    return;
  }
  const fire = nearestFire(world, player.x, player.y, 9999);
  const fireDist = fire ? Math.hypot(fire.x - player.x, fire.y - player.y) : Infinity;
  for (const w of world.wolves) {
    w.attackCd -= dt;
    const dPlayer = Math.hypot(w.x - player.x, w.y - player.y);
    const dFire = fire ? Math.hypot(w.x - fire.x, w.y - fire.y) : Infinity;
    const playerSafe = fireDist < 150;
    if (w.hp < 14) w.state = 'flee';
    else if (dPlayer < WOLF.attackRange) w.state = 'attack';
    else if (playerSafe) w.state = dFire < 190 ? 'stalk' : 'chase';
    else if (dPlayer < 340) w.state = 'chase';
    else w.state = 'stalk';

    if (w.state === 'flee') {
      const dx = w.x - player.x; const dy = w.y - player.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      moveWithCollision(world, w, (dx / len) * 200 * dt, (dy / len) * 200 * dt, 12, true);
    } else if (w.state === 'chase') {
      const dx = player.x - w.x; const dy = player.y - w.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      moveWithCollision(world, w, (dx / len) * WOLF.speed * dt, (dy / len) * WOLF.speed * dt, 12, true);
      if (!w.growled && dPlayer < 300) { w.growled = true; if (audio) audio.growl(); }
    } else if (w.state === 'stalk') {
      w.wanderT -= dt;
      if (w.wanderT <= 0) {
        w.wanderT = 1.6 + world.rng() * 1.6;
        const a = Math.atan2(player.y - w.y, player.x - w.x) + range(world.rng, -1.2, 1.2);
        const r = 230 + world.rng() * 70;
        w.tx = player.x + Math.cos(a) * r; w.ty = player.y + Math.sin(a) * r;
      }
      const dx = w.tx - w.x; const dy = w.ty - w.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      if (len > 12) moveWithCollision(world, w, (dx / len) * WOLF.stalkSpeed * dt, (dy / len) * WOLF.stalkSpeed * dt, 12, true);
    } else if (w.state === 'attack') {
      if (w.attackCd <= 0 && !player.dead) {
        w.attackCd = WOLF.attackCooldown;
        player.health -= WOLF.damage;
        player.hurtFlash = 0.5;
        addFloater(world, player.x, player.y - 30, `-${WOLF.damage}`, '#ff6b5e');
        player.log.push('A wolf bites you! Drive it off with your spear (click).');
        if (audio) audio.hurt();
        if (player.health <= 0) { player.dead = true; player.deadReason = 'slain'; }
      }
    }
    w.phase += dt * (w.state === 'chase' ? 11 : 6);
  }
}

// --- Rabbits ---

export function spawnRabbit(world, player) {
  const a = world.rng() * Math.PI * 2;
  const d = 200 + world.rng() * 320;
  const x = Math.max(30, Math.min(WORLD_W * TILE - 30, player.x + Math.cos(a) * d));
  const y = Math.max(30, Math.min(WORLD_H * TILE - 30, player.y + Math.sin(a) * d));
  if (isWaterAt(world, x, y)) return;
  world.rabbits.push({ kind: 'rabbit', x, y, hp: RABBIT.hp, state: 'graze', tx: x, ty: y, idleT: 1 + world.rng() * 2, phase: world.rng() * 6 });
}

export function stepRabbits(world, player, dt) {
  const want = isNight(world) ? 2 : 5;
  if (world.rabbits.length < want && world.rng() < dt * 0.8) spawnRabbit(world, player);
  for (const r of world.rabbits) {
    const dPlayer = Math.hypot(r.x - player.x, r.y - player.y);
    const wolf = nearestWolf(world, r.x, r.y, 170);
    if (dPlayer < 130 || wolf) {
      r.state = 'flee';
      const from = wolf || player;
      const dx = r.x - from.x; const dy = r.y - from.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      moveWithCollision(world, r, (dx / len) * RABBIT.speed * dt, (dy / len) * RABBIT.speed * dt, 8, true);
    } else {
      r.state = 'graze';
      r.idleT -= dt;
      if (r.idleT <= 0) {
        r.idleT = 1.5 + world.rng() * 2.5;
        const a = world.rng() * Math.PI * 2;
        r.tx = r.x + Math.cos(a) * 60; r.ty = r.y + Math.sin(a) * 60;
      }
      const dx = r.tx - r.x; const dy = r.ty - r.y;
      const len = Math.hypot(dx, dy);
      if (len > 8) moveWithCollision(world, r, (dx / len) * 34 * dt, (dy / len) * 34 * dt, 8, true);
    }
    r.phase += dt * (r.state === 'flee' ? 16 : 4);
  }
  world.rabbits = world.rabbits.filter((r) => Math.hypot(r.x - player.x, r.y - player.y) < 800);
}
