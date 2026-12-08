'use strict';

// Skins visuales: cada una define paleta (índices 1–14, como COLORS) y cómo se
// pinta un bloque. paint() recibe la esquina del bloque en píxeles.
// El globalAlpha ya viene puesto por drawBlock (ghost, reserva usada).

// Aclara (amount > 0) u oscurece (amount < 0) un color '#rrggbb'
function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const mix = v => Math.max(0, Math.min(255, v + amount));
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

// Rectángulo con esquinas redondeadas simuladas con curvas
function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.lineTo(x + w - r, y);
  context.quadraticCurveTo(x + w, y, x + w, y + r);
  context.lineTo(x + w, y + h - r);
  context.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  context.lineTo(x + r, y + h);
  context.quadraticCurveTo(x, y + h, x, y + h - r);
  context.lineTo(x, y + r);
  context.quadraticCurveTo(x, y, x + r, y);
  context.closePath();
}

function paintNeon(context, px, py, size, color) {
  const alpha = context.globalAlpha;
  context.fillStyle = color;
  context.globalAlpha = alpha * 0.25;
  context.fillRect(px + 3, py + 3, size - 6, size - 6);
  context.globalAlpha = alpha;
  context.strokeStyle = color;
  context.lineWidth = 2;
  context.shadowColor = color;
  context.shadowBlur = size * 0.6;
  context.strokeRect(px + 3, py + 3, size - 6, size - 6);
  context.shadowBlur = 0; // que el brillo no se contagie a la rejilla ni a los textos
}

function paintPastel(context, px, py, size, color) {
  context.fillStyle = color;
  roundRectPath(context, px + 1, py + 1, size - 2, size - 2, size * 0.28);
  context.fill();
  context.fillStyle = 'rgba(255,255,255,0.45)';
  roundRectPath(context, px + size * 0.18, py + size * 0.14, size * 0.64, size * 0.22, size * 0.1);
  context.fill();
}

function paintPixel(context, px, py, size, color) {
  const p = size / 6; // "píxel" del dibujo
  const dot = (col, row, w, h, fill) => {
    context.fillStyle = fill;
    context.fillRect(px + col * p, py + row * p, w * p, h * p);
  };
  const light = shade(color, 60);
  const dark = shade(color, -70);
  dot(0, 0, 6, 6, color);
  dot(0, 0, 6, 1, light);  // arriba
  dot(0, 1, 1, 5, light);  // izquierda
  dot(1, 5, 5, 1, dark);   // abajo
  dot(5, 1, 1, 4, dark);   // derecha
  dot(1, 1, 1, 1, '#fff'); // brillo
  // tramado interior
  dot(3, 2, 1, 1, dark);
  dot(2, 3, 1, 1, dark);
  dot(4, 3, 1, 1, light);
  dot(3, 4, 1, 1, light);
}

// Orden de colores: I, O, T, S, Z, J, L, tuerca, +, U, Y, 1×1, power-up, bloque fijo
const SKINS = {
  retro: { name: 'Retro', colors: COLORS, paint: paintRetro, grid: null, label: '#fff' },
  neon: {
    name: 'Neon',
    colors: [null, '#00f0ff', '#fff200', '#d400ff', '#39ff14', '#ff1744', '#2979ff', '#ff9100',
      '#b0bec5', '#ff2d95', '#1de9b6', '#c6ff00', '#ffea00', '#7c4dff', '#8d7f99'],
    paint: paintNeon,
    grid: '#16161f',
    label: '#fff',
  },
  pastel: {
    name: 'Pastel',
    colors: [null, '#aee6ee', '#fbeeac', '#d9c2ef', '#c1e8c3', '#f6b8b8', '#bcd6f7', '#fbd3a6',
      '#cbd5da', '#f8c1d6', '#b5e2dc', '#dbecbd', '#fff6b8', '#c5b6e8', '#b9b4c0'],
    paint: paintPastel,
    grid: null,
    label: '#444',
  },
  pixel: {
    name: 'Pixel art',
    colors: [null, '#29adff', '#e6c229', '#9b4f96', '#00a843', '#e0323c', '#3b5dc9', '#ef7d1a',
      '#83769c', '#e85d9e', '#008f8c', '#8bbf2a', '#f4d03f', '#6a3fb5', '#5f574f'],
    paint: paintPixel,
    grid: null,
    label: '#fff',
  },
};

const skinPanel = addPanel('left',
  '<span class="label">SKIN</span><select aria-label="Skin visual"></select>');
const skinSelect = skinPanel.querySelector('select');

for (const [key, s] of Object.entries(SKINS)) {
  const option = document.createElement('option');
  option.value = key;
  option.textContent = s.name;
  skinSelect.appendChild(option);
}

function applySkin(name, save) {
  const key = Object.hasOwn(SKINS, name) ? name : 'retro';
  skin = SKINS[key];
  document.documentElement.dataset.skin = key;
  skinSelect.value = key;
  if (save) {
    try { localStorage.setItem('tetris-skin', key); } catch (e) {}
  }
  if (current) { // partida en marcha: repintar sin reiniciar
    draw();
    drawNext();
    updateHUD(); // repinta reserva y cola de presagio
  }
}

skinSelect.addEventListener('change', () => {
  skinSelect.blur(); // las flechas deben mover la pieza, no cambiar de skin
  applySkin(skinSelect.value, true);
});

// La skin no se reinicia con init(): se aplica una sola vez al cargar
let savedSkin = null;
try { savedSkin = localStorage.getItem('tetris-skin'); } catch (e) {}
applySkin(savedSkin, false);
