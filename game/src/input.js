// Ember Banner — input. Translates pointer and keyboard into small intents
// that main.js interprets; knows nothing about the rules.

import { FIELD, BOARD, TILE, COLS, ROWS } from './config.js';
import { END_TURN_BTN } from './render.js';

export function createInput(canvas, handlers) {
  const toField = (e) => {
    const rect = canvas.getBoundingClientRect();
    return [
      (e.clientX - rect.left) / rect.width * FIELD.w,
      (e.clientY - rect.top) / rect.height * FIELD.h,
    ];
  };
  const toTile = (fx, fy) => {
    const x = Math.floor((fx - BOARD.x) / TILE);
    const y = Math.floor((fy - BOARD.y) / TILE);
    return x >= 0 && y >= 0 && x < COLS && y < ROWS ? [x, y] : null;
  };
  const inButton = (fx, fy) => {
    const b = END_TURN_BTN;
    return fx >= b.x && fx <= b.x + b.w && fy >= b.y && fy <= b.y + b.h;
  };

  canvas.addEventListener('pointermove', (e) => {
    const [fx, fy] = toField(e);
    handlers.hover(toTile(fx, fy), inButton(fx, fy));
  });
  canvas.addEventListener('pointerdown', (e) => {
    const [fx, fy] = toField(e);
    if (inButton(fx, fy)) handlers.endTurn();
    else handlers.click(toTile(fx, fy));
  });
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    handlers.cancel();
  });
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (k === 'enter' || k === ' ') { e.preventDefault(); handlers.confirm(); }
    else if (k === 'e') handlers.endTurn();
    else if (k === 'escape') handlers.cancel();
    else if (k === 'm') handlers.mute();
    else if (k === 'r') handlers.restart();
    else if (k === 'tab') { e.preventDefault(); handlers.nextUnit(); }
  });
}
