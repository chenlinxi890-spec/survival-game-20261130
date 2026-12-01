// Emberfall — the four staged scenes behind ?shot=start|gather|dusk|night.
// Each one builds a real game state (the same world generator, the same
// rules, the same renderer) and then lets it breathe for a few seconds, so
// the screenshot is what a short game really looks like — never a mock-up.
// The gather scene actually chops a tree down through the real input path.
import { nearestFeature } from './world.js';
import { stepPlayer } from './entities.js';

const STEP = 1 / 30;

function poseWolf(world, x, y, phase) {
  world.wolves.push({
    kind: 'wolf', x, y, hp: 42, state: 'stalk', tx: x, ty: y,
    attackCd: 0, growled: true, phase: phase || 1, wanderT: 9,
  });
}

function poseRabbit(world, x, y, variant) {
  world.rabbits.push({
    kind: 'rabbit', x, y, hp: 12, state: 'graze', tx: x, ty: y,
    idleT: 9, phase: 0.6, variant: variant || 0,
  });
}

function lightFire(game, dx, dy) {
  const p = game.player;
  game.world.structures.push({ kind: 'campfire', x: p.x + dx, y: p.y + dy, lit: true, fuel: 85 });
}

function runPosed(game, seconds) {
  const n = Math.round(seconds / STEP);
  for (let i = 0; i < n; i += 1) game.poseStep(STEP);
}

// Drive the real gather path: aim at the tree and click, once per swing.
function chopScene(game, seconds) {
  const { world, player } = game;
  const tree = nearestFeature(world, player.x, player.y, 400, ['tree']);
  if (!tree) return;
  player.x = tree.x - 60; player.y = tree.y + 10;
  const n = Math.round(seconds / STEP);
  let nextSwing = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i * STEP;
    const fake = {
      keys: new Set(), pressed: new Set(),
      clicked: t >= nextSwing, clickedButton: 0,
      mouseX: tree.x - game.cam.x, mouseY: tree.y - game.cam.y,
    };
    if (fake.clicked) nextSwing = t + 0.7;
    stepPlayer(world, player, fake, { x: tree.x, y: tree.y }, STEP, game.audio);
    game.poseStep(STEP);
    game.centerCamera();
  }
}

export function stageShot(name, game) {
  const { world, player } = game;
  game.reset(game.seed);
  const w2 = game.world; const p2 = game.player;
  const px = p2.x; const py = p2.y;

  if (name === 'gather') {
    w2.time = 14.5 * 3600;
    w2.weather = { kind: 'clear', t: 90, until: 0 };
    p2.tools.axe = true;
    p2.inv.wood = 4; p2.inv.stone = 3; p2.inv.fiber = 2; p2.inv.berries = 3;
    p2.hunger = 82; p2.warmth = 96;
    lightFire(game, 150, 90);
    chopScene(game, 8);
    // Pose the threat against the player's final spot, clear of the minimap.
    poseWolf(w2, p2.x + 300, p2.y - 170, 2.2);
    poseRabbit(w2, p2.x - 260, p2.y + 150, 0);
    poseRabbit(w2, p2.x + 250, p2.y + 190, 1);
    return { screen: 'play' };
  }

  if (name === 'dusk') {
    w2.time = 20.333 * 3600; // 20:20 — amber dusk, wolves already out
    w2.weather = { kind: 'cloud', t: 90, until: 0 };
    p2.tools.axe = true; p2.tools.spear = true;
    p2.inv.wood = 11; p2.inv.stone = 6; p2.inv.fiber = 4; p2.inv.berries = 2; p2.inv.cooked = 1;
    p2.health = 88; p2.hunger = 62; p2.warmth = 61;
    lightFire(game, 90, 60);
    w2.structures.push({ kind: 'wall', x: px - 150, y: py - 120, lit: false, fuel: 0 });
    w2.structures.push({ kind: 'wall', x: px - 60, y: py - 150, lit: false, fuel: 0 });
    poseWolf(w2, px + 250, py - 170, 1.4);
    poseWolf(w2, px + 310, py + 60, 3.1);
    poseRabbit(w2, px - 240, py + 90, 1);
    p2.faceX = 0.8; p2.faceY = -0.6;
    runPosed(game, 3);
    return { screen: 'play' };
  }

  if (name === 'night') {
    w2.time = 22 * 3600;
    w2.weather = { kind: 'rain', t: 90, until: 0 };
    for (let i = 0; i < 90; i += 1) {
      w2.rainDrops.push({ x: w2.rng() * 1400, y: w2.rng() * 760, s: 520 + w2.rng() * 260 });
    }
    p2.tools.axe = true; p2.tools.spear = true; p2.tools.torch = true; p2.torchLit = true;
    p2.inv.wood = 12; p2.inv.stone = 6; p2.inv.berries = 4; p2.inv.cooked = 1; p2.inv.meat = 2; p2.inv.hide = 2;
    p2.health = 78; p2.hunger = 55; p2.warmth = 34;
    lightFire(game, 80, 50);
    w2.structures.push({ kind: 'shelter', x: px - 170, y: py + 80, lit: false, fuel: 0 });
    poseWolf(w2, px + 230, py - 150, 0.8);
    poseWolf(w2, px + 290, py + 90, 2.6);
    poseWolf(w2, px - 260, py - 90, 4.4);
    p2.faceX = 0.9; p2.faceY = 0.4;
    p2.log.push('Rain hammers down. The fire is all that stands between you and the dark.');
    runPosed(game, 2.5);
    return { screen: 'play' };
  }

  // start: a bright first morning, fire already lit, the valley ahead.
  w2.time = 8 * 3600;
  w2.weather = { kind: 'clear', t: 90, until: 0 };
  p2.tools.axe = true;
  p2.inv.wood = 6; p2.inv.stone = 4; p2.inv.fiber = 2; p2.inv.berries = 3;
  p2.hunger = 92; p2.warmth = 96;
  lightFire(game, 110, 70);
  poseRabbit(w2, px - 200, py + 140, 0);
  poseRabbit(w2, px + 240, py - 120, 1);
  p2.faceX = 0.7; p2.faceY = 0.7;
  runPosed(game, 3);
  return { screen: 'play' };
}
