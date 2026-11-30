// Mosslight Hollow — the renderer: one canvas, procedural art only. It paints the
// hollow (grass, pines, stones, berry bushes), the campfire light and the night dark,
// the wolves and the traveller, then the HUD — health, hunger, inventory, day dial,
// build menu and messages — in the same moss-and-ember palette.
import { BUILD, CAMPFIRE_LIGHT, TORCH_LIGHT, WORLD_HEIGHT, WORLD_WIDTH, WOLF } from './config.js';
import { daylight, isDusk, isNight } from './world.js';
import { contextHint, playerFractions } from './player.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const GRASS_DARK = '#2c4a26';
const GRASS_LIGHT = '#4a7038';

/** A stable hash of two integers, for ground detail that never flickers. */
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return (((h ^ (h >> 16)) >>> 0) % 1000) / 1000;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const lightCanvas = document.createElement('canvas');
  const lightCtx = lightCanvas.getContext('2d');
  const camera = { x: 0, y: 0 };

  function resize() {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    canvas.width = w;
    canvas.height = h;
    lightCanvas.width = w;
    lightCanvas.height = h;
  }

  function updateCamera(state) {
    const p = state.player;
    camera.x = Math.max(0, Math.min(WORLD_WIDTH - canvas.width, p.x - canvas.width / 2));
    camera.y = Math.max(0, Math.min(WORLD_HEIGHT - canvas.height, p.y - canvas.height / 2));
  }

  function worldToScreen(x, y) {
    return { x: x - camera.x, y: y - camera.y };
  }

  function drawGround(state) {
    const day = daylight(state);
    const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
    g.addColorStop(0, shade(GRASS_LIGHT, day));
    g.addColorStop(1, shade(GRASS_DARK, day));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Grass tufts and moss patches, placed by tile hash so they never move.
    const tile = 64;
    const x0 = Math.floor(camera.x / tile);
    const y0 = Math.floor(camera.y / tile);
    const x1 = Math.ceil((camera.x + canvas.width) / tile);
    const y1 = Math.ceil((camera.y + canvas.height) / tile);
    for (let tx = x0; tx <= x1; tx += 1) {
      for (let ty = y0; ty <= y1; ty += 1) {
        const h = hash2(tx, ty);
        if (h < 0.45) continue;
        const sx = tx * tile + h * tile - camera.x;
        const sy = ty * tile + hash2(ty, tx) * tile - camera.y;
        ctx.strokeStyle = h > 0.8 ? 'rgba(140,190,90,0.5)' : 'rgba(30,60,25,0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx - 3, sy - 9);
        ctx.moveTo(sx + 3, sy);
        ctx.lineTo(sx + 5, sy - 8);
        ctx.stroke();
        if (h > 0.92) {
          ctx.fillStyle = 'rgba(120,170,80,0.25)';
          ctx.beginPath();
          ctx.ellipse(sx, sy + 4, 26, 12, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
    // The waking clearing: a ring of pale moss where the traveller starts.
    const c = worldToScreen(WORLD_WIDTH / 2, WORLD_HEIGHT / 2);
    ctx.strokeStyle = 'rgba(220,230,180,0.18)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(c.x, c.y, 150, 0, Math.PI * 2);
    ctx.stroke();
  }

  function shade(hex, day) {
    const n = Number.parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255;
    const g = (n >> 8) & 255;
    const b = n & 255;
    const f = 0.25 + 0.75 * day;
    return `rgb(${Math.round(r * f)},${Math.round(g * f)},${Math.round(b * f)})`;
  }

  function drawTree(node, time) {
    const s = worldToScreen(node.x, node.y);
    const sway = Math.sin(time * 0.8 + node.sway) * 3;
    ctx.fillStyle = '#5d4126';
    ctx.fillRect(s.x - 5, s.y - 18, 10, 26);
    ctx.fillStyle = '#2e5d2a';
    ctx.beginPath();
    ctx.arc(s.x + sway, s.y - 34, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#3a7a33';
    ctx.beginPath();
    ctx.arc(s.x - 10 + sway, s.y - 24, 17, 0, Math.PI * 2);
    ctx.arc(s.x + 11 + sway, s.y - 26, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#57a047';
    ctx.beginPath();
    ctx.arc(s.x + sway, s.y - 42, 12, 0, Math.PI * 2);
    ctx.fill();
    if (!node.active) {
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.beginPath();
      ctx.arc(s.x, s.y - 8, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRock(node) {
    const s = worldToScreen(node.x, node.y);
    ctx.fillStyle = '#7d838c';
    ctx.beginPath();
    ctx.moveTo(s.x - 22, s.y + 6);
    ctx.lineTo(s.x - 12, s.y - 16);
    ctx.lineTo(s.x + 8, s.y - 20);
    ctx.lineTo(s.x + 22, s.y - 2);
    ctx.lineTo(s.x + 14, s.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8adb5';
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y - 16);
    ctx.lineTo(s.x + 8, s.y - 20);
    ctx.lineTo(s.x + 2, s.y - 6);
    ctx.closePath();
    ctx.fill();
  }

  function drawBush(node, time) {
    const s = worldToScreen(node.x, node.y);
    ctx.fillStyle = '#2f6b2f';
    ctx.beginPath();
    ctx.arc(s.x - 12, s.y - 4, 14, 0, Math.PI * 2);
    ctx.arc(s.x + 10, s.y - 6, 15, 0, Math.PI * 2);
    ctx.arc(s.x, s.y - 14, 13, 0, Math.PI * 2);
    ctx.fill();
    if (node.active) {
      const twinkle = 0.7 + 0.3 * Math.sin(time * 3 + node.sway);
      ctx.fillStyle = `rgba(217,79,107,${twinkle})`;
      for (const [dx, dy] of [[-14, -8], [8, -12], [2, -2], [14, -4], [-4, -16]]) {
        ctx.beginPath();
        ctx.arc(s.x + dx, s.y + dy, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawCampfire(struct, time) {
    const s = worldToScreen(struct.x, struct.y);
    ctx.fillStyle = '#6d6f75';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 8, 6, 0, Math.PI * 2);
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
    const flick = Math.sin(time * 11 + struct.flicker) * 4 + Math.sin(time * 23) * 2;
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y);
    ctx.quadraticCurveTo(s.x - 6, s.y - 26 - flick, s.x, s.y - 34 - flick);
    ctx.quadraticCurveTo(s.x + 6, s.y - 26 - flick, s.x + 12, s.y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y);
    ctx.quadraticCurveTo(s.x - 3, s.y - 14 - flick * 0.6, s.x, s.y - 20 - flick * 0.6);
    ctx.quadraticCurveTo(s.x + 3, s.y - 14 - flick * 0.6, s.x + 6, s.y);
    ctx.closePath();
    ctx.fill();
  }

  function drawTorch(struct, time) {
    const s = worldToScreen(struct.x, struct.y);
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(s.x, s.y + 8);
    ctx.lineTo(s.x, s.y - 22);
    ctx.stroke();
    const flick = Math.sin(time * 13 + struct.flicker) * 2;
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 28 - flick, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 28 - flick, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawShelter(struct) {
    const s = worldToScreen(struct.x, struct.y);
    ctx.fillStyle = '#7a5a34';
    ctx.beginPath();
    ctx.moveTo(s.x - 44, s.y + 12);
    ctx.lineTo(s.x, s.y - 40);
    ctx.lineTo(s.x + 44, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a6b3f';
    ctx.beginPath();
    ctx.moveTo(s.x - 30, s.y + 12);
    ctx.lineTo(s.x, s.y - 26);
    ctx.lineTo(s.x + 30, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#2c1e10';
    ctx.beginPath();
    ctx.moveTo(s.x - 12, s.y + 12);
    ctx.lineTo(s.x, s.y - 10);
    ctx.lineTo(s.x + 12, s.y + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5d4126';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 44, s.y + 12);
    ctx.lineTo(s.x, s.y - 40);
    ctx.lineTo(s.x + 44, s.y + 12);
    ctx.stroke();
  }

  function drawPlayer(state, time) {
    const p = state.player;
    const s = worldToScreen(p.x, p.y);
    const bob = p.moving ? Math.sin(time * 12) * 2 : Math.sin(time * 2) * 1;
    ctx.save();
    ctx.translate(s.x, s.y + bob);
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 12 - bob, 14, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Cloak.
    ctx.fillStyle = '#3f6b4f';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(13, -8, 12, 10);
    ctx.lineTo(-12, 10);
    ctx.quadraticCurveTo(-13, -8, 0, -22);
    ctx.fill();
    // Hood and face.
    ctx.fillStyle = '#2e5238';
    ctx.beginPath();
    ctx.arc(0, -16, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f2c89b';
    ctx.beginPath();
    ctx.arc(p.facing * 3, -15, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Spear, carried over the shoulder.
    if (p.hasSpear) {
      ctx.strokeStyle = '#8a6b3f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-p.facing * 10, 8);
      ctx.lineTo(p.facing * 16, -26);
      ctx.stroke();
      ctx.fillStyle = '#c8ccd2';
      ctx.beginPath();
      ctx.moveTo(p.facing * 16, -26);
      ctx.lineTo(p.facing * 22, -18);
      ctx.lineTo(p.facing * 14, -16);
      ctx.closePath();
      ctx.fill();
    }
    // Swing arc while gathering or striking.
    if (p.swing > 0) {
      const a = p.swingAngle;
      const progress = 1 - p.swing / 0.22;
      const sweep = a - 0.7 + progress * 1.4;
      ctx.strokeStyle = 'rgba(255,240,180,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 40, sweep - 0.3, sweep + 0.3);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawWolf(wolf, time) {
    const s = worldToScreen(wolf.x, wolf.y);
    const run = wolf.state === 'chase' ? Math.sin(time * 14 + wolf.phase) * 3 : 0;
    ctx.save();
    ctx.translate(s.x, s.y + run * 0.3);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 15, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = wolf.state === 'repelled' ? '#6a6f78' : '#565b66';
    ctx.beginPath();
    ctx.ellipse(0, 0, 18, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Head, ears, snout — turned toward the player.
    ctx.fillStyle = '#4a4f59';
    ctx.beginPath();
    ctx.arc(14, -6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(8, -13);
    ctx.lineTo(11, -20);
    ctx.lineTo(15, -13);
    ctx.moveTo(15, -14);
    ctx.lineTo(19, -20);
    ctx.lineTo(21, -12);
    ctx.fill();
    ctx.fillStyle = '#3a3e47';
    ctx.beginPath();
    ctx.ellipse(24, -4, 6, 4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Glowing eyes.
    ctx.fillStyle = wolf.state === 'chase' ? '#ff5340' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(13, -8, 2, 0, Math.PI * 2);
    ctx.arc(18, -8, 2, 0, Math.PI * 2);
    ctx.fill();
    // Tail.
    ctx.strokeStyle = '#4a4f59';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-16, -2);
    ctx.quadraticCurveTo(-26, -8 + run, -24, 2);
    ctx.stroke();
    ctx.restore();
    // A hurt wolf shows its health, so the player can see the fight working.
    if (wolf.hp < WOLF.health) {
      const w = 34;
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(s.x - w / 2, s.y - 34, w, 5);
      ctx.fillStyle = '#e0524a';
      ctx.fillRect(s.x - w / 2, s.y - 34, (w * wolf.hp) / WOLF.health, 5);
    }
  }

  function drawParticles(state) {
    for (const pt of state.particles) {
      const s = worldToScreen(pt.x, pt.y);
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawFireflies(state, time) {
    if (!isNight(state) && !isDusk(state)) return;
    for (const f of state.fireflies) {
      const s = worldToScreen(f.x, f.y);
      if (s.x < -10 || s.y < -10 || s.x > canvas.width + 10 || s.y > canvas.height + 10) continue;
      const glow = 0.4 + 0.6 * Math.abs(Math.sin(f.phase * 1.4));
      ctx.fillStyle = `rgba(190,255,120,${0.75 * glow})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    void time;
  }

  function drawRain(state) {
    if (state.rain <= 0) return;
    ctx.strokeStyle = 'rgba(180,200,230,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < 60; i += 1) {
      const x = (hash2(i, Math.floor(state.time * 3)) * canvas.width + state.time * 40) % canvas.width;
      const y = (hash2(i, 7) * canvas.height + state.time * 520) % canvas.height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 14);
    }
    ctx.stroke();
  }

  /** Darkness with holes of warm light around fires, torches and the traveller. */
  function drawNightLight(state) {
    const day = daylight(state);
    const darkness = 1 - day;
    if (darkness <= 0.02) return;
    lightCtx.clearRect(0, 0, lightCanvas.width, lightCanvas.height);
    lightCtx.globalCompositeOperation = 'source-over';
    lightCtx.fillStyle = `rgba(6,10,28,${0.82 * darkness})`;
    lightCtx.fillRect(0, 0, lightCanvas.width, lightCanvas.height);
    lightCtx.globalCompositeOperation = 'destination-out';
    const holes = [];
    const p = worldToScreen(state.player.x, state.player.y);
    holes.push({ x: p.x, y: p.y, r: 130 });
    for (const s of state.structures) {
      if (!s.lit) continue;
      const pos = worldToScreen(s.x, s.y);
      const r = s.type === 'campfire' ? CAMPFIRE_LIGHT : s.type === 'torch' ? TORCH_LIGHT : 90;
      holes.push({ x: pos.x, y: pos.y - 10, r });
    }
    for (const hole of holes) {
      const g = lightCtx.createRadialGradient(hole.x, hole.y, 10, hole.x, hole.y, hole.r);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(0.7, 'rgba(0,0,0,0.75)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      lightCtx.fillStyle = g;
      lightCtx.beginPath();
      lightCtx.arc(hole.x, hole.y, hole.r, 0, Math.PI * 2);
      lightCtx.fill();
    }
    ctx.drawImage(lightCanvas, 0, 0);
  }

  /** A small drawn icon for a bar: a heart for health, a drumstick for hunger. */
  function drawBarIcon(kind, x, y) {
    if (kind === 'heart') {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.moveTo(x, y + 4);
      ctx.bezierCurveTo(x - 6, y - 3, x - 2, y - 7, x, y - 3);
      ctx.bezierCurveTo(x + 2, y - 7, x + 6, y - 3, x, y + 4);
      ctx.fill();
    } else {
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(x - 1, y - 1, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 2);
      ctx.lineTo(x + 6, y + 6);
      ctx.stroke();
    }
  }

  function bar(x, y, w, h, fraction, fill, label, icon) {
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    roundRect(x - 4, y - 4, w + 8, h + 8, 7);
    ctx.fill();
    ctx.fillStyle = '#20261f';
    roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = fill;
    roundRect(x, y, Math.max(6, w * Math.min(1, Math.max(0, fraction))), h, 5);
    ctx.fill();
    drawBarIcon(icon, x + 11, y + h / 2);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 22, y + h / 2 + 0.5);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  /** Inventory icons are drawn shapes, never emoji: headless Chrome has no emoji font. */
  function drawSlotIcon(kind, x, y) {
    if (kind === 'wood') {
      ctx.fillStyle = '#8a6b3f';
      ctx.beginPath();
      ctx.roundRect(x - 9, y - 4, 18, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#c9a86a';
      ctx.beginPath();
      ctx.arc(x + 9, y, 4, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'stone') {
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 5);
      ctx.lineTo(x - 4, y - 7);
      ctx.lineTo(x + 6, y - 6);
      ctx.lineTo(x + 9, y + 4);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'berry') {
      ctx.fillStyle = '#d94f6b';
      for (const [dx, dy] of [[-5, 2], [4, -3], [5, 4]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.strokeStyle = '#c8ccd2';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 8);
      ctx.lineTo(x + 6, y - 6);
      ctx.stroke();
      ctx.fillStyle = '#e8ecf0';
      ctx.beginPath();
      ctx.moveTo(x + 6, y - 6);
      ctx.lineTo(x + 11, y + 1);
      ctx.lineTo(x + 3, y - 1);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawInventory(state) {
    const inv = state.inventory;
    const slots = [
      { label: 'Wood', count: inv.wood, kind: 'wood' },
      { label: 'Stone', count: inv.stone, kind: 'stone' },
      { label: 'Berry', count: inv.berry, kind: 'berry' },
      { label: 'Spear', count: state.player.hasSpear ? 1 : 0, kind: 'spear' },
    ];
    const x = 16;
    const y = canvas.height - 64;
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    roundRect(x - 6, y - 6, 46 * slots.length + 12, 52, 9);
    ctx.fill();
    slots.forEach((slot, i) => {
      const sx = x + i * 46;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(sx, y, 40, 40, 7);
      ctx.fill();
      drawSlotIcon(slot.kind, sx + 20, y + 14);
      ctx.fillStyle = slot.count > 0 ? '#fff' : 'rgba(255,255,255,0.45)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(slot.count), sx + 20, y + 32);
    });
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = '11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('INVENTORY', x, y - 12);
  }

  function drawDayDial(state) {
    const x = canvas.width - 120;
    const y = 52;
    ctx.fillStyle = 'rgba(10,16,12,0.72)';
    roundRect(x - 58, y - 34, 176, 62, 9);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Day ${state.day}`, x - 46, y - 12);
    const phase = isNight(state) ? '☾ Night' : isDusk(state) ? '☀ Dusk' : '☀ Day';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = isNight(state) ? '#bcd0ff' : '#ffd98a';
    ctx.fillText(phase, x - 46, y + 12);
    // The arc the sun/moon travels along the day.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x + 92, y + 2, 20, Math.PI, Math.PI * 2);
    ctx.stroke();
    const a = Math.PI + state.timeOfDay * Math.PI;
    const dotX = x + 92 + Math.cos(a) * 20;
    const dotY = y + 2 + Math.sin(a) * 20;
    ctx.fillStyle = isNight(state) ? '#dfe8ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(dotX, dotY, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawBuildMenu(state) {
    const entries = [
      ['1', 'campfire'],
      ['2', 'torch'],
      ['3', 'shelter'],
      ['4', 'spear'],
    ];
    const w = 420;
    const h = 34 + entries.length * 44;
    const x = (canvas.width - w) / 2;
    const y = (canvas.height - h) / 2;
    ctx.fillStyle = 'rgba(8,14,10,0.88)';
    roundRect(x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = '#8a6b3f';
    ctx.lineWidth = 2;
    roundRect(x, y, w, h, 12);
    ctx.stroke();
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Build & Craft  (B to close)', x + 18, y + 22);
    entries.forEach(([key, type], i) => {
      const cost = BUILD[type];
      const afford = state.inventory.wood >= cost.wood && state.inventory.stone >= cost.stone;
      const owned = type === 'spear' && state.player.hasSpear;
      const ey = y + 46 + i * 44;
      ctx.fillStyle = afford && !owned ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.04)';
      roundRect(x + 12, ey - 18, w - 24, 36, 8);
      ctx.fill();
      ctx.fillStyle = afford && !owned ? '#fff' : 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`[${key}] ${cost.label}`, x + 24, ey);
      ctx.font = '12px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.fillText(`${cost.hint} — ${cost.wood} wood, ${cost.stone} stone`, x + 24, ey + 15);
      if (owned) {
        ctx.fillStyle = '#8aff9a';
        ctx.font = 'bold 12px system-ui, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('OWNED', x + w - 24, ey);
        ctx.textAlign = 'left';
      }
    });
  }

  function drawMessages(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    state.messages.forEach((msg, i) => {
      const y = 96 + i * 26;
      ctx.globalAlpha = Math.min(1, msg.life);
      ctx.fillStyle = 'rgba(10,16,12,0.7)';
      ctx.font = '13px system-ui, sans-serif';
      const tw = ctx.measureText(msg.text).width;
      roundRect(canvas.width / 2 - tw / 2 - 12, y - 12, tw + 24, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(msg.text, canvas.width / 2, y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHint(state) {
    const hint = contextHint(state, state.player.gatherTarget);
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(hint).width;
    ctx.fillStyle = 'rgba(10,16,12,0.62)';
    roundRect(canvas.width / 2 - tw / 2 - 12, canvas.height - 34, tw + 24, 24, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(hint, canvas.width / 2, canvas.height - 22);
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(6,12,8,0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 54px Georgia, serif';
    ctx.fillText('Mosslight Hollow', canvas.width / 2, canvas.height / 2 - 96);
    ctx.fillStyle = '#e8f0d8';
    ctx.font = '18px Georgia, serif';
    ctx.fillText('A survival game — gather by day, keep the fire lit by night.', canvas.width / 2, canvas.height / 2 - 52);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('WASD move · E gather · Click attack · B build · Q eat berries', canvas.width / 2, canvas.height / 2 - 18);
    ctx.fillText('Chop pines, crack stones, pick mossberries. Raise a campfire', canvas.width / 2, canvas.height / 2 + 8);
    ctx.fillText('before dusk — the wolves come out at night.', canvas.width / 2, canvas.height / 2 + 30);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText('Press Space or click to begin', canvas.width / 2, canvas.height / 2 + 76);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(`Best survival: ${best} day${best === 1 ? '' : 's'}`, canvas.width / 2, canvas.height / 2 + 104);
    }
    void state;
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(10,6,6,0.62)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('The hollow claims another', canvas.width / 2, canvas.height / 2 - 60);
    ctx.fillStyle = '#fff';
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillText(
      `You survived ${state.stats.daysSurvived} night${state.stats.daysSurvived === 1 ? '' : 's'} · gathered ${state.stats.gathered} times · built ${state.stats.built} things · drove off ${state.stats.wolvesDown} wolves`,
      canvas.width / 2, canvas.height / 2 - 16,
    );
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Press Space to try again', canvas.width / 2, canvas.height / 2 + 30);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(6,10,8,0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText('Paused', canvas.width / 2, canvas.height / 2 - 10);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText('Press P or Esc to keep surviving', canvas.width / 2, canvas.height / 2 + 22);
  }

  function draw(state, screen, best, buildMenuOpen) {
    resize();
    updateCamera(state);
    const time = state.time;
    drawGround(state);
    const p = state.player;
    // Draw order: far nodes first so near ones overlap (simple painter's sort by y).
    const drawables = [];
    for (const node of state.nodes) drawables.push({ y: node.y, draw: () => (node.type === 'tree' ? drawTree(node, time) : node.type === 'rock' ? drawRock(node) : drawBush(node, time)) });
    for (const s of state.structures) drawables.push({ y: s.y, draw: () => (s.type === 'campfire' ? drawCampfire(s, time) : s.type === 'torch' ? drawTorch(s, time) : drawShelter(s)) });
    for (const wolf of state.wolves) drawables.push({ y: wolf.y, draw: () => drawWolf(wolf, time) });
    drawables.push({ y: p.y, draw: () => drawPlayer(state, time) });
    drawables.sort((a, b) => a.y - b.y);
    for (const d of drawables) d.draw();
    drawParticles(state);
    drawFireflies(state, time);
    drawRain(state);
    drawNightLight(state);

    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const frac = playerFractions(p);
      bar(16, 16, 220, 18, frac.health, frac.health > 0.35 ? '#e0524a' : '#ff2e1e', `${Math.ceil(p.hp)} / 100`, 'heart');
      bar(16, 44, 220, 18, frac.hunger, frac.hunger > 0.3 ? '#e8912e' : '#ff5a1e', `${Math.ceil(p.hunger)} / 100`, 'food');
      drawDayDial(state);
      drawInventory(state);
      drawMessages(state);
      drawHint(state);
      if (buildMenuOpen) drawBuildMenu(state);
      if (screen === SCREEN_PAUSED) drawPaused();
    } else if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
    } else if (screen === SCREEN_OVER) {
      drawOver(state);
    }
  }

  return { draw, resize, worldToScreen, camera };
}
