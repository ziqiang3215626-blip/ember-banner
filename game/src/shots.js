// Ember Banner — screenshot staging. The autopilot plays the real game with
// the same AI the enemy phase uses, then freezes a representative moment:
// the title, a mid-battle decision with move and strike ranges lit, and the
// victory tally. ?shot=start|play|end&seed=N picks the scene.

import {
  newGame, loadMap, aiTakeTurn, endPhase, checkEnd, living,
  reachableTiles, strikeTiles, targetsFrom,
} from './world.js';

function snap(state) {
  for (const u of state.units) { u.rx = u.x; u.ry = u.y; u.flash = 0; u.lunge = 0; }
  state.banner = null;
}

// One full round, both sides by AI. Returns false when the map is decided.
function playRound(state) {
  aiTakeTurn(state, 'player');
  if (checkEnd(state)) return false;
  endPhase(state);
  aiTakeTurn(state, 'enemy');
  if (checkEnd(state)) return false;
  endPhase(state);
  return true;
}

function playMap(state, maxRounds = 40) {
  state.screen = 'play';
  for (let i = 0; i < maxRounds; i++) {
    if (!playRound(state)) break;
  }
  return state.screen;
}

export function stageShot(shot, seed) {
  const state = newGame(seed);
  const ui = { floaters: [], hint: '', best: null };
  const knight = () => state.units.find((u) => u.cls === 'knight');

  if (shot === 'start') {
    ui.focus = knight();
    ui.hint = 'Three maps. Four heroes. One banner.';
    snap(state);
    return { state, ui };
  }

  if (shot === 'play') {
    // Clear map 1, then fight into map 2 until the lines meet.
    playMap(state);
    if (state.screen === 'clear') loadMap(state, 1, false);
    state.screen = 'play';
    for (let i = 0; i < 3; i++) {
      if (!playRound(state)) break;
    }
    if (state.screen !== 'play') { // safety: restart the map if it ended early
      loadMap(state, 1, false);
      state.screen = 'play';
      playRound(state);
    }
    // Fresh player phase; pick a hero who can strike someone this turn so
    // the red range and the damage preview both show.
    state.phase = 'player';
    for (const u of living(state, 'player')) u.acted = false;
    let pick = null;
    for (const u of living(state, 'player')) {
      const reach = reachableTiles(state, u);
      let canStrike = targetsFrom(state, u, u.x, u.y).length > 0;
      if (!canStrike) {
        for (const k of reach.keys()) {
          const [x, y] = k.split(',').map(Number);
          if (targetsFrom(state, u, x, y).length) { canStrike = true; break; }
        }
      }
      if (canStrike && (!pick || u.cls === 'mage' || u.cls === 'archer')) pick = u;
    }
    pick = pick || living(state, 'player')[0];
    ui.selected = pick;
    ui.focus = pick;
    ui.moveTiles = [...reachableTiles(state, pick).keys()]
      .map((k) => k.split(',').map(Number));
    ui.strikeTiles = strikeTiles(state, pick, pick.x, pick.y);
    const target = targetsFrom(state, pick, pick.x, pick.y)[0];
    ui.preview = target
      ? `${pick.name} can strike the ${target.name} — blue to move, red to attack.`
      : `${pick.name} ready — blue to move, red to strike.`;
    ui.hint = 'Blue: move range · Red: strike range · Forest +2 defence · Forts mend their garrison';
    snap(state);
    return { state, ui };
  }

  // end: the whole campaign, AI against AI, to the victory tally.
  for (let m = 0; m < 3; m++) {
    playMap(state);
    if (state.screen === 'clear') loadMap(state, m + 1, false);
    else break;
  }
  ui.focus = knight();
  ui.hint = '';
  snap(state);
  return { state, ui };
}
