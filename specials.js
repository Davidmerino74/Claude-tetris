'use strict';

// Piezas especiales: pentominós ocasionales y pieza 1×1 como premio por un Tetris

const SPECIAL_CHANCE = 0.08;
const SPECIAL_TYPES = [9, 10, 11]; // +, U, Y (el 3×3 hueco es la tuerca, tipo 8)

Hooks.addFilter('piece', piece => {
  if (Math.random() >= SPECIAL_CHANCE) return piece;
  return makePiece(SPECIAL_TYPES[Math.floor(Math.random() * SPECIAL_TYPES.length)]);
});

Hooks.on('locked', ({ cleared }) => {
  if (cleared >= 4) queue.unshift(makePiece(SINGLE_TYPE));
});
