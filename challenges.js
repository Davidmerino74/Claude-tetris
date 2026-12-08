'use strict';

// Modos de desafío con objetivo

const GARBAGE_MS = 10000;
const TIME_LIMIT_MS = 120000;
const REVERSE_FROM_LEVEL = 2;

let mode = 'clasico';
let elapsed = 0;
let garbageIn = GARBAGE_MS;

const formatTime = ms => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

const fixedLeft = () => board.flat().filter(v => v === FIXED_TYPE).length;

// Sube una fila de basura con un hueco
function raiseGarbage() {
  if (board[0].some(v => v)) { endGame(false); return; }
  const gap = Math.floor(Math.random() * COLS);
  board.shift();
  board.push(Array.from({ length: COLS }, (_, x) => (x === gap ? 0 : FIXED_TYPE)));
  // Si la fila alcanza la pieza activa, empujarla hacia arriba
  while (collide(current.shape, current.x, current.y)) {
    current.y--;
    if (current.shape.some((row, r) => current.y + r < 0 && row.some(v => v))) { endGame(false); return; }
  }
}

const MODES = {
  clasico: {
    name: 'Clásico',
    status: () => 'Sin objetivo: suma puntos.',
  },
  contrarreloj: {
    name: 'Contrarreloj',
    status: () => `Limpia 40 líneas: ${lines}/40. Quedan ${formatTime(TIME_LIMIT_MS - elapsed)}`,
    check: () => (lines >= 40 ? true : elapsed >= TIME_LIMIT_MS ? false : null),
  },
  basura: {
    name: 'Marea',
    status: () => `Sobrevive: ${formatTime(TIME_LIMIT_MS - elapsed)}. Sube fila en ${formatTime(garbageIn)}`,
    check: () => (elapsed >= TIME_LIMIT_MS ? true : null),
    update(dt) {
      garbageIn -= dt;
      if (garbageIn <= 0) {
        garbageIn += GARBAGE_MS;
        raiseGarbage();
      }
    },
  },
  fijos: {
    name: 'Bloques fijos',
    setup() {
      // 5 filas con 3 huecos cada una
      for (let y = ROWS - 5; y < ROWS; y++)
        for (let x = 0; x < COLS; x++)
          board[y][x] = (x + y * 3) % COLS < 3 ? 0 : FIXED_TYPE;
    },
    status: () => `Elimina los bloques fijos completando sus filas. Quedan ${fixedLeft()}`,
    check: () => (fixedLeft() === 0 ? true : null),
  },
  invisible: {
    name: 'Invisible',
    status: () => `Lo asentado no se ve. Limpia 15 líneas: ${lines}/15`,
    check: () => (lines >= 15 ? true : null),
  },
  inverso: {
    name: 'Giro inverso',
    status: () => `Limpia 20 líneas: ${lines}/20. ` +
      (level >= REVERSE_FROM_LEVEL ? '¡GIRO INVERTIDO!' : `El giro se invierte en nivel ${REVERSE_FROM_LEVEL}.`),
    check: () => (lines >= 20 ? true : null),
  },
};

const modePanel = addPanel('left', `
  <span class="label">MODO</span>
  <select aria-label="Modo de juego"></select>
  <span class="label">OBJETIVO</span>
  <p class="objective"></p>`);
document.getElementById('left').prepend(modePanel);
const modeSelect = modePanel.querySelector('select');
const objectiveEl = modePanel.querySelector('.objective');

for (const [key, m] of Object.entries(MODES)) {
  const option = document.createElement('option');
  option.value = key;
  option.textContent = m.name;
  modeSelect.appendChild(option);
}
modeSelect.value = 'clasico';

function updateObjective() {
  objectiveEl.textContent = MODES[mode].status();
}

function checkGoal() {
  const result = MODES[mode].check?.() ?? null;
  if (result !== null) {
    endGame(result);
    updateObjective();
  }
}

Hooks.on('init', () => {
  mode = modeSelect.value || 'clasico';
  elapsed = 0;
  garbageIn = GARBAGE_MS;
  MODES[mode].setup?.();
});

Hooks.on('update', dt => {
  elapsed += dt;
  MODES[mode].update?.(dt);
  if (!gameOver) checkGoal();
  if (!gameOver) updateObjective();
});

Hooks.on('locked', checkGoal);
Hooks.on('hud', updateObjective);

Hooks.addFilter('showBoard', show => (mode === 'invisible' && !gameOver ? false : show));
Hooks.addFilter('rotateDir', dir => (mode === 'inverso' && level >= REVERSE_FROM_LEVEL ? -dir : dir));
Hooks.addFilter('endText', text => (mode === 'clasico' ? text : `${text} · Tiempo ${formatTime(elapsed)}`));

modeSelect.addEventListener('change', () => {
  modeSelect.blur(); // las flechas deben mover la pieza, no cambiar de modo
  init();
});
