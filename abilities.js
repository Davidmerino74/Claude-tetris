'use strict';

// Habilidades: la energía se carga limpiando líneas; llena, se elige una (teclas 1-5)

const ENERGY_PER_LINE = 20;
const FORESIGHT_PIECES = 10;
const SLOW_MS = 10000;

let energy = 0;
let foresight = 0;
let slowLeft = 0;
let snapshot = null;

const abilityPanel = addPanel('left', `
  <span class="label">ENERGÍA</span>
  <div class="energy"><div></div></div>
  <ul class="abilities">
    <li><kbd>1</kbd> ver 5 siguientes</li>
    <li><kbd>2</kbd> cambiar pieza</li>
    <li><kbd>3</kbd> ralentizar 10 s</li>
    <li><kbd>4</kbd> deshacer</li>
    <li><kbd>5</kbd> reserva extra</li>
  </ul>`);
const energyFill = abilityPanel.querySelector('.energy > div');
const abilityList = abilityPanel.querySelector('.abilities');

const queuePanel = addPanel('right',
  '<span class="label">PRÓXIMAS</span><canvas width="100" height="300"></canvas>');
const queueCanvas = queuePanel.querySelector('canvas');

// Cada habilidad devuelve false si no puede aplicarse (no gasta energía)
const ABILITIES = [
  function seeNext() { foresight = FORESIGHT_PIECES; },

  function swap() {
    if (current.power) return false;
    for (let i = 0; i < 20; i++) {
      const piece = placePiece(randomPiece());
      if (piece.type === current.type) continue;
      piece.x = Math.max(0, Math.min(current.x, COLS - piece.shape[0].length));
      piece.y = current.y;
      if (!collide(piece.shape, piece.x, piece.y)) {
        current = piece;
        lastRotate = false;
        return;
      }
    }
    return false;
  },

  function slow() { slowLeft = SLOW_MS; },

  function undo() {
    if (!snapshot) return false;
    const s = snapshot;
    snapshot = null;
    ({ board, score, lines, level, dropInterval, queue } = s);
    current = placePiece(s.current);
    lastRotate = false;
    dropAccum = 0;
    Hooks.emit('restore', s);
    drawNext();
  },

  function extraHold() {
    if (!holdUsed) return false;
    holdUsed = false;
  },
];

function useAbility(index) {
  if (energy < 100) return;
  if (ABILITIES[index]() === false) return;
  energy = 0;
  popup('HABILIDAD');
  playSound(660, 0.25);
}

ABILITIES.forEach((_, i) => {
  KEYS[`Digit${i + 1}`] = KEYS[`Numpad${i + 1}`] = () => useAbility(i);
});

Hooks.on('init', () => { energy = 0; foresight = 0; slowLeft = 0; snapshot = null; });

Hooks.on('beforeLock', () => {
  const s = {
    board: board.map(row => [...row]),
    score, lines, level, dropInterval,
    queue: [...queue],
    current: makePiece(current.type, current.power),
  };
  Hooks.emit('snapshot', s);
  snapshot = s;
});

Hooks.on('clear', ({ cleared }) => { energy = Math.min(100, energy + cleared * ENERGY_PER_LINE); });

Hooks.on('spawn', fromQueue => { if (fromQueue && foresight > 0) foresight--; });

Hooks.on('update', dt => { slowLeft = Math.max(0, slowLeft - dt); });
Hooks.addFilter('interval', interval => (slowLeft > 0 ? interval * 2 : interval));

Hooks.on('hud', () => {
  energyFill.style.width = `${energy}%`;
  abilityList.classList.toggle('ready', energy >= 100);
  queuePanel.style.display = foresight > 0 ? '' : 'none';
  const c = queueCanvas.getContext('2d');
  c.clearRect(0, 0, queueCanvas.width, queueCanvas.height);
  queue.slice(0, 5).forEach((p, i) => drawPreview(c, p, 50, 30 + i * 60, 14));
});
