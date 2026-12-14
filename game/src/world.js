// Ember Banner — the rules. Pure game state and logic: no canvas, no DOM.
// main.js drives it from input; shots.js drives it with the autopilot; the
// enemy phase and the autopilot share the same AI (aiTakeTurn), so the game
// the screenshots show is the game a player gets.

import { COLS, ROWS, TERRAIN, CLASSES, SQUAD, MAPS } from './config.js';
import { createRandom } from './random.js';

let nextId = 1;

function makeUnit(cls, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, side: c.side, name: c.name,
    x, y, hp: c.hp, maxHp: c.hp,
    acted: false, alive: true,
    // Render position in tile units; slides toward (x, y) during animation.
    rx: x, ry: y, flash: 0, lunge: 0, lungeDx: 0, lungeDy: 0,
  };
}

export function newGame(seed) {
  const state = {
    screen: 'title', // title | play | clear | victory | defeat
    mapIndex: 0,
    round: 1,
    phase: 'player', // player | enemy
    units: [],
    log: [],
    stats: { rounds: 0, dealt: 0, taken: 0, healed: 0, lost: 0, slain: 0 },
    rng: createRandom(seed),
    seed,
    banner: null, // { text, sub, t } phase banner for the renderer
  };
  loadMap(state, 0, true);
  return state;
}

export function loadMap(state, index, freshSquad) {
  const map = MAPS[index];
  state.mapIndex = index;
  state.round = 1;
  state.phase = 'player';
  const kept = freshSquad ? null : state.units.filter((u) => u.side === 'player');
  state.units = [];
  SQUAD.forEach((cls, i) => {
    const [x, y] = map.player[i];
    const u = makeUnit(cls, x, y);
    if (kept) {
      const old = kept.find((k) => k.cls === cls);
      // The squad marches on: a night's rest mends most wounds, and the
      // fallen are carried back at three-fifths strength — a campaign,
      // not three skirmishes.
      u.hp = old && old.alive
        ? Math.min(u.maxHp, old.hp + Math.ceil((u.maxHp - old.hp) * 0.75))
        : Math.ceil(u.maxHp * 0.75);
    }
    state.units.push(u);
  });
  for (const [cls, x, y] of map.enemy) state.units.push(makeUnit(cls, x, y));
  state.log = [`${map.name} — ${map.intro}`];
  state.banner = { text: map.name, sub: map.intro, t: 2.2 };
}

export function terrainAt(state, x, y) {
  return TERRAIN[MAPS[state.mapIndex].grid[y][x]];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function living(state, side) {
  return state.units.filter((u) => u.alive && u.side === side);
}

const key = (x, y) => x + ',' + y;
const inBoard = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

// Weapon range from a tile: hills stretch a shooter's reach by one.
export function rangeFrom(state, unit, x, y) {
  const c = CLASSES[unit.cls];
  const bonus = c.range[1] >= 2 ? (terrainAt(state, x, y).rangeBonus || 0) : 0;
  return [c.range[0], c.range[1] + bonus];
}

export function inRange(state, unit, fx, fy, tx, ty) {
  const [lo, hi] = rangeFrom(state, unit, fx, fy);
  const d = manhattan(fx, fy, tx, ty);
  return d >= lo && d <= hi;
}

// Dijkstra over terrain costs. Enemies block the way; allies can be passed
// through but not stopped on. Returns Map "x,y" -> { cost, path } where path
// is the list of tiles stepped on, destination last.
export function reachableTiles(state, unit) {
  const move = CLASSES[unit.cls].move;
  const dist = new Map([[key(unit.x, unit.y), { cost: 0, path: [] }]]);
  const frontier = [[0, unit.x, unit.y]];
  while (frontier.length) {
    frontier.sort((a, b) => a[0] - b[0]);
    const [cost, x, y] = frontier.shift();
    const here = dist.get(key(x, y));
    if (!here || cost > here.cost) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inBoard(nx, ny)) continue;
      const t = terrainAt(state, nx, ny);
      if (!isFinite(t.cost)) continue;
      const occ = unitAt(state, nx, ny);
      if (occ && occ.side !== unit.side) continue;
      const nc = cost + t.cost;
      if (nc > move) continue;
      const k = key(nx, ny);
      if (!dist.has(k) || nc < dist.get(k).cost) {
        dist.set(k, { cost: nc, path: [...here.path, [nx, ny]] });
        frontier.push([nc, nx, ny]);
      }
    }
  }
  // Cannot end the move on another unit's tile.
  for (const [k] of [...dist]) {
    const [x, y] = k.split(',').map(Number);
    const occ = unitAt(state, x, y);
    if (occ && occ !== unit) dist.delete(k);
  }
  return dist;
}

// Tiles a unit could strike from a given tile (for the red highlight), and
// the enemy units standing in that reach.
export function strikeTiles(state, unit, fx, fy) {
  const [lo, hi] = rangeFrom(state, unit, fx, fy);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = manhattan(fx, fy, x, y);
    if (d >= lo && d <= hi) tiles.push([x, y]);
  }
  return tiles;
}

