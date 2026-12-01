// Emberfall — the game itself: the loop, the screens, crafting, placement,
// and the camera. It wires world.js, entities.js, render.js and input.js
// together and nothing else.
import { VIEW_W, VIEW_H, TILE, WORLD_W, WORLD_H, RECIPES, ITEM_NAMES } from './config.js';
import { createWorld, stepWorld, nearestFire, nearestFeature, isWaterAt, isNight } from './world.js';
import { createPlayer, stepPlayer, stepWolves, stepRabbits, eatFood } from './entities.js';
import { createInput, endFrame } from './input.js';
import { createAudio } from './audio.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const CRAFT_PANEL = { w: 330, h: 66 + RECIPES.length * 52, x: VIEW_W - 330 - 16, y: 170 };

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.input = createInput(canvas);
    this.audio = createAudio();
    this.seed = opts.seed ?? Math.floor(Math.random() * 100000);
    this.time = 0;
    this.screen = 'title';
    this.craftOpen = false;
    this.craftHover = -1;
    this.placing = null;
    this.hint = '';
    this.shotMode = !!opts.shot;
    this.cam = { x: 0, y: 0 };
    this.reset(this.seed);
    if (opts.shot) {
      stageShot(opts.shot, this);
      this.screen = 'play';
      window.__shotReady = true;
    }
    this.centerCamera();
  }

  reset(seed) {
    this.seed = seed;
    this.world = createWorld(seed);
    this.player = createPlayer(this.world);
    this.screen = 'title';
    this.craftOpen = false;
    this.placing = null;
    this.centerCamera();
  }

  centerCamera() {
    const p = this.player;
    this.cam.x = Math.max(0, Math.min(WORLD_W * TILE - VIEW_W, p.x - VIEW_W / 2));
    this.cam.y = Math.max(0, Math.min(WORLD_H * TILE - VIEW_H, p.y - VIEW_H / 2));
  }

  mouseWorld() {
    return { x: this.input.mouseX + this.cam.x, y: this.input.mouseY + this.cam.y };
  }

  // One fixed simulation step, shared by live play and the screenshot stager.
  update(dt) {
    const { world, player, input } = this;
    if (this.screen !== 'play') return;
    if (player.dead) {
      stepWorld(world, player, dt, this.audio);
      if (input.pressed.has('KeyR')) this.reset(Math.floor(Math.random() * 100000));
      return;
    }
    if (input.pressed.has('Escape')) {
      if (this.placing) this.placing = null;
      else if (this.craftOpen) this.craftOpen = false;
      else this.screen = 'paused';
    }
    if (this.screen === 'paused') {
      if (input.pressed.has('Escape')) this.screen = 'play';
      return;
    }
    if (input.pressed.has('KeyM')) {
      const muted = this.audio.toggleMute();
      player.log.push(muted ? 'Sound off.' : 'Sound on.');
    }
    if (input.pressed.has('KeyC')) {
      this.craftOpen = !this.craftOpen;
      if (this.craftOpen) this.placing = null;
    }
    if (this.placing) this.handlePlacement();
    else if (this.craftOpen) this.handleCraftPanel();
    else this.handleHotbarClick();
    stepWorld(world, player, dt, this.audio);
    stepPlayer(world, player, input, this.mouseWorld(), dt, this.audio);
    stepWolves(world, player, dt, this.audio);
    stepRabbits(world, player, dt);
    this.centerCamera();
    this.updateHint();
    const fire = nearestFire(world, player.x, player.y, 420);
    this.audio.setFireLevel(fire ? 1 - Math.hypot(fire.x - player.x, fire.y - player.y) / 420 : 0);
  }

  // A light step used by the screenshot stager: world ticks (fire, weather,
  // needs) but creatures stay exactly where the scene posed them.
  poseStep(dt) {
    stepWorld(this.world, this.player, dt, this.audio);
    for (const w of this.world.wolves) w.phase += dt * 6;
    for (const r of this.world.rabbits) r.phase += dt * 4;
    this.player.walkPhase += dt * 2;
    this.centerCamera();
  }

  handleHotbarClick() {
    const { input, player } = this;
    if (!input.clicked || input.clickedButton !== 0) return;
    const bw = 62; const gap = 8; const total = 5 * bw + 4 * gap;
    const hx = (VIEW_W - total) / 2; const hy = VIEW_H - 66;
    if (input.mouseY < hy || input.mouseY > hy + 52) return;
    const i = Math.floor((input.mouseX - hx) / (bw + gap));
    if (i < 0 || i > 4 || input.mouseX - hx - i * (bw + gap) > bw) return;
    player.selected = i;
    if (i === 3) eatFood(player, 'berries', this.audio);
    if (i === 4) eatFood(player, 'cooked', this.audio);
    input.clicked = false;
  }

  handleCraftPanel() {
    const { input, player } = this;
    const mx = input.mouseX; const my = input.mouseY;
    this.craftHover = -1;
    if (mx >= CRAFT_PANEL.x && mx <= CRAFT_PANEL.x + CRAFT_PANEL.w && my >= CRAFT_PANEL.y && my <= CRAFT_PANEL.y + CRAFT_PANEL.h) {
      const i = Math.floor((my - CRAFT_PANEL.y - 40) / 52);
      if (i >= 0 && i < RECIPES.length) this.craftHover = i;
    }
    if (input.clicked && input.clickedButton === 0 && this.craftHover >= 0) {
      this.craftRecipe(RECIPES[this.craftHover]);
      input.clicked = false;
    }
  }

  canAfford(recipe) {
    return Object.entries(recipe.cost).every(([k, v]) => (this.player.inv[k] || 0) >= v);
  }

  craftRecipe(recipe) {
    const { player, world } = this;
    if (recipe.id === 'axe' && player.tools.axe) { player.log.push('You already have an axe.'); this.audio.denied(); return; }
    if (recipe.id === 'spear' && player.tools.spear) { player.log.push('You already have a spear.'); this.audio.denied(); return; }
    if (recipe.id === 'torch' && player.tools.torch) { player.log.push('You already have a torch.'); this.audio.denied(); return; }
    if (recipe.needsFire && !nearestFire(world, player.x, player.y, 260)) {
      player.log.push('You need a lit campfire nearby to cook.'); this.audio.denied(); return;
    }
    if (!this.canAfford(recipe)) {
      const missing = Object.entries(recipe.cost).filter(([k, v]) => (player.inv[k] || 0) < v).map(([k, v]) => `${v - (player.inv[k] || 0)} more ${ITEM_NAMES[k]}`).join(', ');
      player.log.push(`Not enough: ${missing}.`); this.audio.denied(); return;
    }
    if (recipe.place) {
      this.placing = recipe.id;
      this.craftOpen = false;
      player.log.push(`Placing ${recipe.name} — click a spot near you. Right-click to cancel.`);
      return;
    }
    for (const [k, v] of Object.entries(recipe.cost)) player.inv[k] -= v;
    if (recipe.id === 'axe') player.tools.axe = true;
    if (recipe.id === 'spear') player.tools.spear = true;
    if (recipe.id === 'torch') { player.tools.torch = true; player.torchLit = true; }
    if (recipe.id === 'cooked') player.inv.cooked += 1;
    world.stats.crafted += 1;
    player.log.push(`Crafted ${recipe.name}.`);
    this.audio.craft();
  }

  handlePlacement() {
    const { input, player, world } = this;
    if (input.clicked && input.clickedButton === 2) { this.placing = null; input.clicked = false; return; }
    if (!input.clicked || input.clickedButton !== 0) return;
    input.clicked = false;
    const recipe = RECIPES.find((r) => r.id === this.placing);
    const m = this.mouseWorld();
    const dPlayer = Math.hypot(m.x - player.x, m.y - player.y);
    if (dPlayer > 220) { player.log.push('Too far away — build closer to yourself.'); this.audio.denied(); return; }
    if (isWaterAt(world, m.x, m.y)) { player.log.push('You cannot build on water.'); this.audio.denied(); return; }
    if (nearestFeature(world, m.x, m.y, 46, ['tree', 'rock'])) { player.log.push('Something is in the way.'); this.audio.denied(); return; }
    if (!this.canAfford(recipe)) { player.log.push('Not enough materials.'); this.audio.denied(); return; }
    for (const [k, v] of Object.entries(recipe.cost)) player.inv[k] -= v;
    const structure = { kind: recipe.id, x: m.x, y: m.y, lit: recipe.id === 'campfire', fuel: 100 };
    world.structures.push(structure);
    world.stats.crafted += 1;
    if (recipe.id === 'campfire') {
      player.log.push('Campfire built! Its light keeps the wolves back.');
      this.audio.fireIgnite();
    } else {
      player.log.push(`${recipe.name} built.`);
      this.audio.place();
    }
    this.placing = null;
  }

  updateHint() {
    const { world, player } = this;
    if (this.placing) { this.hint = 'Click to place — right-click to cancel'; return; }
    if (this.craftOpen) { this.hint = 'Click a recipe to craft it'; return; }
    const m = this.mouseWorld();
    const node = nearestFeature(world, m.x, m.y, 60, ['tree', 'rock', 'bush', 'tuft', 'mushroom']);
    if (node && Math.hypot(node.x - player.x, node.y - player.y) < 90) {
      const verb = { tree: 'chop the pine', rock: 'mine the boulder', bush: 'pick berries', tuft: 'gather fiber', mushroom: 'pick mushrooms' }[node.kind];
      this.hint = `Click to ${verb}`;
      return;
    }
    const wolf = world.wolves.find((w) => Math.hypot(w.x - player.x, w.y - player.y) < 320);
    if (wolf) { this.hint = 'Wolf! Click to strike — or run for your fire'; return; }
    const fire = nearestFire(world, player.x, player.y, 130);
    if (fire && player.inv.wood >= 5) { this.hint = 'F — feed the campfire (+50 fuel)'; return; }
    const deadFire = world.structures.find((s) => s.kind === 'campfire' && !s.lit && Math.hypot(s.x - player.x, s.y - player.y) < 130);
    if (deadFire && player.inv.wood >= 1) { this.hint = 'F — relight the campfire (1 wood)'; return; }
    if (isNight(world) && !fire) { this.hint = 'Night! Build a campfire (C) or find shelter'; return; }
    if (player.hunger < 30) { this.hint = 'Hungry — press Q to eat (slot 4: berries)'; return; }
    this.hint = 'WASD move  •  Click to gather  •  C craft';
  }

  frame(now) {
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000 || 0.016);
    this.last = now;
    this.time += dt;
    const { input } = this;
    if (this.screen === 'title') {
      if (input.anyKey || input.clicked) {
        this.screen = 'play';
        this.audio.resume();
        this.player.log.push('Day 1 — gather wood and stone before dark. Press C to craft.');
      }
    } else {
      if (this.shotMode) this.poseStep(dt);
      else this.update(dt);
    }
    if (!this.shotMode) this.centerCamera();
    render(this.ctx, this);
    endFrame(input);
    input.anyKey = false;
  }

  run() {
    const loop = (now) => { this.frame(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}

async function boot() {
  const canvas = document.getElementById('game');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = params.get('seed') ? parseInt(params.get('seed'), 10) : undefined;
  const game = new Game(canvas, { shot, seed });
  if (params.get('test')) {
    const { runSelfTest } = await import('./selftest.js');
    const res = runSelfTest(game);
    document.title = `SELFTEST ${JSON.stringify(res)}`;
  }
  game.run();
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
