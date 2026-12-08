'use strict';

// Skins: apariencia de los bloques, la rejilla y el fondo del tablero.
// gridColor y background a null significan "lo que marque el tema claro/oscuro".

const SKIN_KEY = 'tetris-skin';
const PIXEL_SIZE = 7; // sub-píxeles por lado en la skin pixel art
// L = luz, D = sombra, . = color base
const PIXEL_PATTERN = [
  'LLLLLL.',
  'L.....D',
  'L.LL..D',
  'L.L...D',
  'L...D.D',
  'L.....D',
  '.DDDDDD',
];

function roundedPath(context, x, y, width, height, radius) {
  context.beginPath();
  context.moveTo(x + radius, y);
  context.arcTo(x + width, y, x + width, y + height, radius);
  context.arcTo(x + width, y + height, x, y + height, radius);
  context.arcTo(x, y + height, x, y, radius);
  context.arcTo(x, y, x + width, y, radius);
  context.closePath();
}

// Las paletas usan los mismos índices (1–14) que COLORS.
// drawCell debe respetar el globalAlpha que fija drawBlock (ghost piece).
const SKINS = {
  retro: {
    ...activeSkin, // dibujo original, definido en game.js
    name: 'Retro',
    palette: [...COLORS],
    gridColor: null,
    background: null,
  },

  neon: {
    name: 'Neon',
    palette: [null,
      '#00f0ff', '#ffee00', '#d400ff', '#00ff66', '#ff1744', '#2979ff', '#ff9100',
      '#b0e0ff', '#ff2da8', '#00ffc3', '#aaff00', '#ffff8d', '#7c4dff', '#8c8ca8'],
    gridColor: '#14142b',
    background: '#000000',
    labelColor: '#ffffff',
    drawCell(context, px, py, size, color) {
      const alpha = context.globalAlpha;
      context.fillStyle = color;
      context.globalAlpha = alpha * 0.25; // relleno tenue
      context.fillRect(px + 3, py + 3, size - 6, size - 6);
      context.globalAlpha = alpha;
      // El brillo solo en el borde: shadowBlur es caro y se repinta cada frame
      context.shadowColor = color;
      context.shadowBlur = size * 0.45;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px + 3, py + 3, size - 6, size - 6);
      context.shadowBlur = 0; // que el brillo no se contagie a lo que se dibuje después
    },
  },

  pastel: {
    name: 'Pastel',
    palette: [null,
      '#a8e6ef', '#fff1b5', '#dcc2f0', '#c1ecc4', '#f7b8bd', '#bcd4f6', '#ffd3a8',
      '#cfd8e3', '#f9c4dc', '#b5e5da', '#ddedb4', '#f8f8ff', '#c9b8f2', '#a79fb3'],
    gridColor: '#3d394d',
    background: '#2d2a3a', // fondo apagado: así la ghost piece sigue viéndose
    labelColor: '#3d3550',
    drawCell(context, px, py, size, color) {
      context.fillStyle = color;
      roundedPath(context, px + 1, py + 1, size - 2, size - 2, size * 0.28);
      context.fill();
      context.fillStyle = 'rgba(255,255,255,0.45)';
      roundedPath(context, px + size * 0.2, py + size * 0.14, size * 0.4, size * 0.16, size * 0.08);
      context.fill();
    },
  },

  pixel: {
    name: 'Pixel art',
    palette: [null,
      '#29adff', '#ffec27', '#a65bd6', '#00c853', '#ff004d', '#3f66d8', '#ffa300',
      '#8f9aa6', '#ff77a8', '#00a896', '#9bd325', '#fff1e8', '#7e4fc9', '#5f574f'],
    gridColor: '#2b2b45',
    background: '#16162a',
    labelColor: '#ffffff',
    drawCell(context, px, py, size, color) {
      const inner = size - 2;
      // Bordes redondeados a píxel entero para que no queden juntas entre sub-píxeles
      const edge = i => Math.round(i * inner / PIXEL_SIZE);
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, inner, inner);
      PIXEL_PATTERN.forEach((row, r) => {
        for (let c = 0; c < PIXEL_SIZE; c++) {
          if (row[c] === '.') continue;
          context.fillStyle = row[c] === 'L' ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.35)';
          context.fillRect(px + 1 + edge(c), py + 1 + edge(r), edge(c + 1) - edge(c), edge(r + 1) - edge(r));
        }
      });
    },
  },
};

const skinSelect = addPanel('left',
  '<span class="label">ASPECTO</span><select aria-label="Aspecto visual"></select>'
).querySelector('select');

for (const [key, skin] of Object.entries(SKINS)) {
  const option = document.createElement('option');
  option.value = key;
  option.textContent = skin.name;
  skinSelect.appendChild(option);
}

// La skin es una preferencia: no se reinicia con init()
function applySkin(key, save) {
  if (!Object.hasOwn(SKINS, key)) key = 'retro';
  activeSkin = SKINS[key];
  activeSkin.palette.forEach((color, i) => { COLORS[i] = color; });

  const root = document.documentElement;
  root.dataset.skin = key;
  if (activeSkin.background) root.style.setProperty('--board-bg', activeSkin.background);
  else root.style.removeProperty('--board-bg');
  refreshGridColor();
  skinSelect.value = key;

  if (save) {
    try { localStorage.setItem(SKIN_KEY, key); } catch (e) {}
  }
  // En pausa o game over no hay bucle que repinte: hacerlo aquí
  if (current) {
    draw();
    drawNext();
    updateHUD(); // repinta la reserva y la cola de previsión
  }
}

skinSelect.addEventListener('change', () => {
  skinSelect.blur(); // las flechas deben mover la pieza, no cambiar de skin
  applySkin(skinSelect.value, true);
});

// Con el selector enfocado, P o T no deben además cambiar de skin al teclear
skinSelect.addEventListener('keydown', e => {
  if (e.key.length === 1) e.preventDefault();
});

let savedSkin = null;
try { savedSkin = localStorage.getItem(SKIN_KEY); } catch (e) {}
applySkin(savedSkin, false);
