// Ember Banner — configuration: layout, terrain, unit classes, maps, palette.
// Everything the rules (world.js) and the renderer (render.js) share lives here
// so a balance tweak is a one-line change.

export const FIELD = { w: 1280, h: 720 };
export const STEP = 1 / 60;

// The board: 14 x 10 tiles of 56 px, with a side panel for the unit card,
// turn order and battle log, and a hint strip under the board.
export const COLS = 14;
export const ROWS = 10;
export const TILE = 56;
export const BOARD = { x: 24, y: 96, w: COLS * TILE, h: ROWS * TILE };
export const PANEL = { x: 832, y: 96, w: 424, h: 560 };
export const HUD_H = 80;

export const FONT = 'system-ui, "Segoe UI", Roboto, Helvetica, Arial, sans-serif';
export const BEST_KEY = 'ember-banner.best';

// Terrain: move cost to enter, flat defense for a unit standing on it, and
// the special rule each kind carries.
export const TERRAIN = {
  '.': { name: 'Plains', cost: 1, def: 0 },
  F: { name: 'Forest', cost: 2, def: 2 },
  H: { name: 'Hill', cost: 2, def: 1, rangeBonus: 1 },
  '~': { name: 'River', cost: Infinity, def: 0 },
  '+': { name: 'Fort', cost: 1, def: 3, heal: 4 },
};

// Unit classes. range is [min, max] in Manhattan tiles; a hill adds +1 to max
// for classes that shoot (max >= 2). splash hurts enemies beside the target.
export const CLASSES = {
  knight:   { name: 'Knight',   side: 'player', hp: 32, move: 4, range: [1, 1], atk: 11,  def: 2, glyph: 'K' },
  archer:   { name: 'Archer',   side: 'player', hp: 21, move: 4, range: [2, 3], atk: 9,  def: 0, glyph: 'A' },
  mage:     { name: 'Mage',     side: 'player', hp: 19, move: 4, range: [1, 2], atk: 11, def: 0, glyph: 'M', splash: 3 },
  cleric:   { name: 'Cleric',   side: 'player', hp: 22, move: 4, range: [1, 2], atk: 4,  def: 1, glyph: 'C', heal: 12 },
  raider:   { name: 'Raider',   side: 'enemy',  hp: 19, move: 4, range: [1, 1], atk: 6,  def: 0, glyph: 'R' },
  brute:    { name: 'Brute',    side: 'enemy',  hp: 30, move: 3, range: [1, 1], atk: 10, def: 2, glyph: 'B' },
  shaman:   { name: 'Shaman',   side: 'enemy',  hp: 17, move: 4, range: [1, 2], atk: 7,  def: 0, glyph: 'S', splash: 2 },
  skirmish: { name: 'Skirmisher', side: 'enemy', hp: 18, move: 5, range: [2, 3], atk: 5, def: 0, glyph: 'X' },
};

export const SQUAD = ['knight', 'archer', 'mage', 'cleric'];

// Three maps, each 14 x 10. Letters are terrain (see TERRAIN). Player start
// tiles and the enemy force are listed per map; the map ends when one side
// has no units left.
export const MAPS = [
  {
    name: 'Ember Ford',
    intro: 'Raiders hold the far bank. Cross the ford and break them.',
    grid: [
      '....F..~~..F..',
      '..F....~~.....',
      '......F~~..H..',
      '.H....~~~..F..',
      '.....F........',
      '....F..~~..+..',
      '..H....~~.....',
      '......F~~..F..',
      '.F.....~~.....',
      '....+..~~..H..',
    ],
    player: [[1, 4], [1, 5], [0, 4], [0, 5]],
    enemy: [
      ['raider', 10, 4], ['raider', 10, 6], ['skirmish', 12, 3],
      ['shaman', 11, 5],
    ],
  },
  {
    name: 'Pinewood Ambush',
    intro: 'The pines hide more than birds. Mind the tree line.',
    grid: [
      'FF....F...FF..',
      'F..H..FF....F.',
      '...FF....H..FF',
      '.F....+...F...',
      '....FF....FF..',
      '..H....FF.....',
      'FF...F....H.F.',
      '...FF..+......',
      '.F....FF...F..',
      '....H....FF...',
    ],
    player: [[1, 4], [1, 5], [0, 4], [0, 6]],
    enemy: [
      ['raider', 9, 2], ['raider', 10, 5], ['skirmish', 12, 4],
      ['shaman', 11, 7], ['raider', 12, 8],
    ],
  },
  {
    name: 'The Ashen Keep',
    intro: 'Their banner flies over the keep. Take it down.',
    grid: [
      '..F...+..+..F.',
      '....H....H....',
      '.F....FF....F.',
      '....F....F....',
      '..H...+..+..H.',
      '......FF......',
      '.F....FF....F.',
      '....H....H....',
      '..F...+..+..F.',
      '..............',
    ],
    player: [[1, 8], [2, 9], [0, 9], [1, 9]],
    enemy: [
      ['raider', 6, 3], ['raider', 7, 3], ['skirmish', 5, 1],
      ['shaman', 8, 1], ['raider', 9, 5],
      ['brute', 6, 0],
    ],
  },
];

// Palette: a dusk battlefield — warm parchment panel, deep teal-green field,
// ember orange for the player's banner, ash violet for the raiders.
export const COLORS = {
  bg: '#1c2430',
  bgDeep: '#141a23',
  panel: '#f3e9d2',
  panelEdge: '#c9b48a',
  ink: '#2e2a20',
  inkSoft: '#6b6250',
  gold: '#e8a33d',
  ember: '#e05b2a',
  emberDark: '#a03d1a',
  ash: '#7a4fa3',
  ashDark: '#4c2f6e',
  plainsA: '#7fa653',
  plainsB: '#74984a',
  forest: '#4a7a3d',
  forestDark: '#33582a',
  hill: '#b09a68',
  hillDark: '#8a7648',
  water: '#3d7ea6',
  waterLight: '#6fb3d9',
  fort: '#9aa0a8',
  fortDark: '#6d737c',
  moveHi: 'rgba(80, 160, 255, 0.42)',
  attackHi: 'rgba(255, 84, 60, 0.45)',
  healHi: 'rgba(90, 220, 130, 0.45)',
  selectHi: '#ffd94d',
  hpGood: '#57c84d',
  hpMid: '#e8c33d',
  hpBad: '#e04a3a',
  white: '#ffffff',
  cream: '#fff7e6',
};
