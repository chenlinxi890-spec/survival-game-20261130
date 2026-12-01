// Emberfall — everything the eye sees: the valley, its creatures, the fire
// light, the weather, and the HUD. All art is drawn in code — no image
// files ship with the game, so it stays offline and small.
import { VIEW_W, VIEW_H, TILE, WORLD_W, WORLD_H, RECIPES, ITEM_NAMES, ITEM_COLORS, FOOD } from './config.js';
import { T_GRASS, T_MEADOW, T_FOREST, T_WATER, T_SAND, T_ROCK, daylight, clockString, isNight, nearestFire } from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W; lightCanvas.height = VIEW_H;
const lightCtx = lightCanvas.getContext('2d');

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

const GRASS_COLORS = ['#6f9e4e', '#679548', '#7aa858', '#5f8f43'];
const MEADOW_COLORS = ['#8aa854', '#93b25c', '#7fa04e'];
const FOREST_COLORS = ['#4d7a3c', '#466f37', '#557f42'];
const SAND_COLORS = ['#d9c184', '#d2b878', '#e0c98d'];
const ROCK_COLORS = ['#8d8d92', '#86868c', '#95959b'];

function tileColor(world, tx, ty) {
  const t = world.tiles[ty * WORLD_W + tx];
  const s = world.shade[ty * WORLD_W + tx];
  const pick = (arr) => arr[Math.floor(s * arr.length) % arr.length];
  if (t === T_WATER) return '#3f6f8e';
  if (t === T_SAND) return pick(SAND_COLORS);
  if (t === T_ROCK) return pick(ROCK_COLORS);
  if (t === T_MEADOW) return pick(MEADOW_COLORS);
  if (t === T_FOREST) return pick(FOREST_COLORS);
  return pick(GRASS_COLORS);
}

function drawGround(ctx, world, cam, time) {
  const x0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
  const y0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + VIEW_W) / TILE) + 1);
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + VIEW_H) / TILE) + 1);
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const sx = tx * TILE - cam.x; const sy = ty * TILE - cam.y;
      const t = world.tiles[ty * WORLD_W + tx];
      ctx.fillStyle = tileColor(world, tx, ty);
      ctx.fillRect(sx, sy, TILE + 1, TILE + 1);
      const s = world.shade[ty * WORLD_W + tx];
      if (t === T_WATER) {
        ctx.strokeStyle = 'rgba(255,255,255,0.20)';
        ctx.lineWidth = 1.5;
        const wob = Math.sin(time * 1.4 + tx * 1.7 + ty * 0.9) * 3;
        ctx.beginPath();
        ctx.moveTo(sx + 6, sy + 12 + wob);
        ctx.lineTo(sx + 20, sy + 12 + wob);
        ctx.moveTo(sx + 18, sy + 28 - wob);
        ctx.lineTo(sx + 34, sy + 28 - wob);
        ctx.stroke();
      } else if (t === T_GRASS || t === T_MEADOW || t === T_FOREST) {
        ctx.fillStyle = 'rgba(0,0,0,0.10)';
        ctx.fillRect(sx + 8 + s * 20, sy + 10 + s * 14, 3, 7);
        ctx.fillRect(sx + 26 - s * 14, sy + 24 - s * 10, 3, 6);
      }
      if (t === T_SAND) {
        ctx.fillStyle = 'rgba(120,90,40,0.25)';
        ctx.beginPath(); ctx.arc(sx + 10 + s * 18, sy + 12 + s * 12, 2, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.arc(sx + 28 - s * 10, sy + 28 - s * 8, 1.6, 0, 7); ctx.fill();
      }
    }
  }
}

function drawTree(ctx, f, cam, time) {
  const sx = f.x - cam.x; const sy = f.y - cam.y;
  const sway = Math.sin(time * 0.9 + f.phase) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 14, 16, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b4a2b';
  ctx.fillRect(sx - 3, sy + 2, 6, 14);
  if (f.variant === 0) {
    // Pine: stacked triangles.
    ctx.fillStyle = '#2e5d33';
    ctx.beginPath(); ctx.moveTo(sx + sway - 18, sy + 4); ctx.lineTo(sx + sway, sy - 30); ctx.lineTo(sx + sway + 18, sy + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#37703c';
    ctx.beginPath(); ctx.moveTo(sx + sway - 14, sy - 10); ctx.lineTo(sx + sway, sy - 40); ctx.lineTo(sx + sway + 14, sy - 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#44854a';
    ctx.beginPath(); ctx.moveTo(sx + sway - 10, sy - 24); ctx.lineTo(sx + sway, sy - 50); ctx.lineTo(sx + sway + 10, sy - 24); ctx.closePath(); ctx.fill();
  } else {
    // Oak: clustered canopy.
    ctx.fillStyle = '#3c6b34';
    ctx.beginPath(); ctx.arc(sx + sway - 12, sy - 14, 13, 0, 7); ctx.arc(sx + sway + 12, sy - 14, 13, 0, 7); ctx.arc(sx + sway, sy - 26, 15, 0, 7); ctx.fill();
    ctx.fillStyle = '#4d8143';
    ctx.beginPath(); ctx.arc(sx + sway - 7, sy - 20, 11, 0, 7); ctx.arc(sx + sway + 8, sy - 18, 10, 0, 7); ctx.fill();
  }
  if (f.hp < f.maxHp) drawNodeHp(ctx, sx, sy - 56, f.hp / f.maxHp);
}

function drawNodeHp(ctx, x, y, frac) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 14, y, 28, 5);
  ctx.fillStyle = '#ffd97a';
  ctx.fillRect(x - 13, y + 1, 26 * frac, 3);
}