export function targetsFrom(state, unit, fx, fy) {
  return living(state, unit.side === 'player' ? 'enemy' : 'player')
    .filter((e) => inRange(state, unit, fx, fy, e.x, e.y));
}

export function healTargetsFrom(state, unit, fx, fy) {
  if (!CLASSES[unit.cls].heal) return [];
  return living(state, unit.side)
    .filter((a) => a !== unit && a.hp < a.maxHp && inRange(state, unit, fx, fy, a.x, a.y));
}

function logLine(state, text) {
  state.log.push(text);
  if (state.log.length > 40) state.log.shift();
}

export function expectedDamage(state, attacker, target) {
  const a = CLASSES[attacker.cls], t = CLASSES[target.cls];
  return Math.max(1, a.atk - t.def - terrainAt(state, target.x, target.y).def);
}

function rollDamage(state, attacker, target) {
  const base = expectedDamage(state, attacker, target);
  const variance = Math.floor(state.rng() * 4) - 1; // -1..+2
  const crit = state.rng() < 0.1;
  let dmg = Math.max(1, base + variance);
  if (crit) dmg = Math.max(1, Math.floor(dmg * 1.5));
  return { dmg, crit };
}

function hurt(state, events, source, target, dmg, kind, crit) {
  target.hp -= dmg;
  target.flash = 0.35;
  if (source && source.side === 'player') state.stats.dealt += dmg;
  if (target.side === 'player') state.stats.taken += dmg;
  events.push({ type: kind, unit: target, dmg, crit: !!crit });
  if (target.hp <= 0 && target.alive) {
    target.hp = 0;
    target.alive = false;
    if (target.side === 'player') state.stats.lost++;
    else state.stats.slain++;
    events.push({ type: 'death', unit: target });
    logLine(state, `${target.name} falls!`);
  }
}

// Move a unit along a reachable path. Returns animation events.
export function moveUnit(state, unit, x, y, reach) {
  const entry = (reach || reachableTiles(state, unit)).get(key(x, y));
  if (!entry) return [];
  const path = entry.path;
  unit.x = x; unit.y = y;
  return path.length ? [{ type: 'move', unit, path }] : [];
}

// One attack, with splash and a counterattack when the defender can reach.
export function attack(state, attacker, target) {
  const events = [];
  const cls = CLASSES[attacker.cls];
  attacker.acted = true;
  attacker.lunge = 0.3;
  attacker.lungeDx = Math.sign(target.x - attacker.x);
  attacker.lungeDy = Math.sign(target.y - attacker.y);
  const { dmg, crit } = rollDamage(state, attacker, target);
  logLine(state, `${attacker.name} hits ${target.name} for ${dmg}${crit ? ' — critical!' : ''}.`);
  events.push({ type: 'swing', unit: attacker, target });
  hurt(state, events, attacker, target, dmg, 'hit', crit);
  if (cls.splash) {
    for (const e of living(state, target.side)) {
      if (e !== target && manhattan(e.x, e.y, target.x, target.y) === 1) {
        logLine(state, `Embers scorch ${e.name} for ${cls.splash}.`);
        hurt(state, events, attacker, e, cls.splash, 'splash', false);
      }
    }
  }
  if (target.alive && inRange(state, target, target.x, target.y, attacker.x, attacker.y)) {
    const back = Math.max(1, Math.floor(expectedDamage(state, target, attacker) * 0.6));
    logLine(state, `${target.name} counters for ${back}.`);
    target.lunge = 0.3;
    target.lungeDx = Math.sign(attacker.x - target.x);
    target.lungeDy = Math.sign(attacker.y - target.y);
    hurt(state, events, target, attacker, back, 'counter', false);
  }
  return events;
}

export function heal(state, cleric, ally) {
  const amount = Math.min(CLASSES[cleric.cls].heal, ally.maxHp - ally.hp);
  cleric.acted = true;
  ally.hp += amount;
  if (cleric.side === 'player') state.stats.healed += amount;
  logLine(state, `${cleric.name} mends ${ally.name} for ${amount}.`);
  return [{ type: 'heal', unit: ally, dmg: amount }];
}

export function waitUnit(state, unit) {
  unit.acted = true;
  return [];
}

// Forts mend their garrison when their side's phase begins.
function fortHeal(state, side) {
  const events = [];
  for (const u of living(state, side)) {
    const t = terrainAt(state, u.x, u.y);
    if (t.heal && u.hp < u.maxHp) {
      const amount = Math.min(t.heal, u.maxHp - u.hp);
      u.hp += amount;
      logLine(state, `${u.name} rests in the fort (+${amount}).`);
      events.push({ type: 'heal', unit: u, dmg: amount });
    }
  }
  return events;
}

