'use strict';

// Power-ups: cada cierto número de líneas llega una pieza de 1 celda con efecto

const POWER_EVERY = 5;
const FREEZE_MS = 5000;
const POWER_INFO = {
  bomba: { label: 'B', name: 'BOMBA' },
  rayo: { label: 'R', name: 'RAYO' },
  tinte: { label: 'T', name: 'TINTE' },
  gravedad: { label: 'G', name: 'GRAVEDAD' },
  congelar: { label: 'C', name: 'CONGELAR' },
};

let powerCount = 0;
let freezeLeft = 0;

function erase(x, y) {
  if (x >= 0 && x < COLS && y >= 0 && y < ROWS) board[y][x] = 0;
}

// Cada celda cae hasta apoyarse
function compact() {
  for (let x = 0; x < COLS; x++) {
    const column = board.map(row => row[x]).filter(v => v);
    for (let y = ROWS - 1; y >= 0; y--) board[y][x] = column.pop() || 0;
  }
}

// Área 3×3
POWERS.bomba = (x, y) => {
  for (let dy = -1; dy <= 1; dy++)
    for (let dx = -1; dx <= 1; dx++) erase(x + dx, y + dy);
  compact();
};

// Fila y columna completas
POWERS.rayo = (x, y) => {
  for (let c = 0; c < COLS; c++) erase(c, y);
  for (let r = 0; r < ROWS; r++) erase(x, r);
  compact();
};

// Elimina todos los bloques del color sobre el que cae (o del más abundante)
POWERS.tinte = (x, y) => {
  let color = board[y + 1]?.[x];
  if (!color || color === FIXED_TYPE) {
    const counts = new Array(FIXED_TYPE).fill(0);
    board.flat().forEach(v => { if (v && v !== FIXED_TYPE) counts[v]++; });
    color = counts.indexOf(Math.max(...counts));
  }
  if (!color) return; // tablero sin bloques de color
  board.forEach(row => row.forEach((v, i) => { if (v === color) row[i] = 0; }));
  compact();
};

POWERS.gravedad = () => compact();

POWERS.congelar = () => { freezeLeft = FREEZE_MS; };

// Las funciones anteriores solo aplican el efecto; aquí se anuncia
Object.keys(POWERS).forEach(key => {
  const effect = POWERS[key];
  POWERS[key] = (x, y) => {
    effect(x, y);
    popup(POWER_INFO[key].name);
    playSound(180, 0.3);
  };
});

Hooks.addFilter('powerLabel', (label, power) => POWER_INFO[power].label);

Hooks.on('init', () => { freezeLeft = 0; powerCount = 0; });
Hooks.on('snapshot', s => { s.powerCount = powerCount; });
Hooks.on('restore', s => { powerCount = s.powerCount; freezeLeft = 0; });

Hooks.on('locked', () => {
  const reached = Math.floor(lines / POWER_EVERY);
  if (reached <= powerCount) return;
  powerCount = reached;
  const keys = Object.keys(POWER_INFO);
  const power = keys[Math.floor(Math.random() * keys.length)];
  queue.unshift(makePiece(POWER_TYPE, power));
  drawNext();
});

Hooks.on('update', dt => { freezeLeft = Math.max(0, freezeLeft - dt); });
Hooks.addFilter('interval', interval => (freezeLeft > 0 ? Infinity : interval));

Hooks.on('render', c => {
  if (freezeLeft <= 0) return;
  c.fillStyle = '#4aa8e8';
  c.font = 'bold 16px system-ui';
  c.textAlign = 'center';
  c.fillText(`CONGELADO ${Math.ceil(freezeLeft / 1000)}s`, canvas.width / 2, 20);
});
