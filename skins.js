'use strict';

// Skins: cada uno aporta su paleta (mismos índices que COLORS) y su forma de pintar una celda

// Rectángulo de esquinas redondeadas trazado a mano
function roundedPath(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function paintNeon(c, px, py, s, color) {
  c.save();
  c.shadowColor = color;
  c.shadowBlur = s * 0.5;
  c.fillStyle = color;
  c.fillRect(px + 3, py + 3, s - 6, s - 6);
  c.shadowBlur = 0;
  c.strokeStyle = 'rgba(255,255,255,0.7)';
  c.lineWidth = 1;
  c.strokeRect(px + 3.5, py + 3.5, s - 7, s - 7);
  c.restore();
}

function paintPastel(c, px, py, s, color) {
  c.fillStyle = color;
  roundedPath(c, px + 1, py + 1, s - 2, s - 2, s * 0.28);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.35)';
  roundedPath(c, px + s * 0.18, py + s * 0.12, s * 0.64, s * 0.22, s * 0.11);
  c.fill();
}

// Textura 4×4: L = luz, D = sombra, . = color base
const PIXEL_PATTERN = [
  'LLL.',
  'L.D.',
  'LD.D',
  '.DDD',
];
const PIXEL_SHADES = { L: 'rgba(255,255,255,0.35)', D: 'rgba(0,0,0,0.25)' };

function paintPixel(c, px, py, s, color) {
  c.fillStyle = color;
  c.fillRect(px, py, s, s);
  const q = s / 4;
  PIXEL_PATTERN.forEach((row, r) => [...row].forEach((ch, i) => {
    if (!PIXEL_SHADES[ch]) return;
    c.fillStyle = PIXEL_SHADES[ch];
    c.fillRect(px + i * q, py + r * q, q, q);
  }));
  c.strokeStyle = 'rgba(0,0,0,0.55)';
  c.lineWidth = 1;
  c.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

// Orden: I O T S Z J L tuerca + U Y 1×1 power-up fijo
const SKINS = {
  retro: { name: 'Retro', colors: [...COLORS], paint: paintBlock },
  neon: {
    name: 'Neon',
    colors: [null, '#00f5ff', '#ffe600', '#d400ff', '#39ff14', '#ff1744', '#2979ff', '#ff9100',
      '#b0bec5', '#ff2d95', '#00ffc3', '#c6ff00', '#ffff6b', '#7c4dff', '#6a6a8a'],
    paint: paintNeon,
  },
  pastel: {
    name: 'Pastel',
    colors: [null, '#a8e6ef', '#ffe9a8', '#d9b8e8', '#c0e6c2', '#f5b5b5', '#bcd4f6', '#ffd3a8',
      '#cfd8dc', '#f8bbd0', '#b2dfdb', '#dcedc1', '#fff6b0', '#c5b3e6', '#b8b2c0'],
    paint: paintPastel,
  },
  pixel: {
    name: 'Pixel art',
    colors: [null, '#29adff', '#ffcc27', '#a2489c', '#00b543', '#e8003c', '#3b5dc9', '#ef7d17',
      '#83769c', '#ff77a8', '#008f8b', '#8bc435', '#ffe762', '#6b3fa0', '#5f574f'],
    paint: paintPixel,
  },
};

const skinSelect = addPanel('left', '<span class="label">SKIN</span><select aria-label="Skin"></select>')
  .querySelector('select');

for (const [key, skin] of Object.entries(SKINS)) {
  skinSelect.add(new Option(skin.name, key));
}

// Cambia paleta y pintado sin reiniciar la partida
function applySkin(key, save) {
  const skin = SKINS[key];
  COLORS.splice(0, COLORS.length, ...skin.colors);
  paintBlock = skin.paint;
  document.documentElement.dataset.skin = key;
  skinSelect.value = key;
  if (save) {
    try { localStorage.setItem('tetris-skin', key); } catch (e) {}
  }
  // applyTheme relee --grid (depende del skin) y repinta el tablero
  applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark', false);
  if (current) {
    drawNext();
    updateHUD(); // repinta reserva y cola
  }
}

skinSelect.addEventListener('change', () => {
  skinSelect.blur(); // las flechas deben mover la pieza, no cambiar de skin
  applySkin(skinSelect.value, true);
});

// El skin no se reinicia con init(): se aplica una sola vez al cargar
let savedSkin;
try { savedSkin = localStorage.getItem('tetris-skin'); } catch (e) {}
applySkin(Object.hasOwn(SKINS, savedSkin) ? savedSkin : 'retro', false);
