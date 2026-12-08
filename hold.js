'use strict';

// Reserva: guardar la pieza activa e intercambiarla, una vez por turno

let held = null;
let holdUsed = false;

const holdCanvas = addPanel('left',
  '<span class="label">HOLD (C / Shift)</span><canvas width="100" height="100"></canvas>'
).querySelector('canvas');

function holdPiece() {
  if (holdUsed) return;
  const stored = held;
  held = makePiece(current.type, current.power);
  holdUsed = true;
  spawn(stored || undefined);
}

Hooks.on('init', () => { held = null; holdUsed = false; });
// Se desbloquea al asentar una pieza, no al sacar una nueva con la propia reserva
Hooks.on('locked', () => { holdUsed = false; });
Hooks.on('snapshot', s => { s.held = held; });
Hooks.on('restore', s => { held = s.held; holdUsed = false; });

Hooks.on('hud', () => {
  const c = holdCanvas.getContext('2d');
  c.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
  if (held) drawPreview(c, held, 50, 50, 22, holdUsed ? 0.35 : 1);
});

KEYS.KeyC = KEYS.ShiftLeft = KEYS.ShiftRight = holdPiece;