function drawFeature(ctx, f, cam, time) {
  const sx = f.x - cam.x; const sy = f.y - cam.y;
  if (f.kind === 'tree') { drawTree(ctx, f, cam, time); return; }
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 10, 14, 5, 0, 0, 7); ctx.fill();
  if (f.kind === 'rock') {
    ctx.fillStyle = '#7c828c';
    ctx.beginPath(); ctx.moveTo(sx - 15, sy + 8); ctx.lineTo(sx - 10, sy - 10); ctx.lineTo(sx + 4, sy - 14); ctx.lineTo(sx + 15, sy - 2); ctx.lineTo(sx + 12, sy + 10); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath(); ctx.moveTo(sx - 10, sy - 10); ctx.lineTo(sx + 4, sy - 14); ctx.lineTo(sx + 8, sy - 2); ctx.lineTo(sx - 4, sy + 2); ctx.closePath(); ctx.fill();
    if (f.hp < f.maxHp) drawNodeHp(ctx, sx, sy - 22, f.hp / f.maxHp);
  } else if (f.kind === 'bush') {
    ctx.fillStyle = '#3f7038';
    ctx.beginPath(); ctx.arc(sx - 10, sy - 2, 11, 0, 7); ctx.arc(sx + 10, sy - 2, 11, 0, 7); ctx.arc(sx, sy - 10, 13, 0, 7); ctx.fill();
    ctx.fillStyle = '#d6456b';
    for (let i = 0; i < 5; i += 1) {
      const a = f.phase + i * 1.3;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 9, sy - 6 + Math.sin(a) * 6, 3, 0, 7); ctx.fill();
    }
    if (f.hp < f.maxHp) drawNodeHp(ctx, sx, sy - 28, f.hp / f.maxHp);
  } else if (f.kind === 'tuft') {
    ctx.strokeStyle = '#a8c686'; ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath(); ctx.moveTo(sx + i * 4, sy + 6); ctx.quadraticCurveTo(sx + i * 5, sy - 8, sx + i * 7, sy - 12 - Math.abs(i)); ctx.stroke();
    }
  } else if (f.kind === 'mushroom') {
    ctx.fillStyle = '#e8dcc0'; ctx.fillRect(sx - 2, sy - 2, 4, 8);
    ctx.fillStyle = '#c25b4e';
    ctx.beginPath(); ctx.arc(sx, sy - 2, 8, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.arc(sx - 3, sy - 6, 1.6, 0, 7); ctx.arc(sx + 3, sy - 8, 1.4, 0, 7); ctx.fill();
  } else if (f.kind === 'flower') {
    ctx.strokeStyle = '#4d8143'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx, sy + 6); ctx.lineTo(sx, sy - 6); ctx.stroke();
    ctx.fillStyle = ['#e86a9a', '#ffd97a', '#c9a0e8'][f.variant];
    for (let i = 0; i < 5; i += 1) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 4, sy - 8 + Math.sin(a) * 4, 2.6, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(sx, sy - 8, 2.2, 0, 7); ctx.fill();
  }
}

