'use strict';

// Núcleo del Tetris. Las funcionalidades extra viven en archivos aparte y se
// enganchan mediante Hooks, KEYS, POWERS y addPanel(); main.js arranca la partida.

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
  '#90a4ae', // Tuerca - gris acero
  '#f06292', // + - rosa
  '#4db6ac', // U - turquesa
  '#aed581', // Y - lima
  '#fff176', // 1×1 - recompensa
  '#7e57c2', // Power-up
  '#6d6875', // Bloque fijo
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[8,8,8],[8,0,8],[8,8,8]],                  // Tuerca (3×3 con hueco central)
  [[0,9,0],[9,9,9],[0,9,0]],                  // + (pentominó)
  [[10,0,10],[10,10,10],[0,0,0]],             // U (pentominó)
  [[0,0,0,0],[11,11,11,11],[0,11,0,0],[0,0,0,0]], // Y (pentominó)
  [[12]],                                     // 1×1
  [[13]],                                     // Power-up
];

const BASE_TYPES = 8;   // tipos 1..8: salen siempre al azar
const SINGLE_TYPE = 12;
const POWER_TYPE = 13;
const FIXED_TYPE = 14;  // bloque pre-colocado: solo existe en el tablero

const LINE_SCORES = [0, 100, 300, 500, 800];
const QUEUE_SIZE = 5;

// ---- Sistema de enganches ----
const Hooks = {
  events: {},
  filters: {},
  on(name, fn) { (this.events[name] ||= []).push(fn); },
  emit(name, ...args) { (this.events[name] || []).forEach(fn => fn(...args)); },
  addFilter(name, fn) { (this.filters[name] ||= []).push(fn); },
  filter(name, value, ...args) {
    return (this.filters[name] || []).reduce((v, fn) => fn(v, ...args), value);
  },
};

const KEYS = {};   // e.code -> función
const POWERS = {}; // nombre -> efecto(x, y)

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeBtn = document.getElementById('theme-toggle');

let gridColor = '#22222e';

// Skin activa; esta es la de por defecto (skins.js define las demás y la cambia)
let activeSkin = {
  labelColor: '#fff',
  drawCell(context, px, py, size, color) {
    context.fillStyle = color;
    context.fillRect(px + 1, py + 1, size - 2, size - 2);
    // highlight
    context.fillStyle = 'rgba(255,255,255,0.12)';
    context.fillRect(px + 1, py + 1, size - 2, 4);
  },
};

let board, current, queue, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let lastRotate, placed;
let baseLevel; // nivel con el que empezó la partida en curso

function addPanel(side, html) {
  const section = document.createElement('div');
  section.className = 'panel-section';
  section.innerHTML = html;
  document.getElementById(side).appendChild(section);
  return section;
}

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

// Plantilla de pieza (sin posición): es lo que se guarda en la cola y en la reserva
function makePiece(type, power) {
  return { type, power, shape: PIECES[type].map(row => [...row]) };
}

function randomPiece() {
  const type = Math.floor(Math.random() * BASE_TYPES) + 1;
  return Hooks.filter('piece', makePiece(type));
}

// Copia jugable de una plantilla, centrada arriba
function placePiece({ type, power }) {
  const piece = makePiece(type, power);
  piece.x = Math.floor(COLS / 2) - Math.floor(piece.shape[0].length / 2);
  piece.y = 0;
  return piece;
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  let rotated = rotateCW(current.shape);
  // Giro inverso: tres giros horarios equivalen a uno antihorario
  if (Hooks.filter('rotateDir', 1) === -1) rotated = rotateCW(rotateCW(rotated));
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      lastRotate = true;
      return;
    }
  }
}

function move(dx) {
  if (!collide(current.shape, current.x + dx, current.y)) {
    current.x += dx;
    lastRotate = false;
  }
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

// Milisegundos entre caídas para un nivel
function speedFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}

// Devuelve el número de líneas eliminadas
function clearLines() {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }
  if (cleared) {
    lines += cleared;
    score += Hooks.filter('points', LINE_SCORES[Math.min(cleared, 4)] * level);
    level = Math.max(baseLevel, Math.floor(lines / 10) + 1);
    dropInterval = speedFor(level);
    Hooks.emit('clear', { cleared });
    updateHUD();
  }
  return cleared;
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  if (gy !== current.y) lastRotate = false;
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastRotate = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

// T-spin: T recién girada con 3 o más esquinas de su caja ocupadas
function isTSpin() {
  if (current.type !== 3 || !lastRotate) return false;
  const filled = ([dx, dy]) => {
    const x = current.x + dx, y = current.y + dy;
    return x < 0 || x >= COLS || y >= ROWS || (y >= 0 && board[y][x] !== 0);
  };
  return [[0, 0], [2, 0], [0, 2], [2, 2]].filter(filled).length >= 3;
}

function lockPiece() {
  Hooks.emit('beforeLock');
  const tspin = isTSpin();
  placed = true; // ya asentada: no dibujarla hasta la siguiente
  if (current.power) {
    POWERS[current.power](current.x, current.y);
  } else {
    merge();
  }
  const cleared = clearLines();
  Hooks.emit('locked', { cleared, tspin });
  if (!gameOver) spawn();
}

function fillQueue() {
  while (queue.length < QUEUE_SIZE) queue.push(randomPiece());
}

// Pone en juego `template` (o la primera pieza de la cola)
function spawn(template) {
  const fromQueue = !template;
  current = placePiece(template || queue.shift());
  lastRotate = false;
  placed = false;
  dropAccum = 0;
  fillQueue();
  Hooks.emit('spawn', fromQueue);
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  Hooks.emit('hud');
}

