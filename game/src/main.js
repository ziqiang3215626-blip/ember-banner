// Ember Banner — boot and interaction. Owns the canvas loop, the click
// state machine (select → move → strike/heal/wait), the animation queue that
// plays world events back one unit at a time, and the enemy phase.

import { FIELD, STEP, BEST_KEY, CLASSES } from './config.js';
import {
  newGame, loadMap, unitAt, living, reachableTiles, strikeTiles,
  targetsFrom, healTargetsFrom, moveUnit, attack, heal, waitUnit,
  endPhase, checkEnd, aiActUnit, expectedDamage, inRange,
} from './world.js';
import { render } from './render.js';
import { createInput } from './input.js';
import { sfx, setMuted, isMuted } from './audio.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 5;
const shot = params.get('shot');

const canvas = document.querySelector('#game');
canvas.width = FIELD.w;
canvas.height = FIELD.h;
const ctx = canvas.getContext('2d');

let state;
let ui;
let queue = []; // pending animation steps: { events, t, dur }
let selected = null;
let moved = false; // selected unit has already moved this activation
let reach = null;

function freshUi() {
  let best = null;
  try {
    const raw = localStorage.getItem(BEST_KEY);
    best = raw ? Number(raw) || null : null;
  } catch { best = null; }
  return {
    selected: null, focus: null, hover: null, buttonHover: false,
    moveTiles: null, strikeTiles: null, healTiles: null, path: null,
    preview: null, hint: '', floaters: [], busy: false, best,
  };
}

function startCampaign() {
  state = newGame(seed);
  state.screen = 'play';
  ui = freshUi();
  queue = [];
  selected = null;
  moved = false;
  reach = null;
  ui.focus = state.units.find((u) => u.cls === 'knight');
  ui.hint = 'Click a hero to move. Blue tiles are in reach; red is striking range.';
}

function clearSelection() {
  selected = null;
  moved = false;
  reach = null;
  ui.selected = null;
  ui.moveTiles = null;
  ui.strikeTiles = null;
  ui.healTiles = null;
  ui.path = null;
  ui.preview = null;
}

function showRanges(unit) {
  ui.selected = unit;
  ui.focus = unit;
  reach = reachableTiles(state, unit);
  ui.moveTiles = moved ? [[unit.x, unit.y]]
    : [...reach.keys()].map((k) => k.split(',').map(Number));
  ui.strikeTiles = strikeTiles(state, unit, unit.x, unit.y);
  ui.healTiles = healTargetsFrom(state, unit, unit.x, unit.y).map((a) => [a.x, a.y]);
  ui.preview = null;
}

function select(unit) {
  selected = unit;
  moved = false;
  sfx.select();
  showRanges(unit);
  ui.hint = `${unit.name} ready — click a blue tile to move, a raider in the red to strike.`;
}

// ---- animation queue ----

function enqueue(events) {
  if (!events.length) return;
  let dur = 0.42;
  for (const e of events) {
    if (e.type === 'move') dur = Math.max(dur, e.path.length * 0.13 + 0.08);
  }
  queue.push({ events, t: 0, dur, started: false });
  ui.busy = true;
}

function floater(unit, text, color, big = false) {
  ui.floaters.push({ x: unit.x, y: unit.y, text, color, big, t: 1.1 });
}

function startStep(step) {
  for (const e of step.events) {
    if (e.type === 'swing') sfx.swing();
    else if (e.type === 'hit') { e.crit ? sfx.crit() : sfx.hit(); floater(e.unit, e.crit ? `CRIT ${e.dmg}` : `-${e.dmg}`, e.crit ? '#ffd94d' : '#ff7a5c', e.crit); }
    else if (e.type === 'counter') floater(e.unit, `-${e.dmg}`, '#ffb59c');
    else if (e.type === 'splash') floater(e.unit, `-${e.dmg}`, '#ffb59c');
    else if (e.type === 'heal') { sfx.heal(); floater(e.unit, `+${e.dmg}`, '#7de89a'); }
    else if (e.type === 'death') { sfx.death(); floater(e.unit, 'fallen', '#ffffff', true); }
    else if (e.type === 'move') sfx.move();
    else if (e.type === 'phase') sfx.phase();
  }
}

