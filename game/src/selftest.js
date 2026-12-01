// Emberfall — a scripted play-through used only by ?test=1: it drives the
// real input path (move, chop, craft, place, eat, fight, survive a night)
// with synthetic input and reports what happened, so a headless run can
// prove the game plays instead of only rendering.
import { nearestFeature } from './world.js';
import { stepWorld } from './world.js';
import { stepPlayer, stepWolves, stepRabbits, spawnWolf, eatFood } from './entities.js';

function fakeInput() {
  return { keys: new Set(), pressed: new Set(), clicked: false, clickedButton: 0, mouseX: 640, mouseY: 360 };
}

function idleSteps(world, player, n, aim) {
  for (let i = 0; i < n; i += 1) stepPlayer(world, player, fakeInput(), aim || { x: player.x + 50, y: player.y }, 1 / 30, null);
}

export function runSelfTest(game) {
  const out = {};
  const { world, player } = game;
  try {
    // 1. Walk right for two seconds.
    const x0 = player.x;
    const walk = fakeInput(); walk.keys.add('KeyD');
    for (let i = 0; i < 60; i += 1) stepPlayer(world, player, walk, { x: player.x + 50, y: player.y }, 1 / 30, null);
    out.movedRight = Math.round(player.x - x0);

    // 2. Chop the nearest pine with the axe.
    player.tools.axe = true;
    const tree = nearestFeature(world, player.x, player.y, 600, ['tree']);
    out.treeFound = !!tree;
    if (tree) {
      player.x = tree.x - 60; player.y = tree.y + 10;
      const wood0 = player.inv.wood;
      for (let s = 0; s < 6; s += 1) {
        const inp = fakeInput(); inp.clicked = true;
        stepPlayer(world, player, inp, { x: tree.x, y: tree.y }, 1 / 30, null);
        idleSteps(world, player, 20, { x: tree.x, y: tree.y });
      }
      out.woodGained = player.inv.wood - wood0;
      out.treeGone = tree.gone;
    }

    // 3. Craft a campfire and place it.
    player.inv.wood += 20; player.inv.stone += 10;
    game.craftRecipe({ id: 'campfire', name: 'Campfire', cost: { wood: 8, stone: 4 }, place: true });
    out.placing = game.placing;
    const place = fakeInput(); place.clicked = true; place.mouseX = 700; place.mouseY = 300;
    game.input = place;
    game.handlePlacement();
    const fire = world.structures.find((s) => s.kind === 'campfire');
    out.fireBuilt = !!fire && fire.lit;
    out.fireFuel = fire ? Math.round(fire.fuel) : 0;

    // 4. Eat berries.
    player.hunger = 50; player.inv.berries = 2;
    out.ate = eatFood(player, 'berries', null);
    out.hungerAfterEat = Math.round(player.hunger);

    // 5. A wolf hunts the player away from the fire, then dies to the spear.
    player.tools.spear = true;
    player.health = 100;
    player.x += 900; player.y += 300; // well clear of the firelight
    // One wolf close by, placed by hand so the chase is a straight line.
    world.wolves.push({
      kind: 'wolf', x: player.x + 200, y: player.y, hp: 42, state: 'stalk',
      tx: player.x + 200, ty: player.y, attackCd: 0, growled: true, phase: 0, wanderT: 0,
    });
    const wolf = world.wolves[0];
    world.time = 21 * 3600;
    for (let i = 0; i < 150; i += 1) stepWolves(world, player, 1 / 30, null);
    out.wolfState = wolf ? wolf.state : 'none';
    out.healthAfterWolf = Math.round(player.health);
    out.wolvesBeforeKill = world.wolves.length;
    if (wolf) {
      player.x = wolf.x - 40; player.y = wolf.y;
      for (let s = 0; s < 4 && world.wolves.length > 0; s += 1) {
        const inp = fakeInput(); inp.clicked = true;
        stepPlayer(world, player, inp, { x: wolf.x, y: wolf.y }, 1 / 30, null);
        idleSteps(world, player, 20, { x: wolf.x, y: wolf.y });
      }
    }
    out.wolvesAfterKill = world.wolves.length;
    out.wolfKilled = out.wolvesAfterKill < out.wolvesBeforeKill;
    out.meat = player.inv.meat;

    // 6. A full night spawns a pack.
    world.wolves = [];
    world.time = 22 * 3600;
    for (let i = 0; i < 600; i += 1) {
      stepWorld(world, player, 1 / 30, null);
      stepWolves(world, player, 1 / 30, null);
      stepRabbits(world, player, 1 / 30);
    }
    out.nightWolves = world.wolves.length;
    out.nightRabbits = world.rabbits.length;
    out.dayAfter = world.day;
    out.ok = true;
  } catch (e) {
    out.ok = false;
    out.error = String((e && e.message) || e);
  }
  return out;
}