function drawStructure(ctx, s, cam, time, world) {
  const sx = s.x - cam.x; const sy = s.y - cam.y;
  if (s.kind === 'wall') {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 12, 24, 7, 0, 0, 7); ctx.fill();
    // Upright logs with a pale top edge so the wall reads at dusk.
    for (let i = -2; i <= 2; i += 1) {
      const lx = sx + i * 10;
      ctx.fillStyle = i % 2 ? '#7a5230' : '#8d6339';
      ctx.fillRect(lx - 4, sy - 18, 8, 28);
      ctx.fillStyle = '#c9a06a';
      ctx.beginPath(); ctx.ellipse(lx, sy - 18, 4, 2.4, 0, 0, 7); ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(sx - 24, sy + 8, 48, 2);
    return;
  }
  if (s.kind === 'shelter') {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 12, 34, 8, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#6b4a2b';
    ctx.fillRect(sx - 30, sy - 6, 6, 18); ctx.fillRect(sx + 24, sy - 6, 6, 18);
    ctx.fillStyle = '#4d7a3c';
    ctx.beginPath(); ctx.moveTo(sx - 36, sy - 4); ctx.lineTo(sx, sy - 34); ctx.lineTo(sx + 36, sy - 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5d8a3c';
    ctx.beginPath(); ctx.moveTo(sx - 28, sy - 6); ctx.lineTo(sx, sy - 30); ctx.lineTo(sx + 28, sy - 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a2c1c';
    ctx.fillRect(sx - 14, sy - 4, 28, 14);
    return;
  }
  // Campfire.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 10, 26, 8, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#8d8d92';
  for (let i = 0; i < 7; i += 1) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath(); ctx.arc(sx + Math.cos(a) * 20, sy + 4 + Math.sin(a) * 7, 5, 0, 7); ctx.fill();
  }
  ctx.strokeStyle = '#5d3f22'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy + 2); ctx.lineTo(sx + 12, sy + 6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(sx + 12, sy + 2); ctx.lineTo(sx - 12, sy + 6); ctx.stroke();
  if (s.lit) {
    const fl = 1 + Math.sin(time * 9 + s.x) * 0.12 + Math.sin(time * 23) * 0.06;
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath(); ctx.moveTo(sx - 10 * fl, sy + 4); ctx.quadraticCurveTo(sx - 6, sy - 22 * fl, sx, sy - 30 * fl); ctx.quadraticCurveTo(sx + 6, sy - 22 * fl, sx + 10 * fl, sy + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.moveTo(sx - 5 * fl, sy + 4); ctx.quadraticCurveTo(sx - 3, sy - 12 * fl, sx, sy - 18 * fl); ctx.quadraticCurveTo(sx + 3, sy - 12 * fl, sx + 5 * fl, sy + 4); ctx.closePath(); ctx.fill();
  }
  if (!s.lit) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.font = '11px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('unlit — press F with wood', sx, sy - 22);
  }
}

function drawWolf(ctx, w, cam) {
  const sx = w.x - cam.x; const sy = w.y - cam.y;
  const bob = Math.sin(w.phase) * 2;
  const dir = w.state === 'flee' ? -1 : 1;
  // A faint ember glow under the wolf so the threat reads in the dark.
  const glow = ctx.createRadialGradient(sx, sy, 0, sx, sy, 34);
  glow.addColorStop(0, 'rgba(255,70,50,0.16)');
  glow.addColorStop(1, 'rgba(255,70,50,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 10, 20, 6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#6b707d';
  ctx.beginPath(); ctx.ellipse(sx, sy + bob, 22, 10, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + dir * 22, sy - 4 + bob, 10, 8, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx + dir * 16, sy - 10 + bob); ctx.lineTo(sx + dir * 20, sy - 18 + bob); ctx.lineTo(sx + dir * 24, sy - 10 + bob); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(sx - dir * 22, sy + bob); ctx.quadraticCurveTo(sx - dir * 34, sy - 8 + bob, sx - dir * 30, sy - 14 + bob); ctx.quadraticCurveTo(sx - dir * 26, sy - 4 + bob, sx - dir * 20, sy + 2 + bob); ctx.closePath(); ctx.fill();
  // Two glowing eyes — the first thing you see of a wolf at night.
  ctx.fillStyle = '#ffb13c';
  ctx.beginPath(); ctx.arc(sx + dir * 25, sy - 6 + bob, 2, 0, 7); ctx.arc(sx + dir * 28, sy - 2 + bob, 2, 0, 7); ctx.fill();
  if (w.hp < WOLF_HP_MAX) {
    ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(sx - 16, sy - 26, 32, 4);
    ctx.fillStyle = '#ff6b5e'; ctx.fillRect(sx - 15, sy - 25, 30 * (w.hp / WOLF_HP_MAX), 2);
  }
}
const WOLF_HP_MAX = 42;

function drawRabbit(ctx, r, cam) {
  const sx = r.x - cam.x; const sy = r.y - cam.y;
  const hop = r.state === 'flee' ? Math.abs(Math.sin(r.phase)) * -6 : Math.sin(r.phase * 0.5) * 1;
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 6, 10, 3.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = r.variant === 1 ? '#b09a7a' : '#e8e2d4';
  ctx.beginPath(); ctx.ellipse(sx, sy + hop, 11, 7, 0, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + 8, sy - 4 + hop, 6, 5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = r.variant === 1 ? '#b09a7a' : '#e8e2d4';
  ctx.beginPath(); ctx.ellipse(sx + 6, sy - 12 + hop, 2.4, 6, -0.2, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(sx + 11, sy - 12 + hop, 2.4, 6, 0.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(sx + 11, sy - 5 + hop, 1.3, 0, 7); ctx.fill();
}

function drawPlayer(ctx, p, cam, time) {
  const sx = p.x - cam.x; const sy = p.y - cam.y;
  const bob = p.moving ? Math.abs(Math.sin(p.walkPhase)) * -3 : Math.sin(time * 2) * 0.8;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(sx, sy + 14, 14, 5, 0, 0, 7); ctx.fill();
  // Cloak.
  ctx.fillStyle = p.hurtFlash > 0 ? '#a33' : '#2f6f6a';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy + 12); ctx.quadraticCurveTo(sx - 14, sy - 8, sx, sy - 12); ctx.quadraticCurveTo(sx + 14, sy - 8, sx + 12, sy + 12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#265c57';
  ctx.beginPath(); ctx.moveTo(sx - 12, sy + 12); ctx.lineTo(sx, sy + 2); ctx.lineTo(sx + 12, sy + 12); ctx.closePath(); ctx.fill();
  // Hood and face.
  ctx.fillStyle = '#2f6f6a';
  ctx.beginPath(); ctx.arc(sx, sy - 14, 9, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath(); ctx.arc(sx + p.faceX * 2, sy - 13, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2f6f6a';
  ctx.beginPath(); ctx.arc(sx + p.faceX * 2, sy - 15.5, 6, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(sx + p.faceX * 2 - 2, sy - 13, 1, 0, 7); ctx.arc(sx + p.faceX * 2 + 2, sy - 13, 1, 0, 7); ctx.fill();
  // Swing arc + tool.
  if (p.swing > 0) {
    const frac = 1 - p.swing / 0.55;
    const a0 = Math.atan2(p.faceY, p.faceX) - 1.1 + frac * 2.2;
    ctx.strokeStyle = p.swingKind === 'node' ? 'rgba(255,217,122,0.9)' : 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(sx, sy - 4, 26, a0 - 0.5, a0 + 0.5); ctx.stroke();
    const hx = sx + Math.cos(a0) * 26; const hy = sy - 4 + Math.sin(a0) * 26;
    ctx.strokeStyle = '#8a6f4d'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx, sy - 4); ctx.lineTo(hx, hy); ctx.stroke();
    if (p.tools.spear && p.swingKind !== 'node') {
      ctx.fillStyle = '#cfd6dd';
      ctx.beginPath(); ctx.moveTo(hx + Math.cos(a0) * 8, hy + Math.sin(a0) * 8); ctx.lineTo(hx + Math.cos(a0 + 2.4) * 5, hy + Math.sin(a0 + 2.4) * 5); ctx.lineTo(hx + Math.cos(a0 - 2.4) * 5, hy + Math.sin(a0 - 2.4) * 5); ctx.closePath(); ctx.fill();
    }
  }
  // Torch glow handled by the lighting pass; draw the flame in hand.
  if (p.torchLit) {
    const fx = sx + p.faceX * 16; const fy = sy - 6 + p.faceY * 10;
    ctx.fillStyle = '#ff7b2f';
    ctx.beginPath(); ctx.moveTo(fx - 4, fy + 4); ctx.quadraticCurveTo(fx, fy - 10, fx + 4, fy + 4); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffd97a';
    ctx.beginPath(); ctx.arc(fx, fy, 2.5, 0, 7); ctx.fill();
  }
}

function drawParticles(ctx, world, cam) {
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.maxLife, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x - cam.x - p.size / 2, p.y - cam.y - p.size / 2, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, world, cam) {
  ctx.font = '700 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  for (const f of world.floaters) {
    ctx.globalAlpha = clamp(f.life / f.maxLife, 0, 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, world, player, cam) {
  const dl = daylight(world);
  const dark = (1 - dl) * 0.86;
  const lctx = lightCtx;
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'source-over';
  lctx.fillStyle = `rgba(6,8,24,${dark.toFixed(3)})`;
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);
  lctx.globalCompositeOperation = 'destination-out';
  function hole(x, y, r, strength) {
    const g = lctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(0.6, `rgba(0,0,0,${strength * 0.7})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g;
    lctx.beginPath(); lctx.arc(x, y, r, 0, 7); lctx.fill();
  }
  for (const s of world.structures) {
    if (s.kind === 'campfire' && s.lit) hole(s.x - cam.x, s.y - cam.y - 6, 210 + Math.sin(world.time * 3) * 8, 0.96);
  }
  if (player.torchLit) hole(player.x - cam.x, player.y - cam.y, 150, 0.9);
  hole(player.x - cam.x, player.y - cam.y, 78, 0.5);
  ctx.drawImage(lightCanvas, 0, 0);
  // Warm tint around fires at night.
  if (dark > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const s of world.structures) {
      if (s.kind === 'campfire' && s.lit) {
        const g = ctx.createRadialGradient(s.x - cam.x, s.y - cam.y, 0, s.x - cam.x, s.y - cam.y, 190);
        g.addColorStop(0, 'rgba(255,150,50,0.20)');
        g.addColorStop(1, 'rgba(255,150,50,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s.x - cam.x, s.y - cam.y, 190, 0, 7); ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawSkyTint(ctx, world) {
  const dl = daylight(world);
  const t = world.time;
  if (dl < 1 && t > 12 * 3600 && t < 21 * 3600) {
    // Dusk amber.
    const a = (1 - dl) * 0.16;
    ctx.fillStyle = `rgba(255,110,40,${a.toFixed(3)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (world.weather.kind === 'fog') {
    ctx.fillStyle = 'rgba(200,205,215,0.16)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  if (world.weather.kind === 'cloud') {
    ctx.fillStyle = 'rgba(20,30,50,0.10)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

// --- HUD ---

function bar(ctx, x, y, w, h, frac, color, label, value) {
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = '#222';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), h);
  ctx.fillStyle = '#fff';
  ctx.font = '700 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 5, y + h - 4);
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(value)), x + w - 4, y + h - 4);
  ctx.textAlign = 'left';
}

function drawHUD(ctx, game) {
  const { world, player } = game;
  // Top-left vitals.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  ctx.fillRect(12, 12, 228, 108);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 1;
  ctx.strokeRect(12.5, 12.5, 228, 108);
  bar(ctx, 22, 22, 208, 16, player.health / 100, '#d64545', 'HEALTH', player.health);
  bar(ctx, 22, 44, 208, 16, player.hunger / 100, '#e08a3c', 'HUNGER', player.hunger);
  bar(ctx, 22, 66, 208, 16, player.stamina / 100, '#58b368', 'STAMINA', player.stamina);
  bar(ctx, 22, 88, 208, 16, player.warmth / 100, '#4aa3d8', 'WARMTH', player.warmth);
  if (player.warmth < 25) {
    ctx.fillStyle = '#7fc4ea'; ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.fillText('You are freezing — get to a fire!', 22, 134);
  }
  if (player.hunger < 25) {
    ctx.fillStyle = '#ffb347'; ctx.font = '700 11px "Trebuchet MS", sans-serif';
    ctx.fillText('Starving — eat berries (Q, slot 4).', 22, 148);
  }

  // Top-center day + clock dial.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  ctx.fillRect(VIEW_W / 2 - 110, 12, 220, 44);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(VIEW_W / 2 - 109.5, 12.5, 220, 44);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '700 17px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(`Day ${world.day}  •  ${clockString(world)}`, VIEW_W / 2, 30);
  const dayFrac = world.time / 86400;
  ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(VIEW_W / 2, 46, 0, 0, 0); ctx.stroke();
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath(); ctx.arc(VIEW_W / 2 - 96 + dayFrac * 192, 46, 4, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.fillText('☀', VIEW_W / 2 - 96, 49); ctx.fillText('☾', VIEW_W / 2 + 96, 49);
  ctx.textAlign = 'left';
  const weatherLabel = { clear: 'Clear', cloud: 'Overcast', rain: 'Rain', fog: 'Fog' }[world.weather.kind];
  ctx.fillStyle = '#cfe3ef'; ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillText(weatherLabel, VIEW_W / 2 + 118, 30);

  drawMinimap(ctx, game);

  // Hotbar.
  const slots = [
    { key: '1', label: 'Axe', owned: player.tools.axe, count: null },
    { key: '2', label: 'Spear', owned: player.tools.spear, count: null },
    { key: '3', label: 'Torch', owned: player.tools.torch, count: null, lit: player.torchLit },
    { key: '4', label: 'Berries', owned: true, count: player.inv.berries },
    { key: '5', label: 'Cooked', owned: true, count: player.inv.cooked },
  ];
  const bw = 62; const gap = 8; const total = slots.length * bw + (slots.length - 1) * gap;
  let hx = (VIEW_W - total) / 2; const hy = VIEW_H - 66;
  ctx.font = '700 12px "Trebuchet MS", sans-serif';
  slots.forEach((s, i) => {
    const sel = player.selected === i;
    ctx.fillStyle = sel ? 'rgba(255,217,122,0.9)' : 'rgba(10,14,10,0.65)';
    ctx.fillRect(hx, hy, bw, 52);
    ctx.strokeStyle = sel ? '#ffd97a' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = sel ? 2 : 1;
    ctx.strokeRect(hx + 0.5, hy + 0.5, bw, 52);
    ctx.fillStyle = s.owned ? '#fff' : 'rgba(255,255,255,0.35)';
    ctx.textAlign = 'center';
    ctx.fillText(s.label, hx + bw / 2, hy + 20);
    ctx.fillStyle = '#ffd97a';
    ctx.font = '11px "Trebuchet MS", sans-serif';
    ctx.fillText(`[${s.key}]`, hx + bw / 2, hy + 36);
    if (s.count !== null) {
      ctx.fillStyle = '#fff'; ctx.font = '700 13px "Trebuchet MS", sans-serif';
      ctx.fillText(`×${s.count}`, hx + bw / 2, hy + 49);
    }
    if (s.lit) { ctx.fillStyle = '#ffb347'; ctx.fillText('lit', hx + bw / 2, hy + 49); }
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    hx += bw + gap;
  });
  ctx.textAlign = 'left';
  // Backpack counts.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  ctx.fillRect(12, VIEW_H - 66, 210, 52);
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.strokeRect(12.5, VIEW_H - 65.5, 210, 52);
  ctx.fillStyle = '#fff'; ctx.font = '700 12px "Trebuchet MS", sans-serif';
  ctx.fillText('BACKPACK', 22, VIEW_H - 46);
  ctx.font = '12px "Trebuchet MS", sans-serif';
  const inv = player.inv;
  ctx.fillText(`Wood ${inv.wood}   Stone ${inv.stone}   Fiber ${inv.fiber}`, 22, VIEW_H - 28);
  ctx.fillText(`Meat ${inv.meat} raw   Cooked ${inv.cooked}   Hide ${inv.hide}`, 22, VIEW_H - 14);

  // Message log.
  ctx.font = '13px "Trebuchet MS", sans-serif';
  const log = player.log.slice(-4);
  log.forEach((line, i) => {
    ctx.globalAlpha = 0.45 + 0.55 * ((i + 1) / log.length);
    ctx.fillStyle = '#fff';
    ctx.fillText(line, 22, VIEW_H - 84 - (log.length - 1 - i) * 18);
  });
  ctx.globalAlpha = 1;

  // Context hint, bottom-right.
  ctx.fillStyle = 'rgba(10,14,10,0.55)';
  const hint = game.hint || '';
  if (hint) {
    ctx.font = '13px "Trebuchet MS", sans-serif';
    const w = ctx.measureText(hint).width + 20;
    ctx.fillRect(VIEW_W - w - 12, VIEW_H - 40, w, 26);
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(hint, VIEW_W - w - 2, VIEW_H - 22);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('C craft   •   F tend fire   •   Shift sprint   •   M mute   •   Esc pause', VIEW_W - 12, VIEW_H - 76);
  ctx.textAlign = 'left';

  // Hurt vignette.
  if (player.hurtFlash > 0) {
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    g.addColorStop(0, 'rgba(200,0,0,0)');
    g.addColorStop(1, `rgba(200,0,0,${(player.hurtFlash * 0.5).toFixed(2)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
  // Low health pulse.
  if (player.health < 25 && !player.dead) {
    const pulse = 0.10 + 0.06 * Math.sin(world.time * 4);
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.4, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.8);
    g.addColorStop(0, 'rgba(160,0,0,0)');
    g.addColorStop(1, `rgba(160,0,0,${pulse.toFixed(2)})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawMinimap(ctx, game) {
  const { world, player } = game;
  const S = 132; const ox = VIEW_W - S - 14; const oy = 14;
  ctx.fillStyle = 'rgba(10,14,10,0.6)';
  ctx.fillRect(ox - 4, oy - 4, S + 8, S + 8);
  const step = 4;
  for (let ty = 0; ty < WORLD_H; ty += step) {
    for (let tx = 0; tx < WORLD_W; tx += step) {
      const t = world.tiles[ty * WORLD_W + tx];
      ctx.fillStyle = t === T_WATER ? '#3f6f8e' : t === T_FOREST ? '#3c6b34' : t === T_ROCK ? '#8d8d92' : t === T_SAND ? '#d9c184' : '#6f9e4e';
      ctx.fillRect(ox + (tx / WORLD_W) * S, oy + (ty / WORLD_H) * S, (step / WORLD_W) * S + 0.5, (step / WORLD_H) * S + 0.5);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.3)'; ctx.strokeRect(ox - 4.5, oy - 4.5, S + 8, S + 8);
  for (const s of world.structures) {
    if (s.kind === 'campfire') {
      ctx.fillStyle = s.lit ? '#ffb347' : '#888';
      ctx.beginPath(); ctx.arc(ox + (s.x / (WORLD_W * TILE)) * S, oy + (s.y / (WORLD_H * TILE)) * S, 3, 0, 7); ctx.fill();
    }
  }
  for (const w of world.wolves) {
    ctx.fillStyle = '#ff5a4e';
    ctx.beginPath(); ctx.arc(ox + (w.x / (WORLD_W * TILE)) * S, oy + (w.y / (WORLD_H * TILE)) * S, 2.6, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(ox + (player.x / (WORLD_W * TILE)) * S, oy + (player.y / (WORLD_H * TILE)) * S, 3.4, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(ox + (player.x / (WORLD_W * TILE)) * S, oy + (player.y / (WORLD_H * TILE)) * S, 5.5, 0, 7); ctx.stroke();
}

function drawCraftPanel(ctx, game) {
  const { player, world } = game;
  const pw = 330; const ph = 66 + RECIPES.length * 52;
  const px = VIEW_W - pw - 16; const py = 170;
  ctx.fillStyle = 'rgba(8,12,8,0.88)';
  ctx.fillRect(px, py, pw, ph);
  ctx.strokeStyle = '#ffd97a'; ctx.lineWidth = 1.5;
  ctx.strokeRect(px + 0.5, py + 0.5, pw, ph);
  ctx.fillStyle = '#ffe9a8'; ctx.font = '700 16px "Trebuchet MS", sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('CRAFTING  (C to close)', px + 14, py + 26);
  RECIPES.forEach((r, i) => {
    const y = py + 40 + i * 52;
    const afford = Object.entries(r.cost).every(([k, v]) => (player.inv[k] || 0) >= v);
    const fireOk = !r.needsFire || nearestFire(world, player.x, player.y, 260);
    const can = afford && fireOk;
    ctx.fillStyle = i === game.craftHover ? 'rgba(255,217,122,0.18)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(px + 8, y, pw - 16, 46);
    ctx.fillStyle = can ? '#fff' : 'rgba(255,255,255,0.45)';
    ctx.font = '700 14px "Trebuchet MS", sans-serif';
    ctx.fillText(r.name, px + 16, y + 18);
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillStyle = can ? '#cfe3ef' : 'rgba(255,255,255,0.35)';
    ctx.fillText(r.desc, px + 16, y + 36);
    const cost = Object.entries(r.cost).map(([k, v]) => `${v} ${ITEM_NAMES[k]}`).join(' + ');
    ctx.fillStyle = afford ? '#8fd694' : '#ff8a7a';
    ctx.font = '700 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(cost, px + pw - 16, y + 18);
    if (r.needsFire && !fireOk) { ctx.fillStyle = '#ff8a7a'; ctx.fillText('needs a lit fire', px + pw - 16, y + 36); }
    ctx.textAlign = 'left';
  });
  return { x: px, y: py, w: pw, h: ph };
}

function drawPlacementGhost(ctx, game, cam) {
  const { player, input } = game;
  const wx = input.mouseX + cam.x; const wy = input.mouseY + cam.y;
  const ok = !game.world || true;
  const valid = !isWaterAt(game.world, wx, wy) && Math.hypot(wx - player.x, wy - player.y) < 220;
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (game.placing === 'campfire') {
    ctx.fillStyle = valid ? '#ffb347' : '#ff5a4e';
    ctx.beginPath(); ctx.arc(wx - cam.x, wy - cam.y, 20, 0, 7); ctx.fill();
  } else if (game.placing === 'wall') {
    ctx.fillStyle = valid ? '#8d6339' : '#ff5a4e';
    ctx.fillRect(wx - cam.x - 24, wy - cam.y - 13, 48, 26);
  } else if (game.placing === 'shelter') {
    ctx.fillStyle = valid ? '#4d7a3c' : '#ff5a4e';
    ctx.beginPath(); ctx.moveTo(wx - cam.x - 34, wy - cam.y); ctx.lineTo(wx - cam.x, wy - cam.y - 32); ctx.lineTo(wx - cam.x + 34, wy - cam.y); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#fff'; ctx.font = '700 13px "Trebuchet MS", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(valid ? 'Click to build — right-click to cancel' : 'Too far, or water — move closer to dry land', VIEW_W / 2, VIEW_H - 84);
  ctx.textAlign = 'left';
}

function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(6,10,16,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffe9a8'; ctx.textAlign = 'center';
  ctx.font = '700 84px "Trebuchet MS", sans-serif';
  ctx.fillText('EMBERFALL', VIEW_W / 2, 210);
  ctx.fillStyle = '#fff'; ctx.font = '24px "Trebuchet MS", sans-serif';
  ctx.fillText('A night in the valley. Keep the fire alive — and stay alive.', VIEW_W / 2, 252);
  ctx.fillStyle = '#ffd97a'; ctx.font = '700 22px "Trebuchet MS", sans-serif';
  const blink = 0.6 + 0.4 * Math.sin(game.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillText('— Click to begin —', VIEW_W / 2, 330);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#dfe9f2'; ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText('WASD move  •  Mouse gather, chop & fight  •  C craft  •  F tend the fire  •  Q eat  •  Shift sprint', VIEW_W / 2, 420);
  ctx.fillText('Gather by day. Craft a campfire. When the wolves come at night,', VIEW_W / 2, 452);
  ctx.fillText('stand in the firelight — or drive them off with your spear.', VIEW_W / 2, 476);
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '13px "Trebuchet MS", sans-serif';
  ctx.fillText('An original game — every pixel and sound drawn and synthesized in code.', VIEW_W / 2, 640);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6,10,16,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
  ctx.font = '700 48px "Trebuchet MS", sans-serif';
  ctx.fillText('Paused', VIEW_W / 2, 330);
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.fillText('Esc to resume', VIEW_W / 2, 372);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, game) {
  ctx.fillStyle = 'rgba(10,4,4,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ff8a7a'; ctx.textAlign = 'center';
  ctx.font = '700 56px "Trebuchet MS", sans-serif';
  const reason = { starved: 'You starved.', froze: 'The cold took you.', slain: 'The wolves got you.' }[game.player.deadReason] || 'Your fire went out.';
  ctx.fillText(reason, VIEW_W / 2, 300);
  ctx.fillStyle = '#fff'; ctx.font = '24px "Trebuchet MS", sans-serif';
  ctx.fillText(`You survived ${game.world.day - 1} night${game.world.day - 1 === 1 ? '' : 's'} in the valley.`, VIEW_W / 2, 348);
  ctx.fillText(`Gathered ${game.world.stats.gathered} times  •  Crafted ${game.world.stats.crafted} things  •  Wolves slain: ${game.world.stats.kills}`, VIEW_W / 2, 384);
  ctx.fillStyle = '#ffd97a'; ctx.font = '700 22px "Trebuchet MS", sans-serif';
  ctx.fillText('Press R to try again', VIEW_W / 2, 440);
  ctx.textAlign = 'left';
}

// Main entry: draw one frame of the game.
export function render(ctx, game) {
  const { world, player, cam } = game;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#1a2b1a';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawGround(ctx, world, cam, game.time);
  // Depth-sorted draw: features, structures and creatures by their y.
  const drawables = [];
  for (const f of world.features) if (!f.gone) drawables.push({ y: f.y, draw: () => drawFeature(ctx, f, cam, game.time) });
  for (const s of world.structures) drawables.push({ y: s.y + 4, draw: () => drawStructure(ctx, s, cam, game.time, world) });
  for (const r of world.rabbits) drawables.push({ y: r.y, draw: () => drawRabbit(ctx, r, cam) });
  for (const w of world.wolves) drawables.push({ y: w.y, draw: () => drawWolf(ctx, w, cam) });
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, cam, game.time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();
  drawParticles(ctx, world, cam);
  // Fireflies at night.
  if (isNight(world)) {
    for (const f of world.fireflies) {
      const a = 0.35 + 0.4 * Math.sin(f.p * 3);
      ctx.fillStyle = `rgba(190,255,140,${a.toFixed(2)})`;
      ctx.beginPath(); ctx.arc(f.x - cam.x, f.y - cam.y, 2.2, 0, 7); ctx.fill();
    }
  }
  drawFloaters(ctx, world, cam);  // Rain.
  if (world.weather.kind === 'rain') {
    ctx.strokeStyle = 'rgba(180,200,230,0.4)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (const d of world.rainDrops) {
      const sx = d.x - cam.x * 0.3; const sy = d.y;
      ctx.moveTo(sx, sy); ctx.lineTo(sx - 6, sy + 16);
    }
    ctx.stroke();
  }
  drawLighting(ctx, world, player, cam);
  drawSkyTint(ctx, world);
  // Wolf eyes glow through the dark: drawn after the lighting pass so the
  // threat reads at night even outside the firelight.
  if (daylight(world) < 0.6) {
    for (const w of world.wolves) {
      const sx = w.x - cam.x; const sy = w.y - cam.y;
      if (sx < -40 || sx > VIEW_W + 40 || sy < -40 || sy > VIEW_H + 40) continue;
      const bob = Math.sin(w.phase) * 2;
      const dir = w.state === 'flee' ? -1 : 1;
      const glow = ctx.createRadialGradient(sx + dir * 26, sy - 4 + bob, 0, sx + dir * 26, sy - 4 + bob, 12);
      glow.addColorStop(0, 'rgba(255,177,60,0.5)');
      glow.addColorStop(1, 'rgba(255,177,60,0)');
      ctx.fillStyle = glow;
      ctx.beginPath(); ctx.arc(sx + dir * 26, sy - 4 + bob, 12, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffcf5e';
      ctx.beginPath(); ctx.arc(sx + dir * 25, sy - 6 + bob, 2.4, 0, 7); ctx.arc(sx + dir * 28, sy - 2 + bob, 2.4, 0, 7); ctx.fill();
    }
  }
  if (game.screen === 'title') { drawTitle(ctx, game); return; }
  drawHUD(ctx, game);
  if (game.craftOpen) drawCraftPanel(ctx, game);
  if (game.placing) drawPlacementGhost(ctx, game, cam);
  if (game.screen === 'paused') drawPaused(ctx);
  if (player.dead) drawGameOver(ctx, game);
}