function advanceQueue(dt) {
  if (!queue.length) { ui.busy = false; return; }
  const step = queue[0];
  if (!step.started) { step.started = true; startStep(step); }
  step.t += dt;
  for (const e of step.events) {
    if (e.type !== 'move') continue;
    const u = e.unit;
    const total = e.path.length;
    const pos = Math.min(total, (step.t / (total * 0.13 + 0.08)) * total);
    const i = Math.min(total - 1, Math.floor(pos));
    const frac = pos - i;
    const from = i === 0 ? [u.rx, u.ry] : e.path[i - 1];
    const to = e.path[i];
    // rx/ry at step start is the pre-move tile; store it on first frame.
    if (e.fromX === undefined) { e.fromX = u.rx; e.fromY = u.ry; }
    const start = i === 0 ? [e.fromX, e.fromY] : from;
    u.rx = start[0] + (to[0] - start[0]) * frac;
    u.ry = start[1] + (to[1] - start[1]) * frac;
    if (pos >= total) { u.rx = u.x; u.ry = u.y; }
  }
  if (step.t >= step.dur) {
    for (const e of step.events) {
      if (e.type === 'move') { e.unit.rx = e.unit.x; e.unit.ry = e.unit.y; }
    }
    queue.shift();
    if (!queue.length) {
      ui.busy = false;
      afterActions();
    }
  }
}

// After any batch of actions: map decided? player phase over?
function afterActions() {
  const end = checkEnd(state);
  if (end === 'victory') {
    sfx.win();
    const rounds = state.stats.rounds;
    if (!ui.best || rounds < ui.best) {
      ui.best = rounds;
      try { localStorage.setItem(BEST_KEY, String(rounds)); } catch { /* private mode */ }
    }
  } else if (end === 'defeat') sfx.lose();
  else if (end === 'clear') sfx.win();
  if (end) { clearSelection(); return; }
  if (state.phase === 'player' && living(state, 'player').every((u) => u.acted)) {
    doEndTurn();
  }
}

function doEndTurn() {
  if (state.screen !== 'play' || state.phase !== 'player' || ui.busy) return;
  clearSelection();
  enqueue(endPhase(state));
  // Enemy phase, animated a unit at a time, then hand back.
  const foes = living(state, 'enemy');
  for (const foe of foes) {
    if (!foe.alive) continue;
    enqueue(aiActUnit(state, foe));
    if (checkEnd(state)) break;
  }
  if (!checkEnd(state)) enqueue(endPhase(state));
  ui.hint = 'The raiders move…';
}

// ---- input handlers ----

function confirmScreen() {
  if (state.screen === 'title') startCampaign();
  else if (state.screen === 'clear') {
    loadMap(state, state.mapIndex + 1, false);
    state.screen = 'play';
    clearSelection();
    ui.focus = state.units.find((u) => u.cls === 'knight');
    ui.hint = 'Click a hero to move. Blue tiles are in reach; red is striking range.';
  } else if (state.screen === 'victory' || state.screen === 'defeat') {
    startCampaign();
  }
}