// Hand the turn over. Returns events; sets screen when the map is decided.
export function endPhase(state) {
  const events = [];
  if (state.phase === 'player') {
    state.phase = 'enemy';
    state.banner = { text: 'Enemy Phase', sub: 'The raiders move…', t: 1.4 };
    events.push(...fortHeal(state, 'enemy'));
  } else {
    state.phase = 'player';
    state.round++;
    state.stats.rounds++;
    state.banner = { text: `Round ${state.round}`, sub: 'Your move, commander.', t: 1.4 };
    events.push(...fortHeal(state, 'player'));
  }
  for (const u of living(state, state.phase)) u.acted = false;
  events.push({ type: 'phase', phase: state.phase });
  return events;
}

export function checkEnd(state) {
  if (living(state, 'player').length === 0) {
    state.screen = 'defeat';
    return 'defeat';
  }
  if (living(state, 'enemy').length === 0) {
    state.screen = state.mapIndex >= MAPS.length - 1 ? 'victory' : 'clear';
    return state.screen;
  }
  return null;
}

// ---- the AI (enemy phase + autopilot) ----

// Rough danger of standing on a tile: enemy attack power that could reach it
// next phase. Keeps units from suiciding into the whole enemy line.
function exposure(state, unit, x, y) {
  let danger = 0;
  for (const e of living(state, unit.side === 'player' ? 'enemy' : 'player')) {
    const reach = CLASSES[e.cls].move + rangeFrom(state, e, e.x, e.y)[1];
    if (manhattan(e.x, e.y, x, y) <= reach) danger += CLASSES[e.cls].atk;
  }
  return danger;
}

function aiAct(state, unit) {
  const events = [];
  const reach = reachableTiles(state, unit);
  const cls = CLASSES[unit.cls];

  // A cleric with a badly hurt ally in reach mends first.
  if (cls.heal) {
    let best = null;
    for (const [k] of reach) {
      const [x, y] = k.split(',').map(Number);
      for (const ally of healTargetsFrom(state, unit, x, y)) {
        if (ally.hp <= ally.maxHp * 0.62) {
          const score = (ally.maxHp - ally.hp) - exposure(state, unit, x, y) * 0.2;
          if (!best || score > best.score) best = { score, x, y, ally };
        }
      }
    }
    if (best) {
      events.push(...moveUnit(state, unit, best.x, best.y, reach));
      events.push(...heal(state, unit, best.ally));
      return events;
    }
  }

  // Best strike: expected damage (capped), a kill bonus, good ground, and a
  // penalty for standing where the whole enemy line can answer.
  let best = null;
  for (const [k] of reach) {
    const [x, y] = k.split(',').map(Number);
    const ground = terrainAt(state, x, y).def * 1.6;
    const danger = exposure(state, unit, x, y) * 0.32;
    for (const target of targetsFrom(state, unit, x, y)) {
      const dmg = Math.min(expectedDamage(state, unit, target), target.hp);
      const kill = dmg >= target.hp ? 14 : 0;
      const splash = cls.splash
        ? living(state, target.side).filter((e) => e !== target && manhattan(e.x, e.y, target.x, target.y) === 1).length * 2.5
        : 0;
      const counter = inRange(state, target, target.x, target.y, x, y)
        ? expectedDamage(state, target, unit) * 0.35 : 0;
      const score = dmg * 2 + kill + splash + ground - danger - counter;
      if (!best || score > best.score) best = { score, x, y, target };
    }
  }
  if (best) {
    events.push(...moveUnit(state, unit, best.x, best.y, reach));
    events.push(...attack(state, unit, best.target));
    return events;
  }

  // No strike in reach: advance on the nearest foe, favouring cover.
  const foes = living(state, unit.side === 'player' ? 'enemy' : 'player');
  if (!foes.length) { unit.acted = true; return events; }
  let advance = null;
  for (const [k, entry] of reach) {
    const [x, y] = k.split(',').map(Number);
    const nearest = Math.min(...foes.map((f) => manhattan(x, y, f.x, f.y)));
    // Closing the distance dominates: a timid AI stalls at chokepoints
    // (a ford, a doorway) and the battle never happens.
    const score = -nearest * 6 + terrainAt(state, x, y).def * 1.6
      - exposure(state, unit, x, y) * 0.08 - entry.cost * 0.05;
    if (!advance || score > advance.score) advance = { score, x, y };
  }
  if (advance) events.push(...moveUnit(state, unit, advance.x, advance.y, reach));
  unit.acted = true;
  return events;
}

// Play a whole side's phase with the AI. Used for the enemy phase in the real
// game and for both sides by the screenshot autopilot.
export function aiTakeTurn(state, side) {
  const events = [];
  for (const unit of living(state, side)) {
    if (!unit.alive || unit.acted) continue;
    if (checkEnd(state)) break;
    events.push(...aiAct(state, unit));
  }
  checkEnd(state);
  return events;
}

// One unit's AI action, exported so main.js can animate the enemy phase a
// unit at a time instead of resolving it all at once.
export function aiActUnit(state, unit) {
  return aiAct(state, unit);
}
