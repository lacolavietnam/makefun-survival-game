// Mosslight Hollow — the painter. Everything the player sees of the world is
// procedural canvas work in one moss-and-ember palette: five grounds with
// their own detail, a shining pond, tiered pines, sparkshard crystals, the
// fire's breathing light, the beacon's great beam sweeping the night sky,
// rain, fog, storm lightning, drifting cloud shadows, a warm grade at dawn
// and dusk, and the red claw-marks at the screen's edge that point at wolves
// you cannot see yet.
import {
  CLEARING, LIGHT_RADIUS, NIGHT_AT, WORLD_HEIGHT, WORLD_WIDTH,
} from './config.js';
import { biomeAt, GROUND_COLORS, GROVE, isWater, POND } from './biomes.js';
import { tileHash } from './random.js';
import { daylightFactor, isNight } from './world.js';

// The pale violet the grove's glowcaps spill on the ground, day and night.
const GROVE_GLOW = 'rgba(178,132,255,0.5)';

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');
  const camera = { x: 0, y: 0 };
  let cameraPrimed = false;

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      lightCanvas.width = w;
      lightCanvas.height = h;
    }
  }

  function updateCamera(state) {
    const p = state.player;
    const lookX = p.facing * 34;
    const targetX = clamp(p.x - canvas.width / 2 + lookX, 0, WORLD_WIDTH - canvas.width);
    const targetY = clamp(p.y - canvas.height / 2, 0, WORLD_HEIGHT - canvas.height);
    // The first frame, and any long jump (a staged scene, a fresh wake),
    // snaps straight there; only honest walking glides.
    if (!cameraPrimed || Math.hypot(targetX - camera.x, targetY - camera.y) > 520) {
      camera.x = targetX;
      camera.y = targetY;
      cameraPrimed = true;
      return;
    }
    camera.x += (targetX - camera.x) * 0.14;
    camera.y += (targetY - camera.y) * 0.14;
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  function toScreen(x, y) {
    return { x: x - camera.x + state.shakeX, y: y - camera.y + state.shakeY };
  }

  let state = null; // set per draw; lets toScreen add the shake offset

  function shade(hex, day) {
    const n = Number.parseInt(hex.slice(1), 16);
    const f = 0.22 + 0.78 * day;
    const r = Math.round(((n >> 16) & 255) * f);
    const g = Math.round(((n >> 8) & 255) * f);
    const b = Math.round((n & 255) * f);
    return `rgb(${r},${g},${b})`;
  }

  // ---- the ground -------------------------------------------------------

  function drawTerrain(s) {
    const day = daylightFactor(s);
    const tile = 64;
    const tx0 = Math.floor(camera.x / tile);
    const ty0 = Math.floor(camera.y / tile);
    const tx1 = Math.ceil((camera.x + canvas.width) / tile);
    const ty1 = Math.ceil((camera.y + canvas.height) / tile);
    for (let tx = tx0; tx <= tx1; tx += 1) {
      for (let ty = ty0; ty <= ty1; ty += 1) {
        const wx = tx * tile + tile / 2;
        const wy = ty * tile + tile / 2;
        const biome = biomeAt(wx, wy);
        const [lit, dark] = GROUND_COLORS[biome];
        const h = tileHash(tx, ty);
        // Large soft patches, not a chessboard: the lit/dark choice is made
        // per 2x2 block, and each single tile only whispers a variation.
        const patch = tileHash(tx >> 1, ty >> 1);
        ctx.fillStyle = shade(patch > 0.42 ? lit : dark, day);
        ctx.fillRect(tx * tile - camera.x + state.shakeX, ty * tile - camera.y + state.shakeY, tile + 1, tile + 1);
        if (h > 0.78) {
          ctx.fillStyle = 'rgba(255,255,240,0.045)';
          ctx.fillRect(tx * tile - camera.x + state.shakeX, ty * tile - camera.y + state.shakeY, tile + 1, tile + 1);
        } else if (h < 0.2) {
          ctx.fillStyle = 'rgba(0,0,0,0.05)';
          ctx.fillRect(tx * tile - camera.x + state.shakeX, ty * tile - camera.y + state.shakeY, tile + 1, tile + 1);
        }
        drawTileDetail(biome, tx, ty, h, day);
      }
    }
    drawClearing(s, day);
    drawPond(s, day);
  }

  function drawTileDetail(biome, tx, ty, h, day) {
    const tile = 64;
    const baseX = tx * tile - camera.x + state.shakeX;
    const baseY = ty * tile - camera.y + state.shakeY;
    const px = baseX + h * 44 + 8;
    const py = baseY + tileHash(ty, tx * 3) * 44 + 8;
    if (biome === 'boulderfield') {
      ctx.fillStyle = `rgba(210,214,205,${0.12 + h * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(px, py, 5 + h * 7, 3 + h * 4, h * 2, 0, Math.PI * 2);
      ctx.fill();
      // A glint of raw shard-dust in the stone country.
      if (h > 0.9) {
        ctx.fillStyle = 'rgba(168,230,255,0.5)';
        ctx.beginPath();
        ctx.moveTo(px + 10, py - 6);
        ctx.lineTo(px + 13, py + 1);
        ctx.lineTo(px + 7, py + 1);
        ctx.closePath();
        ctx.fill();
      }
      return;
    }
    if (biome === 'mire') {
      ctx.fillStyle = 'rgba(30,40,20,0.35)';
      ctx.beginPath();
      ctx.ellipse(px, py, 12 + h * 10, 5 + h * 4, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Grass blades everywhere green; flowers in the meadow; pins of pale
    // fungus in the grove.
    ctx.strokeStyle = h > 0.78 ? 'rgba(150,200,95,0.55)' : 'rgba(28,56,24,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px - 3, py - 9);
    ctx.moveTo(px + 4, py);
    ctx.lineTo(px + 6, py - 8);
    ctx.stroke();
    if (biome === 'meadow' && h > 0.86) {
      const colors = ['#ffd9e8', '#fff3a0', '#c9a2ff', '#ffb37a'];
      ctx.fillStyle = colors[Math.floor(h * 40) % colors.length];
      for (const [dx, dy] of [[0, 0], [7, 3], [-6, 4]]) {
        ctx.beginPath();
        ctx.arc(px + dx, py + dy - 4, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (biome === 'grove' && h > 0.8) {
      ctx.fillStyle = GROVE_GLOW;
      ctx.beginPath();
      ctx.arc(px, py, 2.6, 0, Math.PI * 2);
      ctx.arc(px + 8, py + 3, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }
    void day;
  }

  function drawClearing(s, day) {
    const c = toScreen(CLEARING.x, CLEARING.y);
    ctx.fillStyle = shade('#7d8f57', day);
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, CLEARING.radius, CLEARING.radius * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(235,240,200,0.13)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, CLEARING.radius - 6, (CLEARING.radius - 6) * 0.78, 0, 0, Math.PI * 2);
    ctx.stroke();
    void s;
  }

  function drawPond(s, day) {
    const c = toScreen(POND.x, POND.y);
    const grad = ctx.createRadialGradient(c.x, c.y, 20, c.x, c.y, POND.rx);
    grad.addColorStop(0, shade('#4d7d99', Math.max(0.35, day)));
    grad.addColorStop(1, shade('#33566e', Math.max(0.3, day)));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shimmer: short bright arcs that crawl with the clock.
    ctx.strokeStyle = `rgba(220,240,255,${0.16 + 0.1 * Math.sin(s.time * 0.7)})`;
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i += 1) {
      const hx = tileHash(i, 31);
      const hy = tileHash(17, i);
      const x = c.x + (hx - 0.5) * POND.rx * 1.5 + Math.sin(s.time * 0.9 + i * 2.1) * 9;
      const y = c.y + (hy - 0.5) * POND.ry * 1.5;
      ctx.beginPath();
      ctx.moveTo(x - 12, y);
      ctx.quadraticCurveTo(x, y - 3, x + 12, y);
      ctx.stroke();
    }
    // Lily pads and shore reeds, placed by hash so they never wander.
    ctx.fillStyle = shade('#3f7a44', day);
    for (let i = 0; i < 9; i += 1) {
      const a = tileHash(i, 77) * Math.PI * 2;
      const rr = 0.35 + tileHash(77, i) * 0.5;
      const x = c.x + Math.cos(a) * POND.rx * rr;
      const y = c.y + Math.sin(a) * POND.ry * rr;
      ctx.beginPath();
      ctx.ellipse(x, y, 11, 7, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = shade('#5d7d3a', day);
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + tileHash(i, 5) * 0.3;
      const x = c.x + Math.cos(a) * POND.rx * 1.01;
      const y = c.y + Math.sin(a) * POND.ry * 1.01;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.sin(a * 3) * 4, y - 20 - tileHash(5, i) * 12);
      ctx.stroke();
    }
  }

  // ---- the things that grow and stand -----------------------------------

  function drawPine(node, time) {
    const s = toScreen(node.x, node.y);
    const sway = Math.sin(time * 0.9 + node.sway) * 2.4;
    const k = node.scale;
    if (!node.active) {
      ctx.fillStyle = '#6d5133';
      ctx.fillRect(s.x - 7 * k, s.y - 8, 14 * k, 10);
      ctx.fillStyle = '#8a6b45';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y - 9, 8 * k, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4, 20 * k, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(s.x - 4.5 * k, s.y - 20 * k, 9 * k, 24 * k);
    const tiers = [
      [30, -18, '#28512a'], [24, -36, '#2f6131'], [17, -52, '#38743a'],
    ];
    for (const [w, top, color] of tiers) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(s.x - w * k + sway * (top / -52), s.y + top * k + 14 * k);
      ctx.lineTo(s.x + sway * (top / -52), s.y + (top - 16) * k + 14 * k);
      ctx.lineTo(s.x + w * k + sway * (top / -52), s.y + top * k + 14 * k);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#57a047';
    ctx.beginPath();
    ctx.arc(s.x + sway, s.y - 56 * k, 4 * k, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawRock(node) {
    const s = toScreen(node.x, node.y);
    const k = node.scale;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 5, 24 * k, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!node.active) {
      ctx.fillStyle = '#60646a';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 13 * k, 7 * k, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.fillStyle = '#787d85';
    ctx.beginPath();
    ctx.moveTo(s.x - 24 * k, s.y + 6);
    ctx.lineTo(s.x - 13 * k, s.y - 17 * k);
    ctx.lineTo(s.x + 7 * k, s.y - 22 * k);
    ctx.lineTo(s.x + 24 * k, s.y - 3);
    ctx.lineTo(s.x + 15 * k, s.y + 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8adb5';
    ctx.beginPath();
    ctx.moveTo(s.x - 13 * k, s.y - 17 * k);
    ctx.lineTo(s.x + 7 * k, s.y - 22 * k);
    ctx.lineTo(s.x + 1 * k, s.y - 6 * k);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(s.x - 3 * k, s.y - 19 * k, 3, 3);
  }

  function drawBush(node, time) {
    const s = toScreen(node.x, node.y);
    ctx.fillStyle = '#2c6330';
    ctx.beginPath();
    ctx.arc(s.x - 13, s.y - 4, 14, 0, Math.PI * 2);
    ctx.arc(s.x + 11, s.y - 6, 15, 0, Math.PI * 2);
    ctx.arc(s.x, s.y - 15, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a7d3c';
    ctx.beginPath();
    ctx.arc(s.x - 6, s.y - 12, 9, 0, Math.PI * 2);
    ctx.arc(s.x + 8, s.y - 14, 8, 0, Math.PI * 2);
    ctx.fill();
    if (node.active) {
      const tw = 0.72 + 0.28 * Math.sin(time * 3 + node.sway);
      ctx.fillStyle = `rgba(229,86,122,${tw})`;
      for (const [dx, dy] of [[-15, -9], [9, -14], [3, -3], [15, -5], [-5, -18]]) {
        ctx.beginPath();
        ctx.arc(s.x + dx, s.y + dy, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawFlax(node, time) {
    const s = toScreen(node.x, node.y);
    const bend = Math.sin(time * 1.6 + node.sway) * 3;
    ctx.strokeStyle = node.active ? '#7d9b4a' : '#5c6b3a';
    ctx.lineWidth = 3;
    for (const off of [-9, -3, 3, 9]) {
      ctx.beginPath();
      ctx.moveTo(s.x + off, s.y + 4);
      ctx.quadraticCurveTo(s.x + off + bend * 0.4, s.y - 14, s.x + off + bend, s.y - 27);
      ctx.stroke();
    }
    if (node.active) {
      ctx.fillStyle = '#e6dd9a';
      for (const off of [-9, -3, 3, 9]) {
        ctx.beginPath();
        ctx.arc(s.x + off + bend, s.y - 29, 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#a8c8ff';
      ctx.beginPath();
      ctx.arc(s.x + bend, s.y - 34, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShroom(node, time, night) {
    const s = toScreen(node.x, node.y);
    const pulse = 0.7 + 0.3 * Math.sin(time * 2.2 + node.sway);
    if (night) {
      const g = ctx.createRadialGradient(s.x, s.y - 10, 2, s.x, s.y - 10, 44);
      g.addColorStop(0, `rgba(178,132,255,${0.34 * pulse})`);
      g.addColorStop(1, 'rgba(178,132,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 10, 44, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [dx, h, r] of [[-11, 13, 8], [2, 19, 10], [13, 10, 6]]) {
      ctx.fillStyle = '#ddd6c4';
      ctx.fillRect(s.x + dx - 2, s.y - h, 4, h);
      ctx.fillStyle = node.active ? '#9a6bff' : '#6f6486';
      ctx.beginPath();
      ctx.arc(s.x + dx, s.y - h, r, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      if (node.active) {
        ctx.fillStyle = 'rgba(230,220,255,0.85)';
        ctx.beginPath();
        ctx.arc(s.x + dx - 2, s.y - h - 2, 1.4, 0, Math.PI * 2);
        ctx.arc(s.x + dx + 3, s.y - h - 3, 1.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /** Sparkshard crystals: a fan of pale-blue blades out of the stone. */
  function drawCrystal(node, time, night) {
    const s = toScreen(node.x, node.y);
    const k = node.scale;
    const pulse = 0.65 + 0.35 * Math.sin(time * 1.8 + node.sway);
    if (night || !node.active) {
      const g = ctx.createRadialGradient(s.x, s.y - 16, 2, s.x, s.y - 16, 52);
      g.addColorStop(0, `rgba(140,220,255,${(node.active ? 0.3 : 0.1) * pulse})`);
      g.addColorStop(1, 'rgba(140,220,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 16, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 4, 22 * k, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!node.active) {
      ctx.fillStyle = '#5f6a72';
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, 14 * k, 6 * k, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    const blades = [[-13, 26, -0.35], [-4, 38, -0.1], [5, 31, 0.15], [13, 21, 0.4]];
    for (const [dx, h, lean] of blades) {
      const topX = s.x + dx * k + lean * h * k;
      const topY = s.y - h * k;
      ctx.fillStyle = '#8fd4f2';
      ctx.beginPath();
      ctx.moveTo(s.x + dx * k - 5 * k, s.y + 2);
      ctx.lineTo(topX, topY);
      ctx.lineTo(s.x + dx * k + 5 * k, s.y + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(235,250,255,0.75)';
      ctx.beginPath();
      ctx.moveTo(s.x + dx * k - 1.5 * k, s.y);
      ctx.lineTo(topX, topY);
      ctx.lineTo(s.x + dx * k + 1.5 * k, s.y);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawCampfire(struct, time) {
    const s = toScreen(struct.x, struct.y);
    ctx.fillStyle = '#6d6f75';
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 22, s.y + Math.sin(a) * 9, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b4a2a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x - 14, s.y + 4);
    ctx.lineTo(s.x + 14, s.y - 2);
    ctx.moveTo(s.x - 14, s.y - 2);
    ctx.lineTo(s.x + 14, s.y + 4);
    ctx.stroke();
    const flick = Math.sin(time * 11 + struct.flicker) * 4 + Math.sin(time * 23 + struct.flicker) * 2;
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(s.x - 13, s.y);
    ctx.quadraticCurveTo(s.x - 7, s.y - 28 - flick, s.x, s.y - 38 - flick);
    ctx.quadraticCurveTo(s.x + 7, s.y - 28 - flick, s.x + 13, s.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x - 6.5, s.y);
    ctx.quadraticCurveTo(s.x - 3, s.y - 15 - flick * 0.6, s.x, s.y - 22 - flick * 0.6);
    ctx.quadraticCurveTo(s.x + 3, s.y - 15 - flick * 0.6, s.x + 6.5, s.y);
    ctx.closePath();
    ctx.fill();
    // A wisp of smoke that leans with the moment.
    ctx.fillStyle = 'rgba(200,200,200,0.16)';
    const rise = (time * 14 + struct.flicker * 10) % 30;
    ctx.beginPath();
    ctx.arc(s.x + Math.sin(time + struct.flicker) * 4, s.y - 44 - rise, 5 + rise * 0.24, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawTorch(struct, time) {
    const s = toScreen(struct.x, struct.y);
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 9);
    ctx.lineTo(s.x, s.y - 22);
    ctx.stroke();
    const flick = Math.sin(time * 13 + struct.flicker) * 2;
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 29 - flick, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 29 - flick, 3.6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFence(struct) {
    const s = toScreen(struct.x, struct.y);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 7, 32, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    // Two courses of outlined stones: a wall you can read at a glance.
    const stones = [[-25, 1], [-9, -2], [8, -2], [25, 1], [-17, -11], [0, -13], [17, -11]];
    for (const [dx, dy] of stones) {
      ctx.fillStyle = '#82878f';
      ctx.beginPath();
      ctx.ellipse(s.x + dx, s.y + dy, 10.5, 7.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(38,40,46,0.6)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.2)';
      ctx.beginPath();
      ctx.ellipse(s.x + dx - 3, s.y + dy - 3, 4, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawShelter(struct) {
    const s = toScreen(struct.x, struct.y);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 12, 46, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(s.x - 46, s.y + 12);
    ctx.lineTo(s.x, s.y - 42);
    ctx.lineTo(s.x + 46, s.y + 12);
    ctx.closePath();
    ctx.fill();
    // A mossy roof, greener than the wood.
    ctx.fillStyle = '#4d7038';
    ctx.beginPath();
    ctx.moveTo(s.x - 46, s.y + 12);
    ctx.lineTo(s.x, s.y - 42);
    ctx.lineTo(s.x + 46, s.y + 12);
    ctx.lineTo(s.x + 34, s.y + 12);
    ctx.lineTo(s.x, s.y - 28);
    ctx.lineTo(s.x - 34, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#241708';
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 12);
    ctx.lineTo(s.x, s.y - 11);
    ctx.lineTo(s.x + 12, s.y + 12);
    ctx.closePath();
    ctx.fill();
    // A bedroll shows through the door: someone lives here.
    ctx.fillStyle = '#a34a3a';
    ctx.fillRect(s.x - 8, s.y + 6, 16, 5);
  }

  function drawSnare(struct) {
    const s = toScreen(struct.x, struct.y);
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 6);
    ctx.lineTo(s.x + 2, s.y - 16);
    ctx.stroke();
    ctx.strokeStyle = struct.hasMeat ? '#d8cf8e' : 'rgba(216,207,142,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(s.x + 4, s.y + 2, 11, 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (struct.hasMeat) {
      ctx.fillStyle = '#cfc8b8';
      ctx.beginPath();
      ctx.ellipse(s.x + 4, s.y - 2, 9, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffb37a';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', s.x + 4, s.y - 18);
    }
  }

  /**
   * The Signal Beacon: a stone cairn, a mast taller than the pines are wide,
   * and a crown of sparkshards. Dark, it waits; lit, it throws a beam that
   * sweeps the whole sky — the one light in the hollow meant to be seen.
   */
  function drawBeacon(struct, time) {
    const s = toScreen(struct.x, struct.y);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 8, 34, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    // The cairn.
    ctx.fillStyle = '#787d85';
    ctx.beginPath();
    ctx.moveTo(s.x - 26, s.y + 8);
    ctx.lineTo(s.x - 10, s.y - 14);
    ctx.lineTo(s.x + 12, s.y - 14);
    ctx.lineTo(s.x + 26, s.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.ellipse(s.x - 8, s.y - 2, 7, 4.4, 0, 0, Math.PI * 2);
    ctx.ellipse(s.x + 9, s.y + 2, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // The mast and its crossbar.
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 10);
    ctx.lineTo(s.x, s.y - 108);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 17, s.y - 88);
    ctx.lineTo(s.x + 17, s.y - 88);
    ctx.stroke();
    // Guy ropes to two pegs.
    ctx.strokeStyle = 'rgba(60,44,26,0.8)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 96);
    ctx.lineTo(s.x - 34, s.y + 6);
    ctx.moveTo(s.x, s.y - 96);
    ctx.lineTo(s.x + 34, s.y + 6);
    ctx.stroke();
    // The shard crown: dark glass by day, a small sun when lit.
    const pulse = 0.7 + 0.3 * Math.sin(time * 2.4 + struct.flicker);
    if (struct.lit) {
      const g = ctx.createRadialGradient(s.x, s.y - 116, 2, s.x, s.y - 116, 66);
      g.addColorStop(0, `rgba(190,235,255,${0.75 * pulse})`);
      g.addColorStop(1, 'rgba(190,235,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y - 116, 66, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = struct.lit ? '#dff4ff' : '#5d7d8c';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 128);
    ctx.lineTo(s.x + 8, s.y - 112);
    ctx.lineTo(s.x + 3, s.y - 104);
    ctx.lineTo(s.x - 4, s.y - 105);
    ctx.lineTo(s.x - 8, s.y - 113);
    ctx.closePath();
    ctx.fill();
    if (struct.lit) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 116, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The beacon's beam, painted over the darkness: a slow lighthouse sweep. */
  function drawBeaconBeam(s) {
    for (const struct of s.structures) {
      if (struct.type !== 'beacon' || !struct.lit) continue;
      const pos = toScreen(struct.x, struct.y - 116);
      const angle = s.time * 0.45 + struct.flicker;
      for (const dir of [0, Math.PI]) {
        const a = angle + dir;
        const len = Math.max(canvas.width, canvas.height) * 1.2;
        const grad = ctx.createLinearGradient(pos.x, pos.y, pos.x + Math.cos(a) * len, pos.y + Math.sin(a) * len);
        grad.addColorStop(0, 'rgba(190,235,255,0.34)');
        grad.addColorStop(1, 'rgba(190,235,255,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(pos.x, pos.y);
        ctx.lineTo(pos.x + Math.cos(a - 0.055) * len, pos.y + Math.sin(a - 0.055) * len);
        ctx.lineTo(pos.x + Math.cos(a + 0.055) * len, pos.y + Math.sin(a + 0.055) * len);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  // ---- the living ---------------------------------------------------------

  function drawRabbit(rabbit, time) {
    const s = toScreen(rabbit.x, rabbit.y);
    const hop = Math.abs(Math.sin(rabbit.phase)) * 4;
    ctx.save();
    ctx.translate(s.x, s.y - hop);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 7 + hop, 10, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#cfc8b8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 11, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(9, -4, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#bfb7a4';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(7, -8);
    ctx.lineTo(5, -16);
    ctx.moveTo(11, -8);
    ctx.lineTo(12, -16);
    ctx.stroke();
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.arc(11, -4, 1.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    void time;
  }

  /** The Thornback: bulk, bristles and tusks; it shakes when it means to charge. */
  function drawBoar(boar, time) {
    const s = toScreen(boar.x, boar.y);
    const facing = boar.prevX !== undefined && boar.x >= boar.prevX ? 1 : -1;
    const shake = boar.mode === 'windup' ? Math.sin(time * 46) * 1.6 : 0;
    ctx.save();
    ctx.translate(s.x + shake, s.y);
    ctx.scale(facing, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 13, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const coat = boar.mode === 'charge' ? '#5d4630' : '#6e5638';
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.ellipse(0, 0, 27, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    // The bristle ridge along the spine — the "thornback".
    ctx.strokeStyle = '#3f2f1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 7; i += 1) {
      const bx = -20 + i * 6.5;
      ctx.moveTo(bx, -12);
      ctx.lineTo(bx + 2, -21 - (i % 2) * 3);
    }
    ctx.stroke();
    // Head and snout, low and heavy.
    ctx.fillStyle = coat;
    ctx.beginPath();
    ctx.ellipse(24, 2, 13, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8a6b4a';
    ctx.beginPath();
    ctx.ellipse(35, 5, 6.5, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Tusks: two pale crescents curving up from the jaw.
    ctx.strokeStyle = '#efe6cf';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(29, 8, 7, Math.PI * 1.15, Math.PI * 1.75);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(24, 9, 6, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
    // A red eye when it has your scent.
    ctx.fillStyle = boar.mode === 'graze' ? '#2a2016' : '#ff4530';
    ctx.beginPath();
    ctx.arc(26, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    // Short legs, trotting when it charges.
    ctx.strokeStyle = '#4c3823';
    ctx.lineWidth = 5;
    const trot = boar.mode === 'charge' ? Math.sin(time * 22 + boar.phase) * 5 : 0;
    ctx.beginPath();
    ctx.moveTo(-16, 10);
    ctx.lineTo(-16 + trot, 18);
    ctx.moveTo(14, 10);
    ctx.lineTo(14 - trot, 18);
    ctx.stroke();
    ctx.restore();
    if (boar.hp < boar.maxHp) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(s.x - 22, s.y - 40, 44, 5);
      ctx.fillStyle = '#e8912e';
      ctx.fillRect(s.x - 22, s.y - 40, (44 * boar.hp) / boar.maxHp, 5);
    }
  }

  function drawWolf(wolf, time) {
    const s = toScreen(wolf.x, wolf.y);
    const alpha = wolf.kind === 'alpha';
    const k = alpha ? 1.5 : 1;
    const gallop = wolf.state === 'chase' ? Math.sin(time * 15 + wolf.phase) * 3 : 0;
    const facing = wolf.x >= wolf.prevX ? 1 : -1; // the head leads the way it moves
    ctx.save();
    ctx.translate(s.x, s.y + gallop * 0.3);
    ctx.scale(facing, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10 * k, 16 * k, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    const pelt = wolf.flee > 0 ? '#7d6a6a' : alpha ? '#33333d' : '#5a5f6a';
    ctx.fillStyle = pelt;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19 * k, 10.5 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    if (alpha) {
      // The Ashmane's ruff: a spiky mane along the neck.
      ctx.beginPath();
      for (let i = 0; i < 5; i += 1) {
        const a = -0.9 + i * 0.42;
        ctx.moveTo(Math.cos(a) * 12, -8 + Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a) * 19, -14 + Math.sin(a) * 5);
        ctx.lineTo(Math.cos(a + 0.2) * 12, -6 + Math.sin(a + 0.2) * 4);
      }
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(15 * k, -6 * k, 9.5 * k, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8 * k, -13 * k);
    ctx.lineTo(11 * k, -21 * k);
    ctx.lineTo(15 * k, -13 * k);
    ctx.moveTo(15 * k, -14 * k);
    ctx.lineTo(19 * k, -21 * k);
    ctx.lineTo(21 * k, -12 * k);
    ctx.fill();
    ctx.fillStyle = alpha ? '#26262e' : '#454a55';
    ctx.beginPath();
    ctx.ellipse(25 * k, -4 * k, 6.5 * k, 4 * k, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = wolf.state === 'chase' ? '#ff4530' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(13.5 * k, -8 * k, alpha ? 2.6 : 2, 0, Math.PI * 2);
    ctx.arc(18.5 * k, -8 * k, alpha ? 2.6 : 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pelt;
    ctx.lineWidth = 5 * k;
    ctx.beginPath();
    ctx.moveTo(-17 * k, -2);
    ctx.quadraticCurveTo(-27 * k, -9 + gallop, -25 * k, 2);
    ctx.stroke();
    ctx.restore();
    if (wolf.hp < wolf.maxHp) {
      const w = alpha ? 52 : 36;
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.fillRect(s.x - w / 2, s.y - 36 * k, w, 5);
      ctx.fillStyle = alpha ? '#ff4530' : '#e0524a';
      ctx.fillRect(s.x - w / 2, s.y - 36 * k, (w * wolf.hp) / wolf.maxHp, 5);
    }
  }

  function drawPlayer(s, time) {
    const p = s.player;
    const pos = toScreen(p.x, p.y);
    const bob = p.moving ? Math.sin(p.walkCycle) * 2.2 : Math.sin(time * 2) * 1;
    ctx.save();
    ctx.translate(pos.x, pos.y + bob);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12 - bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Spear on the back, axe in hand — your crafts show on your person.
    if (p.hasSpear) {
      ctx.strokeStyle = '#8a6b3f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-p.facing * 9, 9);
      ctx.lineTo(p.facing * 15, -28);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.moveTo(p.facing * 15, -28);
      ctx.lineTo(p.facing * 22, -19);
      ctx.lineTo(p.facing * 13, -17);
      ctx.closePath();
      ctx.fill();
    }
    // Cloak and hood.
    ctx.fillStyle = '#3f6b4f';
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.quadraticCurveTo(14, -8, 12.5, 11);
    ctx.lineTo(-12.5, 11);
    ctx.quadraticCurveTo(-14, -8, 0, -23);
    ctx.fill();
    ctx.fillStyle = '#d8a03a';
    ctx.fillRect(-12, 6, 25, 3.4);
    ctx.fillStyle = '#2e5238';
    ctx.beginPath();
    ctx.arc(0, -16, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.facing * 3.2, -15, 5.6, 0, Math.PI * 2);
    ctx.fill();
    if (p.hasAxe) {
      ctx.strokeStyle = '#8a6b3f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.facing * 10, 2);
      ctx.lineTo(p.facing * 16, -9);
      ctx.stroke();
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.arc(p.facing * 17, -10, 5, -0.8, 1.4);
      ctx.fill();
    }
    if (p.swing > 0) {
      const progress = 1 - p.swing / 0.22;
      const sweep = p.swingAngle - 0.75 + progress * 1.5;
      ctx.strokeStyle = 'rgba(255,240,180,0.92)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 42, sweep - 0.32, sweep + 0.32);
      ctx.stroke();
    }
    ctx.restore();
    // The work ring: how close this node is to giving out.
    if (p.workTarget && p.workProgress > 0) {
      const t = toScreen(p.workTarget.x, p.workTarget.y);
      ctx.strokeStyle = 'rgba(255,233,176,0.9)';
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.arc(t.x, t.y - 30, 13, -Math.PI / 2, -Math.PI / 2 + p.workProgress * Math.PI * 2);
      ctx.stroke();
    }
  }

  // ---- air, light and warning --------------------------------------------

  function drawParticles(s) {
    for (const pt of s.effects.particles) {
      const pos = toScreen(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFloaters(s) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 14px system-ui, sans-serif';
    for (const f of s.effects.floaters) {
      const pos = toScreen(f.x, f.y);
      ctx.globalAlpha = Math.min(1, (f.life / f.maxLife) * 1.6);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, pos.x, pos.y);
    }
    ctx.globalAlpha = 1;
  }

  function drawAmbientLife(s) {
    const night = isNight(s);
    if (s.timeOfDay >= 0.5) {
      for (const f of s.ambient.fireflies) {
        const pos = toScreen(f.x, f.y);
        if (pos.x < -12 || pos.y < -12 || pos.x > canvas.width + 12 || pos.y > canvas.height + 12) continue;
        const glow = 0.35 + 0.65 * Math.abs(Math.sin(f.phase * 1.5));
        ctx.fillStyle = `rgba(196,255,130,${0.8 * glow})`;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (night) {
      for (const w of s.ambient.wisps) {
        const x = GROVE.x + Math.cos(w.angle) * w.radius;
        const y = GROVE.y + Math.sin(w.angle) * w.radius * 0.7 + Math.sin(w.bob) * 12;
        const pos = toScreen(x, y);
        if (pos.x < -30 || pos.y < -30 || pos.x > canvas.width + 30 || pos.y > canvas.height + 30) continue;
        const g = ctx.createRadialGradient(pos.x, pos.y, 1, pos.x, pos.y, 17);
        g.addColorStop(0, 'rgba(206,170,255,0.85)');
        g.addColorStop(1, 'rgba(206,170,255,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 17, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawRain(s) {
    if (s.rain <= 0) return;
    const drops = s.weather === 'storm' ? 120 : 70;
    ctx.strokeStyle = s.weather === 'storm' ? 'rgba(185,205,235,0.55)' : 'rgba(185,205,235,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < drops; i += 1) {
      const x = (tileHash(i, Math.floor(s.time * 3)) * canvas.width + s.time * 46) % canvas.width;
      const y = (tileHash(i, 7) * canvas.height + s.time * 540) % canvas.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 15);
    }
    ctx.stroke();
  }

  function drawCloudShadows(s, day) {
    if (day < 0.4) return;
    ctx.fillStyle = `rgba(20,34,18,${0.13 * day})`;
    for (let i = 0; i < 3; i += 1) {
      const x = ((tileHash(i, 91) * (canvas.width + 500) + s.time * (9 + i * 4)) % (canvas.width + 500)) - 250;
      const y = tileHash(91, i) * canvas.height;
      ctx.beginPath();
      ctx.ellipse(x, y, 190 + i * 50, 62 + i * 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** The grade: dawn and dusk wash the world amber; deep night cools it blue. */
  function drawGrade(s) {
    const t = s.timeOfDay;
    let tint = null;
    let alpha = 0;
    if (t < 0.14) { tint = '255,170,80'; alpha = 0.13 * (1 - t / 0.14); } // dawn gold
    else if (t >= 0.5 && t < NIGHT_AT) { tint = '255,130,50'; alpha = 0.16 * ((t - 0.5) / (NIGHT_AT - 0.5)); } // dusk ember
    else if (t >= NIGHT_AT) { tint = '40,70,180'; alpha = 0.1; } // night blue
    if (!tint || alpha <= 0.004) return;
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, `rgba(${tint},${alpha})`);
    g.addColorStop(1, `rgba(${tint},${alpha * 0.35})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  /** Fog: a pale blanket that swallows the far trees and shortens the world. */
  function drawFog(s) {
    if (s.fog <= 0.02) return;
    ctx.fillStyle = `rgba(196,206,198,${0.34 * s.fog})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Drifting banks, slower and lower than the cloud shadows.
    ctx.fillStyle = `rgba(210,218,210,${0.16 * s.fog})`;
    for (let i = 0; i < 4; i += 1) {
      const x = ((tileHash(i, 55) * (canvas.width + 600) + s.time * (5 + i * 2)) % (canvas.width + 600)) - 300;
      const y = tileHash(55, i) * canvas.height;
      ctx.beginPath();
      ctx.ellipse(x, y, 260 + i * 40, 54 + i * 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /** Darkness with holes of light; dusk gets a band of ember-orange instead. */
  function drawLighting(s) {
    const day = daylightFactor(s);
    const darkness = 1 - day;
    const p = s.player;
    if (p.hurtFlash > 0) {
      const g = ctx.createRadialGradient(
        canvas.width / 2, canvas.height / 2, canvas.height * 0.32,
        canvas.width / 2, canvas.height / 2, canvas.height * 0.72,
      );
      g.addColorStop(0, 'rgba(180,20,10,0)');
      g.addColorStop(1, `rgba(180,20,10,${0.42 * (p.hurtFlash / 0.5)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    if (darkness <= 0.02) return;
    lightCtx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
    lightCtx.globalCompositeOperation = 'source-over';
    const duskWarm = s.timeOfDay >= 0.5 && s.timeOfDay < NIGHT_AT;
    lightCtx.fillStyle = duskWarm
      ? `rgba(64,26,10,${0.5 * darkness})`
      : `rgba(5,9,26,${0.84 * darkness})`;
    lightCtx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const pp = toScreen(p.x, p.y);
    // Fog eats light: every hole shrinks while the mist is up.
    const fogShrink = 1 - 0.35 * (s.fog ?? 0);
    holes.push({ x: pp.x, y: pp.y, r: 128 * fogShrink });
    for (const struct of s.structures) {
      if (!struct.lit) continue;
      const pos = toScreen(struct.x, struct.y);
      const lift = struct.type === 'beacon' ? 116 : 10;
      const r = (LIGHT_RADIUS[struct.type] ?? 90) * (1 + Math.sin(s.time * 9 + struct.flicker) * 0.02) * fogShrink;
      holes.push({ x: pos.x, y: pos.y - lift, r });
    }
    if (isNight(s)) {
      for (const node of s.nodes) {
        if ((node.type !== 'shroom' && node.type !== 'crystal') || !node.active) continue;
        const pos = toScreen(node.x, node.y);
        if (pos.x < -60 || pos.y < -60 || pos.x > canvas.width + 60 || pos.y > canvas.height + 60) continue;
        holes.push({ x: pos.x, y: pos.y - 10, r: 52 });
      }
    }
    for (const hole of holes) {
      const g = lightCtx.createRadialGradient(hole.x, hole.y, 8, hole.x, hole.y, hole.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.68, 'rgba(0,0,0,0.72)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    ctx.drawImage(lightCanvas, 0, 0);
    // Stars prick through on clear nights.
    if (isNight(s) && s.rain <= 0 && (s.fog ?? 0) < 0.3) {
      ctx.fillStyle = 'rgba(230,238,255,0.5)';
      for (let i = 0; i < 40; i += 1) {
        const x = tileHash(i, 123) * canvas.width;
        const y = tileHash(123, i) * canvas.height * 0.5;
        if (Math.sin(s.time * 0.8 + i) > -0.3) ctx.fillRect(x, y, 1.7, 1.7);
      }
    }
  }

  /** Red claw-marks at the rim, pointing at wolves still off-screen. */
  function drawDangerArrows(s) {
    if (!isNight(s)) return;
    const p = s.player;
    for (const wolf of s.wolves) {
      if (wolf.dead) continue;
      const pos = toScreen(wolf.x, wolf.y);
      const onScreen = pos.x > 0 && pos.x < canvas.width && pos.y > 0 && pos.y < canvas.height;
      const d = Math.hypot(wolf.x - p.x, wolf.y - p.y);
      if (onScreen || d > 780) continue;
      const cx = canvas.width / 2;
      const cy = canvas.height / 2;
      const angle = Math.atan2(pos.y - cy, pos.x - cx);
      const ex = clamp(pos.x, 30, canvas.width - 30);
      const ey = clamp(pos.y, 30, canvas.height - 30);
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(angle);
      ctx.fillStyle = wolf.kind === 'alpha' ? 'rgba(255,40,25,0.95)' : 'rgba(255,84,64,0.8)';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-7, -8);
      ctx.lineTo(-3, 0);
      ctx.lineTo(-7, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function draw(s) {
    resize();
    state = { shakeX: s.effects.shakeX, shakeY: s.effects.shakeY };
    updateCamera(s);
    const time = s.time;
    drawTerrain(s);
    const drawables = [];
    for (const node of s.nodes) {
      drawables.push({
        y: node.y,
        draw: () => (node.type === 'pine' ? drawPine(node, time)
          : node.type === 'rock' ? drawRock(node)
            : node.type === 'bush' ? drawBush(node, time)
              : node.type === 'flax' ? drawFlax(node, time)
                : node.type === 'crystal' ? drawCrystal(node, time, isNight(s))
                  : drawShroom(node, time, isNight(s))),
      });
    }
    for (const struct of s.structures) {
      drawables.push({
        y: struct.y,
        draw: () => (struct.type === 'campfire' ? drawCampfire(struct, time)
          : struct.type === 'torch' ? drawTorch(struct, time)
            : struct.type === 'fence' ? drawFence(struct)
              : struct.type === 'shelter' ? drawShelter(struct)
                : struct.type === 'beacon' ? drawBeacon(struct, time)
                  : drawSnare(struct)),
      });
    }
    for (const rabbit of s.rabbits) drawables.push({ y: rabbit.y, draw: () => drawRabbit(rabbit, time) });
    for (const boar of s.boars) drawables.push({ y: boar.y, draw: () => drawBoar(boar, time) });
    for (const wolf of s.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, time) });
    drawables.push({ y: s.player.y, draw: () => drawPlayer(s, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(s);
    drawCloudShadows(s, daylightFactor(s));
    drawLighting(s);
    drawBeaconBeam(s);
    drawGrade(s);
    drawFog(s);
    drawAmbientLife(s);
    drawRain(s);
    // The storm's punctuation: a white sheet that lives for a breath.
    if (s.lightning > 0.02) {
      ctx.fillStyle = `rgba(235,242,255,${0.5 * s.lightning})`;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    drawFloaters(s);
    drawDangerArrows(s);
    state = null;
  }

  return { draw, resize, camera };
}