const handlers = {
  hover(tile, button) {
    ui.hover = tile;
    ui.buttonHover = button;
    ui.path = null;
    ui.preview = null;
    if (!selected || ui.busy || state.screen !== 'play') {
      if (tile) {
        const u = unitAt(state, tile[0], tile[1]);
        if (u) ui.focus = u;
      }
      return;
    }
    if (!moved && tile && reach && reach.has(tile[0] + ',' + tile[1])) {
      ui.path = reach.get(tile[0] + ',' + tile[1]).path;
    }
    if (tile) {
      const u = unitAt(state, tile[0], tile[1]);
      if (u && u.side === 'enemy' && inRange(state, selected, selected.x, selected.y, u.x, u.y)) {
        const dmg = expectedDamage(state, selected, u);
        const counter = inRange(state, u, u.x, u.y, selected.x, selected.y)
          ? Math.max(1, Math.floor(expectedDamage(state, u, selected) * 0.6)) : 0;
        ui.preview = `${selected.name} → ${u.name}: about ${dmg} damage${counter ? `, counter about ${counter}` : ', no counter'}.`;
        ui.focus = u;
      } else if (u) ui.focus = u;
    }
  },
  click(tile) {
    if (state.screen !== 'play') { confirmScreen(); return; }
    if (ui.busy || state.phase !== 'player' || !tile) return;
    const [x, y] = tile;
    const clicked = unitAt(state, x, y);

    if (!selected) {
      if (clicked && clicked.side === 'player' && !clicked.acted) select(clicked);
      else if (clicked) ui.focus = clicked;
      return;
    }
    // Strike a raider in range.
    if (clicked && clicked.side === 'enemy'
        && inRange(state, selected, selected.x, selected.y, x, y)) {
      const events = attack(state, selected, clicked);
      clearSelection();
      enqueue(events);
      return;
    }
    // Mend an ally in range.
    if (clicked && clicked.side === 'player' && CLASSES[selected.cls].heal
        && healTargetsFrom(state, selected, selected.x, selected.y).includes(clicked)) {
      const events = heal(state, selected, clicked);
      clearSelection();
      enqueue(events);
      return;
    }
    // Switch hero before moving.
    if (!moved && clicked && clicked.side === 'player' && !clicked.acted && clicked !== selected) {
      select(clicked);
      return;
    }
    // Move to a blue tile.
    if (!moved && reach && reach.has(x + ',' + y) && !(x === selected.x && y === selected.y)) {
      const events = moveUnit(state, selected, x, y, reach);
      moved = true;
      enqueue(events);
      showRanges(selected);
      ui.hint = `${selected.name} moved — strike a raider in the red, or click ${selected.name} to wait.`;
      return;
    }
    // Click own tile (or anywhere else) after moving: wait.
    if (moved) {
      waitUnit(state, selected);
      clearSelection();
      afterActions();
      return;
    }
    if (clicked) ui.focus = clicked;
    else clearSelection();
  },
  endTurn() {
    if (state.screen !== 'play') { confirmScreen(); return; }
    doEndTurn();
  },
  cancel() {
    if (ui.busy) return;
    if (selected && moved) {
      waitUnit(state, selected);
      clearSelection();
      afterActions();
    } else clearSelection();
  },
  confirm() { confirmScreen(); },
  mute() { setMuted(!isMuted()); ui.hint = isMuted() ? 'Sound off.' : 'Sound on.'; },
  restart() { if (!ui.busy) startCampaign(); },
  nextUnit() {
    if (state.screen !== 'play' || ui.busy || state.phase !== 'player') return;
    const ready = living(state, 'player').filter((u) => !u.acted);
    if (!ready.length) return;
    const idx = selected ? ready.indexOf(selected) : -1;
    select(ready[(idx + 1) % ready.length]);
  },
};

// ---- boot ----

if (shot) {
  const staged = stageShot(shot, seed);
  state = staged.state;
  ui = { ...freshUi(), ...staged.ui };
  render(ctx, state, ui, 1.25);
  render(ctx, state, ui, 1.25);
  window.__shotReady = true;
} else {
  state = newGame(seed);
  ui = freshUi();
  ui.focus = state.units.find((u) => u.cls === 'knight');
  ui.hint = 'Click or press Enter to begin.';
  createInput(canvas, handlers);

  let last = performance.now();
  let acc = 0;
  let t = 0;
  const frame = (now) => {
    acc += Math.min(0.1, (now - last) / 1000);
    last = now;
    while (acc >= STEP) {
      acc -= STEP;
      t += STEP;
      advanceQueue(STEP);
      if (state.banner && state.banner.t > 0) state.banner.t -= STEP;
      for (const u of state.units) {
        if (u.flash > 0) u.flash -= STEP;
        if (u.lunge > 0) u.lunge -= STEP;
      }
      ui.floaters = ui.floaters.filter((f) => (f.t -= STEP) > 0);
      if (state.screen === 'play' && state.phase === 'player' && !ui.busy && !selected) {
        ui.hint = living(state, 'player').some((u) => !u.acted)
          ? 'Click a hero to move. Blue tiles are in reach; red is striking range. E ends the turn.'
          : ui.hint;
      }
    }
    render(ctx, state, ui, t);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
