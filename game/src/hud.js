// Mosslight Hollow — the frame around the world: health and hunger bars with
// drawn icons, the day dial with its seven night-pips, the inventory strip,
// the build & craft menu, the message ribbon, and the full screens (title,
// paused, fallen, walked-out). Wood-brown panels, cream text: the same
// palette as the hollow itself, so the frame feels carved from it.
import { NIGHTS_TO_WIN } from './config.js';
import { BUILD_BOOK, costText, canAfford, alreadyCarries } from './crafting.js';
import { isDusk, isNight } from './world.js';
import { contextHint, playerFractions } from './player.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WON = 'won';

const PANEL = 'rgba(16,20,12,0.78)';
const PANEL_EDGE = 'rgba(190,150,90,0.55)';
const CREAM = '#f3e9cf';

export function createHud(canvas) {
  const ctx = canvas.getContext('2d');

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PANEL;
    roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PANEL_EDGE;
    ctx.lineWidth = 1.4;
    roundRect(x, y, w, h, 10);
    ctx.stroke();
  }

  function barIcon(kind, x, y) {
    ctx.fillStyle = '#fff';
    if (kind === 'heart') {
      ctx.beginPath();
      ctx.moveTo(x, y + 4.5);
      ctx.bezierCurveTo(x - 6.5, y - 3, x - 2.2, y - 7.5, x, y - 3.2);
      ctx.bezierCurveTo(x + 2.2, y - 7.5, x + 6.5, y - 3, x, y + 4.5);
      ctx.fill();
    } else {
      // A drumstick: a round of meat and the bone sticking out of it.
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, 5.6, 4.6, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(x + 2, y + 1);
      ctx.lineTo(x + 6.5, y + 5.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x + 7.5, y + 4, 1.9, 0, Math.PI * 2);
      ctx.arc(x + 5.4, y + 6.8, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function bar(x, y, w, h, fraction, fill, label, icon) {
    panel(x - 5, y - 5, w + 10, h + 10);
    ctx.fillStyle = '#1d231b';
    roundRect(x, y, w, h, 5);
    ctx.fill();
    ctx.fillStyle = fill;
    roundRect(x, y, Math.max(6, w * Math.min(1, Math.max(0, fraction))), h, 5);
    ctx.fill();
    barIcon(icon, x + 12, y + h / 2);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 24, y + h / 2 + 0.5);
  }

  /** One inventory slot's picture, drawn never typed: no emoji anywhere. */
  function slotIcon(kind, x, y) {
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
      ctx.fillStyle = '#e5567a';
      for (const [dx, dy] of [[-5, 2], [4, -3], [5, 4]]) {
        ctx.beginPath();
        ctx.arc(x + dx, y + dy, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'fiber') {
      ctx.strokeStyle = '#d8cf8e';
      ctx.lineWidth = 2;
      for (const off of [-5, 0, 5]) {
        ctx.beginPath();
        ctx.moveTo(x + off, y + 7);
        ctx.lineTo(x + off, y - 5);
        ctx.stroke();
        ctx.fillStyle = '#e6dd9a';
        ctx.beginPath();
        ctx.arc(x + off, y - 7, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'mushroom') {
      ctx.fillStyle = '#ddd6c4';
      ctx.fillRect(x - 2, y - 1, 4, 7);
      ctx.fillStyle = '#9a6bff';
      ctx.beginPath();
      ctx.arc(x, y - 1, 7.5, Math.PI, Math.PI * 2);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'meat') {
      ctx.fillStyle = '#b45a41';
      ctx.beginPath();
      ctx.ellipse(x - 2, y - 2, 7, 5.4, -0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#e8e2d2';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(x + 3, y + 2);
      ctx.lineTo(x + 8, y + 7);
      ctx.stroke();
    } else if (kind === 'stew') {
      ctx.fillStyle = '#4a4f59';
      ctx.beginPath();
      ctx.arc(x, y + 1, 8, 0.15 * Math.PI, 0.85 * Math.PI, false);
      ctx.lineTo(x + 7, y - 3);
      ctx.lineTo(x - 7, y - 3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8912e';
      ctx.beginPath();
      ctx.ellipse(x, y - 3, 7, 2.4, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === 'spear') {
      ctx.strokeStyle = '#c8ccd2';
      ctx.lineWidth = 2.6;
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
    } else {
      // axe
      ctx.strokeStyle = '#8a6b3f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 6, y + 9);
      ctx.lineTo(x + 4, y - 5);
      ctx.stroke();
      ctx.fillStyle = '#9aa0a8';
      ctx.beginPath();
      ctx.arc(x + 6, y - 6, 6, -0.7, 1.5);
      ctx.fill();
    }
  }

  function drawInventory(state) {
    const inv = state.inventory;
    const slots = [
      ['wood', inv.wood], ['stone', inv.stone], ['berry', inv.berry], ['fiber', inv.fiber],
      ['mushroom', inv.mushroom], ['meat', inv.meat], ['stew', inv.stew],
    ];
    const toolSlots = [
      ['spear', state.player.hasSpear], ['axe', state.player.hasAxe],
    ];
    const x = 16;
    const y = canvas.height - 66;
    const total = slots.length + toolSlots.length;
    panel(x - 6, y - 20, 46 * total + 12, 74);
    ctx.fillStyle = 'rgba(243,233,207,0.75)';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('PACK', x, y - 9);
    slots.forEach(([kind, count], i) => {
      const sx = x + i * 46;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      roundRect(sx, y, 40, 40, 7);
      ctx.fill();
      slotIcon(kind, sx + 20, y + 14);
      ctx.fillStyle = count > 0 ? '#fff' : 'rgba(255,255,255,0.4)';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(count), sx + 20, y + 32);
    });
    toolSlots.forEach(([kind, owned], i) => {
      const sx = x + (slots.length + i) * 46;
      ctx.fillStyle = owned ? 'rgba(255,210,62,0.16)' : 'rgba(255,255,255,0.04)';
      roundRect(sx, y, 40, 40, 7);
      ctx.fill();
      ctx.globalAlpha = owned ? 1 : 0.35;
      slotIcon(kind, sx + 20, y + 16);
      ctx.globalAlpha = 1;
      ctx.fillStyle = owned ? '#ffd23e' : 'rgba(255,255,255,0.4)';
      ctx.font = 'bold 9px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(owned ? 'HELD' : '—', sx + 20, y + 33);
    });
  }

  function drawDayDial(state) {
    const w = 218;
    const x = canvas.width - w - 14;
    const y = 14;
    panel(x, y, w, 66);
    ctx.fillStyle = CREAM;
    ctx.font = 'bold 19px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`Day ${state.day}`, x + 14, y + 18);
    const phase = isNight(state) ? 'Night' : isDusk(state) ? 'Dusk' : 'Daylight';
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = isNight(state) ? '#bcd0ff' : '#ffd98a';
    ctx.fillText(phase, x + 14, y + 40);
    // The sun/moon dot riding its arc.
    const cx = x + w - 44;
    const cy = y + 40;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 19, Math.PI, Math.PI * 2);
    ctx.stroke();
    const a = Math.PI + state.timeOfDay * Math.PI;
    ctx.fillStyle = isNight(state) ? '#dfe8ff' : '#ffd23e';
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * 19, cy + Math.sin(a) * 19, 5.6, 0, Math.PI * 2);
    ctx.fill();
    // The seven night-pips: the goal, made visible. Filled = endured.
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(243,233,207,0.7)';
    ctx.textAlign = 'left';
    ctx.fillText('NIGHTS', x + 14, y + 57);
    for (let i = 0; i < NIGHTS_TO_WIN; i += 1) {
      const px = x + 62 + i * 21;
      const py = y + 57;
      ctx.beginPath();
      ctx.arc(px, py, 6.4, 0, Math.PI * 2);
      if (i < state.stats.nightsSurvived) {
        ctx.fillStyle = '#ffd23e';
        ctx.fill();
      } else if (i === state.stats.nightsSurvived && isNight(state)) {
        ctx.strokeStyle = '#ff8a7a';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(255,255,255,0.4)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
    }
  }

  function drawMessages(state) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    state.messages.forEach((msg, i) => {
      const y = 30 + i * 27;
      ctx.globalAlpha = Math.min(1, msg.life);
      ctx.font = '13px system-ui, sans-serif';
      const tw = ctx.measureText(msg.text).width;
      ctx.fillStyle = 'rgba(10,16,12,0.7)';
      roundRect(canvas.width / 2 - tw / 2 - 12, y - 12, tw + 24, 24, 12);
      ctx.fill();
      ctx.fillStyle = '#ffe9b0';
      ctx.fillText(msg.text, canvas.width / 2, y);
    });
    ctx.globalAlpha = 1;
  }

  function drawHint(state, nearFire) {
    const hint = contextHint(state, nearFire);
    ctx.font = '13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(hint).width;
    ctx.fillStyle = 'rgba(10,16,12,0.66)';
    roundRect(canvas.width / 2 - tw / 2 - 12, canvas.height - 33, tw + 24, 24, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.fillText(hint, canvas.width / 2, canvas.height - 21);
  }

  function drawBuildMenu(state) {
    const w = 480;
    const h = 56 + BUILD_BOOK.length * 46;
    const x = (canvas.width - w) / 2;
    const y = (canvas.height - h) / 2;
    panel(x, y, w, h);
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('Build & Craft', x + 18, y + 24);
    ctx.fillStyle = 'rgba(243,233,207,0.65)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('B or Esc to close', x + w - 18, y + 24);
    ctx.textAlign = 'left';
    BUILD_BOOK.forEach((entry, i) => {
      const ey = y + 52 + i * 46;
      const afford = canAfford(state.inventory, entry.cost);
      const owned = alreadyCarries(state.player, entry.id);
      const usable = afford && !owned;
      ctx.fillStyle = usable ? 'rgba(255,255,255,0.11)' : 'rgba(255,255,255,0.04)';
      roundRect(x + 12, ey - 19, w - 24, 38, 8);
      ctx.fill();
      ctx.fillStyle = usable ? '#fff' : 'rgba(255,255,255,0.5)';
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(`[${i + 1}] ${entry.label}`, x + 24, ey - 6);
      ctx.font = '11.5px system-ui, sans-serif';
      ctx.fillStyle = 'rgba(255,255,255,0.66)';
      ctx.fillText(`${entry.hint}`, x + 24, ey + 11);
      ctx.textAlign = 'right';
      ctx.font = 'bold 12px system-ui, sans-serif';
      ctx.fillStyle = owned ? '#8aff9a' : afford ? '#ffd98a' : 'rgba(255,255,255,0.45)';
      ctx.fillText(owned ? 'HELD' : costText(entry.cost), x + w - 24, ey - 2);
      ctx.textAlign = 'left';
    });
  }

  function statsLine(state) {
    const st = state.stats;
    return `${st.nightsSurvived} night${st.nightsSurvived === 1 ? '' : 's'} endured · gathered ${st.gathered} · built ${st.built} · cooked ${st.cooked} · wolves down ${st.wolvesDown} · snared ${st.snared}`;
  }

  function drawTitle(state, best) {
    ctx.fillStyle = 'rgba(5,10,6,0.52)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd98a';
    ctx.font = 'bold 58px Georgia, serif';
    ctx.fillText('Mosslight Hollow', canvas.width / 2, canvas.height / 2 - 118);
    ctx.fillStyle = '#e8f0d8';
    ctx.font = 'italic 18px Georgia, serif';
    ctx.fillText('Gather by day. Keep the fire lit. Endure seven nights.', canvas.width / 2, canvas.height / 2 - 76);
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText('Chop pines, crack boulders, pick berries and glowcaps across five wild grounds.', canvas.width / 2, canvas.height / 2 - 34);
    ctx.fillText('Raise a campfire, fence your camp in stone, snare rabbits, cook stew —', canvas.width / 2, canvas.height / 2 - 10);
    ctx.fillText('because at night the pack hunts, and on later nights the Ashmane leads it.', canvas.width / 2, canvas.height / 2 + 14);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('WASD walk · E work · Click strike · B build · F cook at a fire · Q eat', canvas.width / 2, canvas.height / 2 + 52);
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText('Press Space to wake in the hollow', canvas.width / 2, canvas.height / 2 + 88);
    if (best > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '13px system-ui, sans-serif';
      ctx.fillText(`Best so far: ${best} night${best === 1 ? '' : 's'} endured`, canvas.width / 2, canvas.height / 2 + 116);
    }
    void state;
  }

  function drawOver(state) {
    ctx.fillStyle = 'rgba(12,5,5,0.64)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff8a7a';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('The hollow claims another', canvas.width / 2, canvas.height / 2 - 56);
    ctx.fillStyle = '#fff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(statsLine(state), canvas.width / 2, canvas.height / 2 - 12);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Press Space to try again', canvas.width / 2, canvas.height / 2 + 30);
  }

  function drawWon(state) {
    ctx.fillStyle = 'rgba(8,14,6,0.55)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe27a';
    ctx.font = 'bold 46px Georgia, serif';
    ctx.fillText('You walk out of the hollow', canvas.width / 2, canvas.height / 2 - 56);
    ctx.fillStyle = '#fff';
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(`Seven nights endured — the moss lets go of your name.`, canvas.width / 2, canvas.height / 2 - 14);
    ctx.fillText(statsLine(state), canvas.width / 2, canvas.height / 2 + 14);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('Press Space to survive it again', canvas.width / 2, canvas.height / 2 + 52);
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
    ctx.fillText('Press P or Esc to keep surviving', canvas.width / 2, canvas.height / 2 + 24);
  }

  function draw(state, screen, best, buildMenuOpen, nearFire) {
    if (screen === SCREEN_PLAY || screen === SCREEN_PAUSED) {
      const p = state.player;
      const frac = playerFractions(p);
      bar(16, 14, 224, 18, frac.health, frac.health > 0.35 ? '#e0524a' : '#ff2e1e', `${Math.ceil(p.hp)} / 100`, 'heart');
      bar(16, 42, 224, 18, frac.hunger, frac.hunger > 0.3 ? '#e8912e' : '#ff5a1e', `${Math.ceil(p.hunger)} / 100`, 'food');
      drawDayDial(state);
      drawInventory(state);
      drawMessages(state);
      drawHint(state, nearFire);
      if (buildMenuOpen) drawBuildMenu(state);
      if (screen === SCREEN_PAUSED) drawPaused();
    } else if (screen === SCREEN_TITLE) {
      drawTitle(state, best);
    } else if (screen === SCREEN_OVER) {
      drawOver(state);
    } else if (screen === SCREEN_WON) {
      drawWon(state);
    }
  }

  return { draw };
}
