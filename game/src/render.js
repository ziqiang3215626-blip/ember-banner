// Ember Banner — the renderer. Plain canvas 2D, no assets: terrain, units and
// panels are all drawn from code so the game is a handful of text files and
// renders identically in a browser and in the screenshot harness.

import {
  FIELD, COLS, ROWS, TILE, BOARD, PANEL, FONT, COLORS, CLASSES, MAPS, TERRAIN,
} from './config.js';
import { terrainAt, living } from './world.js';

export const tileCenter = (x, y) => [BOARD.x + x * TILE + TILE / 2, BOARD.y + y * TILE + TILE / 2];
export const END_TURN_BTN = { x: PANEL.x + 24, y: PANEL.y + PANEL.h - 76, w: PANEL.w - 48, h: 52 };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '400') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// Deterministic per-tile decoration (same tile, same tufts every frame).
function tileRand(x, y, salt) {
  let h = (x * 374761393 + y * 668265263 + salt * 2246822519) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawTerrain(ctx, state, t) {
  const map = MAPS[state.mapIndex];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = BOARD.x + x * TILE, py = BOARD.y + y * TILE;
    const kind = map.grid[y][x];
    if (kind === '~') {
      ctx.fillStyle = COLORS.water;
      ctx.fillRect(px, py, TILE, TILE);
      ctx.strokeStyle = COLORS.waterLight;
      ctx.lineWidth = 2;
      for (let i = 0; i < 2; i++) {
        const wy = py + 16 + i * 22 + Math.sin(t * 1.6 + x + i * 2) * 2;
        ctx.beginPath();
        ctx.moveTo(px + 8, wy);
        ctx.quadraticCurveTo(px + TILE / 2, wy - 5, px + TILE - 8, wy);
        ctx.stroke();
      }
      continue;
    }
    ctx.fillStyle = (x + y) % 2 === 0 ? COLORS.plainsA : COLORS.plainsB;
    ctx.fillRect(px, py, TILE, TILE);
    // Grass tufts.
    ctx.strokeStyle = 'rgba(46, 84, 34, 0.55)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      const gx = px + 8 + tileRand(x, y, i) * (TILE - 16);
      const gy = py + 10 + tileRand(x, y, i + 9) * (TILE - 18);
      ctx.beginPath();
      ctx.moveTo(gx, gy); ctx.lineTo(gx - 2.5, gy - 6);
      ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 4.5, gy - 7);
      ctx.stroke();
    }
    if (kind === 'F') {
      for (const [ox, oy, s] of [[16, 34, 1], [36, 26, 0.8], [27, 42, 0.9]]) {
        const cx = px + ox, cy = py + oy;
        ctx.fillStyle = '#5d4226';
        ctx.fillRect(cx - 2, cy, 4, 8 * s);
        ctx.fillStyle = COLORS.forestDark;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26 * s);
        ctx.lineTo(cx - 13 * s, cy + 2);
        ctx.lineTo(cx + 13 * s, cy + 2);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = COLORS.forest;
        ctx.beginPath();
        ctx.moveTo(cx, cy - 26 * s);
        ctx.lineTo(cx - 8 * s, cy - 6 * s);
        ctx.lineTo(cx + 8 * s, cy - 6 * s);
        ctx.closePath(); ctx.fill();
      }
    } else if (kind === 'H') {
      ctx.fillStyle = COLORS.hill;
      ctx.beginPath();
      ctx.moveTo(px + 6, py + TILE - 8);
      ctx.lineTo(px + TILE / 2, py + 12);
      ctx.lineTo(px + TILE - 6, py + TILE - 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = COLORS.hillDark;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 12);
      ctx.lineTo(px + TILE - 6, py + TILE - 8);
      ctx.lineTo(px + TILE / 2, py + TILE - 8);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 12);
      ctx.lineTo(px + TILE / 2 - 6, py + 22);
      ctx.lineTo(px + TILE / 2 + 6, py + 22);
      ctx.closePath(); ctx.fill();
    } else if (kind === '+') {
      ctx.fillStyle = COLORS.fortDark;
      ctx.fillRect(px + 7, py + 16, TILE - 14, TILE - 22);
      ctx.fillStyle = COLORS.fort;
      ctx.fillRect(px + 10, py + 19, TILE - 20, TILE - 28);
      ctx.fillStyle = COLORS.fortDark;
      for (let i = 0; i < 4; i++) ctx.fillRect(px + 9 + i * 11, py + 10, 7, 9);
      ctx.fillStyle = '#3a3f46';
      ctx.fillRect(px + TILE / 2 - 5, py + TILE - 20, 10, 14);
      // Banner on the fort: ember for the player's colour.
      ctx.strokeStyle = '#3a3f46';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 16);
      ctx.lineTo(px + TILE / 2, py + 4);
      ctx.stroke();
      ctx.fillStyle = COLORS.ember;
      ctx.beginPath();
      ctx.moveTo(px + TILE / 2, py + 4);
      ctx.lineTo(px + TILE / 2 + 11, py + 7.5);
      ctx.lineTo(px + TILE / 2, py + 11);
      ctx.closePath(); ctx.fill();
    }
  }
  // Grid lines + board frame.
  ctx.strokeStyle = 'rgba(20, 30, 18, 0.28)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(BOARD.x + x * TILE, BOARD.y);
    ctx.lineTo(BOARD.x + x * TILE, BOARD.y + BOARD.h);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(BOARD.x, BOARD.y + y * TILE);
    ctx.lineTo(BOARD.x + BOARD.w, BOARD.y + y * TILE);
    ctx.stroke();
  }
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 3;
  ctx.strokeRect(BOARD.x - 1.5, BOARD.y - 1.5, BOARD.w + 3, BOARD.h + 3);
}