function drawBlock(context, x, y, colorIndex, size, alpha, label) {
  if (!colorIndex) return;
  const color = COLORS[colorIndex];
  context.globalAlpha = alpha ?? 1;
  activeSkin.drawCell(context, x * size, y * size, size, color);
  if (label) {
    context.fillStyle = activeSkin.labelColor;
    context.font = `bold ${Math.floor(size * 0.55)}px system-ui`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(label, x * size + size / 2, y * size + size / 2);
  }
  context.globalAlpha = 1;
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function pieceLabel(piece) {
  return piece.power ? Hooks.filter('powerLabel', '?', piece.power) : undefined;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();

  // board
  if (Hooks.filter('showBoard', true)) {
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        drawBlock(ctx, c, r, board[r][c], BLOCK);
  }

  if (!placed) drawActive();
  Hooks.emit('render', ctx);
}

function drawActive() {
  const gy = ghostY();
  const label = pieceLabel(current);
  const paint = (oy, alpha) => current.shape.forEach((row, r) =>
    row.forEach((v, c) => drawBlock(ctx, current.x + c, oy + r, v, BLOCK, alpha, label)));
  paint(gy, 0.2);       // ghost
  paint(current.y, 1);  // pieza actual
}

// Dibuja las celdas ocupadas de una plantilla centradas en (cx, cy) píxeles
function drawPreview(context, piece, cx, cy, size, alpha) {
  const cells = [];
  piece.shape.forEach((row, r) => row.forEach((v, c) => { if (v) cells.push([c, r, v]); }));
  const xs = cells.map(c => c[0]);
  const ys = cells.map(c => c[1]);
  const ox = cx / size - (Math.min(...xs) + Math.max(...xs) + 1) / 2;
  const oy = cy / size - (Math.min(...ys) + Math.max(...ys) + 1) / 2;
  cells.forEach(([c, r, v]) => drawBlock(context, ox + c, oy + r, v, size, alpha, pieceLabel(piece)));
}

function drawNext() {
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  drawPreview(nextCtx, queue[0], nextCanvas.width / 2, nextCanvas.height / 2, 24);
}

function endGame(win = false) {
  if (gameOver) return;
  gameOver = true;
  cancelAnimationFrame(animId);
  draw();
  overlayTitle.textContent = win ? '¡OBJETIVO CUMPLIDO!' : 'GAME OVER';
  overlayScore.textContent = Hooks.filter('endText', `Puntuación: ${score.toLocaleString()}`);
  overlay.classList.remove('hidden');
  Hooks.emit('gameover', { win });
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    overlay.classList.add('hidden');
    lastTime = performance.now();
    animId = requestAnimationFrame(loop);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
  Hooks.emit('pause', paused);
}

// Avanza `dt` milisegundos de juego
function step(dt) {
  Hooks.emit('update', dt);
  if (gameOver) return;
  const interval = Hooks.filter('interval', dropInterval);
  if (interval === Infinity) return;
  dropAccum += dt;
  if (dropAccum >= interval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastRotate = false;
    } else {
      lockPiece();
    }
  }
}

function loop(ts) {
  const dt = Math.max(0, ts - lastTime);
  lastTime = ts;
  step(dt);
  // endGame() no puede cancelar el frame en curso: hay que cortar el bucle aquí
  if (gameOver) return;
  draw();
  animId = requestAnimationFrame(loop);
}

// La rejilla propia de la skin manda sobre la del tema claro/oscuro
function refreshGridColor() {
  gridColor = activeSkin.gridColor ||
    getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || gridColor;
}

function applyTheme(theme, save) {
  const root = document.documentElement;
  if (theme === 'light') root.dataset.theme = 'light';
  else delete root.dataset.theme;
  themeBtn.textContent = theme === 'light' ? '🌙 Modo oscuro' : '☀️ Modo claro';
  refreshGridColor();
  if (save) {
    try { localStorage.setItem('theme', theme); } catch (e) {}
  }
  if (current) draw();
}

function toggleTheme() {
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'dark' : 'light', true);
}

function init() {
  cancelAnimationFrame(animId);
  board = createBoard();
  queue = [];
  score = 0;
  lines = 0;
  level = baseLevel = Hooks.filter('startLevel', 1);
  paused = false;
  gameOver = false;
  dropInterval = speedFor(level);
  dropAccum = 0;
  lastTime = performance.now();
  Hooks.emit('init');
  fillQueue();
  overlay.classList.add('hidden');
  spawn();
  updateHUD();
  animId = requestAnimationFrame(loop);
}

Object.assign(KEYS, {
  ArrowLeft: () => move(-1),
  ArrowRight: () => move(1),
  ArrowDown: softDrop,
  ArrowUp: tryRotate,
  KeyX: tryRotate,
  Space: hardDrop,
});

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (!e.repeat) togglePause();
    return;
  }
  if (e.code === 'KeyT') { toggleTheme(); return; }
  const action = KEYS[e.code];
  // En pausa las teclas quedan para el menú (flechas en el selector, Space en botones)
  if (!action) return;
  if (paused) {
    if (e.target === document.body) e.preventDefault(); // sin scroll de página
    return;
  }
  e.preventDefault();
  if (gameOver || Hooks.filter('inputBlocked', false)) return;
  action();
  if (!gameOver) updateHUD();
});

restartBtn.addEventListener('click', () => {
  restartBtn.blur(); // evita que Space vuelva a activar el botón
  init();
});
themeBtn.addEventListener('click', () => {
  toggleTheme();
  themeBtn.blur(); // evita que Space/Enter vuelvan a activar el botón
});

// El tema no se reinicia con init(): se aplica una sola vez al cargar
applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', false);