function drawHighlights(ctx, ui, t) {
  const fill = (tiles, color) => {
    ctx.fillStyle = color;
    for (const [x, y] of tiles) ctx.fillRect(BOARD.x + x * TILE + 1, BOARD.y + y * TILE + 1, TILE - 2, TILE - 2);
  };
  if (ui.moveTiles) fill(ui.moveTiles, COLORS.moveHi);
  if (ui.strikeTiles) fill(ui.strikeTiles, COLORS.attackHi);
  if (ui.healTiles) fill(ui.healTiles, COLORS.healHi);
  if (ui.path && ui.path.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [x, y] of ui.path) {
      const [cx, cy] = tileCenter(x, y);
      ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (ui.selected && ui.selected.alive) {
    const [cx, cy] = tileCenter(ui.selected.rx, ui.selected.ry);
    const pulse = 2 + Math.sin(t * 5) * 1.2;
    ctx.strokeStyle = COLORS.selectHi;
    ctx.lineWidth = 3;
    roundRect(ctx, cx - TILE / 2 + pulse, cy - TILE / 2 + pulse, TILE - pulse * 2, TILE - pulse * 2, 8);
    ctx.stroke();
  }
  if (ui.hover) {
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(BOARD.x + ui.hover[0] * TILE + 1, BOARD.y + ui.hover[1] * TILE + 1, TILE - 2, TILE - 2);
  }
}

// A little hooded figure per unit; the weapon tells the class at a glance.
function drawUnit(ctx, u, t) {
  const [cx0, cy0] = tileCenter(u.rx, u.ry);
  const bob = u.acted ? 0 : Math.sin(t * 2.4 + u.id * 1.7) * 1.4;
  const lunge = u.lunge > 0 ? Math.sin((0.3 - u.lunge) / 0.3 * Math.PI) * 9 : 0;
  const cx = cx0 + u.lungeDx * lunge;
  const cy = cy0 + bob + u.lungeDy * lunge;
  const big = u.cls === 'brute' ? 1.22 : 1;
  const cloak = u.side === 'player' ? COLORS.ember : COLORS.ash;
  const cloakDark = u.side === 'player' ? COLORS.emberDark : COLORS.ashDark;

  // Shadow + side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(cx0, cy0 + 20, 17 * big, 6, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = u.acted ? 'rgba(255,255,255,0.35)' : (u.side === 'player' ? COLORS.gold : '#c9a6ff');
  ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.ellipse(cx0, cy0 + 19, 18 * big, 7, 0, 0, Math.PI * 2); ctx.stroke();

  ctx.save();
  if (u.acted) ctx.globalAlpha = 0.62;
  // Cloak body.
  ctx.fillStyle = cloakDark;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 14 * big);
  ctx.quadraticCurveTo(cx + 15 * big, cy - 6, cx + 13 * big, cy + 18 * big);
  ctx.lineTo(cx - 13 * big, cy + 18 * big);
  ctx.quadraticCurveTo(cx - 15 * big, cy - 6, cx, cy - 14 * big);
  ctx.fill();
  ctx.fillStyle = cloak;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 14 * big);
  ctx.quadraticCurveTo(cx + 10 * big, cy - 5, cx + 8 * big, cy + 18 * big);
  ctx.lineTo(cx - 8 * big, cy + 18 * big);
  ctx.quadraticCurveTo(cx - 10 * big, cy - 5, cx, cy - 14 * big);
  ctx.fill();
  // Head + hood.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath(); ctx.arc(cx, cy - 15 * big, 8.5 * big, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = cloakDark;
  ctx.beginPath(); ctx.arc(cx, cy - 17 * big, 9.5 * big, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  ctx.fillRect(cx - 9.5 * big, cy - 18 * big, 19 * big, 3.4 * big);
  // Eyes.
  ctx.fillStyle = '#26221c';
  ctx.beginPath(); ctx.arc(cx - 3.2 * big, cy - 14.5 * big, 1.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx + 3.2 * big, cy - 14.5 * big, 1.3, 0, Math.PI * 2); ctx.fill();

  // Weapon by class, held to the right.
  const wx = cx + 13 * big, wy = cy + 2;
  ctx.lineCap = 'round';
  if (u.cls === 'knight' || u.cls === 'raider') {
    ctx.strokeStyle = '#d9dee6'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(wx, wy + 8); ctx.lineTo(wx + 7, wy - 14); ctx.stroke();
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(wx - 3, wy + 4); ctx.lineTo(wx + 4, wy + 9); ctx.stroke();
    if (u.cls === 'knight') { // shield
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath();
      ctx.moveTo(cx - 16, cy - 4); ctx.lineTo(cx - 7, cy - 4);
      ctx.lineTo(cx - 7, cy + 8); ctx.lineTo(cx - 11.5, cy + 14);
      ctx.lineTo(cx - 16, cy + 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = COLORS.ember;
      ctx.fillRect(cx - 12.6, cy - 2, 2.4, 10);
    }
  } else if (u.cls === 'archer' || u.cls === 'skirmish') {
    ctx.strokeStyle = '#7a5230'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx, wy - 2, 13, -Math.PI * 0.62, Math.PI * 0.62); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 1.4;
    const a1 = -Math.PI * 0.62, a2 = Math.PI * 0.62;
    ctx.beginPath();
    ctx.moveTo(wx + Math.cos(a1) * 13, wy - 2 + Math.sin(a1) * 13);
    ctx.lineTo(wx + Math.cos(a2) * 13, wy - 2 + Math.sin(a2) * 13);
    ctx.stroke();
  } else if (u.cls === 'mage' || u.cls === 'shaman') {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(wx, wy + 14); ctx.lineTo(wx + 2, wy - 14); ctx.stroke();
    const orb = ctx.createRadialGradient(wx + 2, wy - 17, 1, wx + 2, wy - 17, 8);
    orb.addColorStop(0, u.cls === 'mage' ? '#ffd9a0' : '#d9b3ff');
    orb.addColorStop(1, u.cls === 'mage' ? COLORS.ember : COLORS.ash);
    ctx.fillStyle = orb;
    ctx.beginPath(); ctx.arc(wx + 2, wy - 17, 6.4, 0, Math.PI * 2); ctx.fill();
  } else if (u.cls === 'cleric') {
    ctx.strokeStyle = '#8a6a35'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(wx, wy + 13); ctx.lineTo(wx, wy - 12); ctx.stroke();
    ctx.fillStyle = COLORS.gold;
    ctx.fillRect(wx - 1.8, wy - 19, 3.6, 10);
    ctx.fillRect(wx - 5, wy - 16, 10, 3.6);
  } else if (u.cls === 'brute') {
    ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(wx, wy + 10); ctx.lineTo(wx + 9, wy - 12); ctx.stroke();
    ctx.fillStyle = '#8a8f98';
    ctx.beginPath(); ctx.arc(wx + 10, wy - 14, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Hit flash.
  if (u.flash > 0) {
    ctx.fillStyle = `rgba(255, 240, 220, ${Math.min(0.75, u.flash * 2)})`;
    ctx.beginPath(); ctx.arc(cx, cy, 20 * big, 0, Math.PI * 2); ctx.fill();
  }

  // HP bar + number.
  const bw = 40, bh = 6, bx = cx0 - bw / 2, by = cy0 - TILE / 2 + 3;
  ctx.fillStyle = 'rgba(20,20,20,0.72)';
  roundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3); ctx.fill();
  const frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = frac > 0.55 ? COLORS.hpGood : frac > 0.28 ? COLORS.hpMid : COLORS.hpBad;
  if (frac > 0) { roundRect(ctx, bx, by, bw * frac, bh, 3); ctx.fill(); }
  text(ctx, String(u.hp), cx0, by + bh / 2 + 0.5, 10, COLORS.white, 'center', '700');
}

function hpBar(ctx, x, y, w, hp, maxHp) {
  ctx.fillStyle = 'rgba(46,42,32,0.22)';
  roundRect(ctx, x, y, w, 10, 5); ctx.fill();
  const frac = Math.max(0, hp / maxHp);
  ctx.fillStyle = frac > 0.55 ? COLORS.hpGood : frac > 0.28 ? COLORS.hpMid : COLORS.hpBad;
  if (frac > 0) { roundRect(ctx, x, y, w * frac, 10, 5); ctx.fill(); }
}

function drawPanel(ctx, state, ui) {
  const { x, y, w, h } = PANEL;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 2.4;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();

  const focus = ui.focus;
  let cy = y + 30;
  if (focus) {
    const c = CLASSES[focus.cls];
    const terr = terrainAt(state, focus.x, focus.y);
    ctx.fillStyle = focus.side === 'player' ? COLORS.ember : COLORS.ash;
    ctx.beginPath(); ctx.arc(x + 34, cy + 6, 15, 0, Math.PI * 2); ctx.fill();
    text(ctx, c.glyph, x + 34, cy + 7, 16, COLORS.white, 'center', '800');
    text(ctx, focus.name, x + 58, cy, 24, COLORS.ink, 'left', '800');
    text(ctx, focus.side === 'player' ? 'Your banner' : 'Raider', x + w - 24, cy, 14,
      focus.side === 'player' ? COLORS.emberDark : COLORS.ashDark, 'right', '700');
    cy += 30;
    hpBar(ctx, x + 24, cy, w - 150, focus.hp, focus.maxHp);
    text(ctx, `${focus.hp} / ${focus.maxHp} HP`, x + w - 24, cy + 5, 15, COLORS.ink, 'right', '700');
    cy += 30;
    const range = c.range[0] === c.range[1] ? `${c.range[0]}` : `${c.range[0]}–${c.range[1]}`;
    const stats = [
      ['Move', c.move], ['Range', range], ['Attack', c.atk], ['Armour', c.def],
    ];
    if (c.heal) stats.push(['Heal', c.heal]);
    if (c.splash) stats.push(['Splash', c.splash]);
    stats.forEach(([label, value], i) => {
      const sx = x + 24 + i * ((w - 48) / stats.length);
      text(ctx, label, sx, cy, 12.5, COLORS.inkSoft, 'left', '600');
      text(ctx, String(value), sx, cy + 21, 19, COLORS.ink, 'left', '800');
    });
    cy += 52;
    text(ctx, `Standing on ${terr.name}${terr.def ? ` (+${terr.def} defence)` : ''}${terr.heal ? `, mends ${terr.heal}/round` : ''}`,
      x + 24, cy, 14.5, COLORS.inkSoft);
    cy += 26;
    if (ui.preview) {
      ctx.fillStyle = 'rgba(224, 91, 42, 0.13)';
      roundRect(ctx, x + 16, cy - 13, w - 32, 30, 8); ctx.fill();
      let preview = ui.preview;
      ctx.font = `700 15px ${FONT}`;
      while (preview.length > 4 && ctx.measureText(preview).width > w - 48) preview = preview.slice(0, -2);
      if (preview !== ui.preview) preview = preview.trimEnd() + '…';
      text(ctx, preview, x + 24, cy + 2, 15, COLORS.emberDark, 'left', '700');
      cy += 34;
    }
  } else {
    text(ctx, 'No unit selected', x + 24, cy, 20, COLORS.ink, 'left', '800');
    cy += 28;
    text(ctx, 'Click one of your heroes to see where they can go.', x + 24, cy, 14.5, COLORS.inkSoft);
    cy += 30;
  }

  // Turn order: two columns, heroes left and raiders right; acted units
  // dimmed, the dead marked fallen.
  cy += 6;
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(x + 20, cy); ctx.lineTo(x + w - 20, cy); ctx.stroke();
  cy += 24;
  text(ctx, state.phase === 'player' ? '▶ Your phase' : '▶ Enemy phase', x + 24, cy, 16,
    state.phase === 'player' ? COLORS.emberDark : COLORS.ashDark, 'left', '800');
  text(ctx, `Round ${state.round}`, x + w - 24, cy, 15, COLORS.inkSoft, 'right', '700');
  cy += 20;
  const colW = (w - 48) / 2;
  let rowsUsed = 0;
  ['player', 'enemy'].forEach((side, col) => {
    const cx0 = x + 24 + col * (colW + 8);
    text(ctx, side === 'player' ? 'Your banner' : 'Raiders', cx0, cy, 13,
      side === 'player' ? COLORS.emberDark : COLORS.ashDark, 'left', '800');
    const units = state.units.filter((v) => v.side === side);
    rowsUsed = Math.max(rowsUsed, units.length);
    units.forEach((u, i) => {
      const ry = cy + 22 + i * 21;
      const dim = !u.alive || u.acted;
      ctx.globalAlpha = dim ? 0.45 : 1;
      ctx.fillStyle = side === 'player' ? COLORS.ember : COLORS.ash;
      ctx.beginPath(); ctx.arc(cx0 + 8, ry, 8, 0, Math.PI * 2); ctx.fill();
      text(ctx, CLASSES[u.cls].glyph, cx0 + 8, ry + 0.5, 10.5, COLORS.white, 'center', '800');
      text(ctx, u.name, cx0 + 22, ry, 12.5, COLORS.ink, 'left', u.alive && !u.acted ? '700' : '400');
      if (u.alive) {
        hpBar(ctx, cx0 + 98, ry - 5, 54, u.hp, u.maxHp);
        text(ctx, `${u.hp}`, cx0 + colW, ry, 13, COLORS.ink, 'right', '700');
      } else {
        text(ctx, 'fallen', cx0 + 98, ry, 12, COLORS.inkSoft, 'left', '600');
      }
      ctx.globalAlpha = 1;
    });
  });
  cy += 22 + rowsUsed * 21 + 6;

  // Battle log, clipped to the panel width.
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath(); ctx.moveTo(x + 20, cy); ctx.lineTo(x + w - 20, cy); ctx.stroke();
  const lines = state.log.slice(-4);
  lines.forEach((line, i) => {
    let shown = line;
    ctx.font = `400 13.5px ${FONT}`;
    while (shown.length > 4 && ctx.measureText(shown).width > w - 48) {
      shown = shown.slice(0, -2);
    }
    if (shown !== line) shown = shown.trimEnd() + '…';
    text(ctx, shown, x + 24, cy + 18 + i * 20, 13.5,
      i === lines.length - 1 ? COLORS.ink : COLORS.inkSoft, 'left',
      i === lines.length - 1 ? '600' : '400');
  });

  // End Turn button.
  const b = END_TURN_BTN;
  const enabled = state.screen === 'play' && state.phase === 'player' && !ui.busy;
  ctx.fillStyle = enabled ? (ui.buttonHover ? '#f06a35' : COLORS.ember) : 'rgba(46,42,32,0.28)';
  roundRect(ctx, b.x, b.y, b.w, b.h, 12); ctx.fill();
  text(ctx, state.phase === 'player' ? 'End Turn  (E)' : 'Raiders are moving…',
    b.x + b.w / 2, b.y + b.h / 2 + 1, 19, COLORS.white, 'center', '800');
}

function drawHud(ctx, state, ui) {
  ctx.fillStyle = COLORS.bgDeep;
  ctx.fillRect(0, 0, FIELD.w, 80);
  // Banner mark.
  ctx.fillStyle = COLORS.ember;
  ctx.beginPath();
  ctx.moveTo(28, 16); ctx.lineTo(58, 26); ctx.lineTo(28, 38); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(28, 12); ctx.lineTo(28, 62); ctx.stroke();
  text(ctx, 'EMBER BANNER', 70, 32, 27, COLORS.cream, 'left', '800');
  text(ctx, 'a turn-based tactics game', 71, 58, 13.5, '#b9c2d0');
  const map = MAPS[state.mapIndex];
  text(ctx, `Map ${state.mapIndex + 1}/3 — ${map.name}`, 470, 32, 19, COLORS.cream, 'left', '700');
  text(ctx, `Round ${state.round} · ${state.phase === 'player' ? 'Your phase' : 'Enemy phase'}`,
    470, 58, 14.5, '#b9c2d0');
  const foes = living(state, 'enemy').length;
  const heroes = living(state, 'player').length;
  text(ctx, `Heroes ${heroes}   ·   Raiders ${foes}`, FIELD.w - 28, 32, 19, COLORS.cream, 'right', '700');
  text(ctx, ui.best ? `Best campaign: ${ui.best} rounds` : 'Defeat every raider to clear the map',
    FIELD.w - 28, 58, 14.5, '#b9c2d0', 'right');
}

function drawBanner(ctx, state) {
  if (!state.banner || state.banner.t <= 0) return;
  const a = Math.min(1, state.banner.t / 0.5, (2.4 - state.banner.t) / 0.3 + 1);
  ctx.globalAlpha = Math.max(0, Math.min(1, a));
  const cx = BOARD.x + BOARD.w / 2, cy = BOARD.y + 92;
  ctx.fillStyle = 'rgba(20, 24, 32, 0.82)';
  roundRect(ctx, cx - 240, cy - 44, 480, 88, 16); ctx.fill();
  ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 2;
  roundRect(ctx, cx - 240, cy - 44, 480, 88, 16); ctx.stroke();
  text(ctx, state.banner.text, cx, cy - 14, 30, COLORS.cream, 'center', '800');
  text(ctx, state.banner.sub, cx, cy + 20, 15, '#cfd6e2', 'center');
  ctx.globalAlpha = 1;
}

function drawPanelScreen(ctx, title, lines, footer) {
  ctx.fillStyle = 'rgba(16, 20, 28, 0.72)';
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  const w = 640, h = 150 + lines.length * 30;
  const x = (FIELD.w - w) / 2, y = (FIELD.h - h) / 2;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  text(ctx, title, FIELD.w / 2, y + 52, 40, COLORS.ink, 'center', '800');
  lines.forEach((line, i) => text(ctx, line, FIELD.w / 2, y + 104 + i * 30, 17.5, COLORS.inkSoft, 'center'));
  text(ctx, footer, FIELD.w / 2, y + h - 34, 16, COLORS.emberDark, 'center', '800');
}

export function render(ctx, state, ui, t) {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, FIELD.w, FIELD.h);
  drawHud(ctx, state, ui);
  drawTerrain(ctx, state, t);
  drawHighlights(ctx, ui, t);
  const sorted = [...state.units].filter((u) => u.alive).sort((a, b) => a.ry - b.ry);
  for (const u of sorted) drawUnit(ctx, u, t);
  // Floating damage / heal numbers.
  for (const f of ui.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, f.t / 0.45));
    text(ctx, f.text, cx, cy - 34 - (1.1 - f.t) * 26, f.big ? 25 : 19, f.color, 'center', '800');
    ctx.globalAlpha = 1;
  }
  drawPanel(ctx, state, ui);
  // Hint strip under the board.
  text(ctx, ui.hint || '', BOARD.x, BOARD.y + BOARD.h + 28, 15.5, '#cfd6e2');
  drawBanner(ctx, state);

  if (state.screen === 'title') {
    drawPanelScreen(ctx, 'EMBER BANNER', [
      'Command four heroes — Knight, Archer, Mage and Cleric —',
      'across three maps. Move on the grid, strike from range,',
      'hold the forests and forts, and break the raider force.',
      '',
      'Click a hero, click a blue tile to move, click a raider',
      'in the red to attack. E ends your turn. M mutes.',
    ], 'Click or press Enter to begin');
  } else if (state.screen === 'clear') {
    const next = MAPS[state.mapIndex + 1];
    drawPanelScreen(ctx, 'Map cleared!', [
      `${MAPS[state.mapIndex].name} is yours. The squad marches on,`,
      'wounds and all; the fallen return at half strength.',
      '',
      `Next: ${next.name} — ${next.intro}`,
    ], 'Click or press Enter to advance');
  } else if (state.screen === 'victory') {
    drawPanelScreen(ctx, 'The banner stands.', [
      `Three maps cleared in ${state.stats.rounds} rounds.`,
      `Raiders slain ${state.stats.slain} · heroes lost ${state.stats.lost}`,
      `Damage dealt ${state.stats.dealt} · taken ${state.stats.taken} · mended ${state.stats.healed}`,
    ], 'Click or press Enter to play again');
  } else if (state.screen === 'defeat') {
    drawPanelScreen(ctx, 'The banner falls.', [
      `Your squad was broken on ${MAPS[state.mapIndex].name}, round ${state.round}.`,
      `Raiders slain ${state.stats.slain} · damage dealt ${state.stats.dealt}`,
      'Hold the forts, focus your fire, keep the Cleric close.',
    ], 'Click or press Enter to try again');
  }
}
