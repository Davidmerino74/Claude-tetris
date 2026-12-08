'use strict';

// Combos, multiplicadores, bonus y efectos visuales y sonoros

const MAX_MULT = 5;

let streak = 0;          // turnos seguidos limpiando líneas
let backToBack = false;  // la última limpieza fue un Tetris
let popups = [];
let flash = 0;

const comboEl = addPanel('right', '<span class="label">COMBO</span><span class="value">x1</span>')
  .querySelector('.value');

// ---- Sonido (sintetizado, sin archivos) ----
let audioCtx = null;
let muted = false;
try { muted = localStorage.getItem('tetris-mute') === '1'; } catch (e) {}

function playSound(freq, duration = 0.12) {
  if (muted || !window.AudioContext) return;
  audioCtx ||= new AudioContext();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

// ---- Textos flotantes ----
function popup(text) {
  popups.push({ text, age: 0, slot: popups.length });
}

function bonus(text, points) {
  score += points;
  popup(`${text} +${points}`);
}

// Multiplicador que se aplicará a la próxima limpieza
const multiplier = () => Math.min(MAX_MULT, streak + 1);

Hooks.on('init', () => { streak = 0; backToBack = false; popups = []; flash = 0; });
Hooks.on('snapshot', s => { s.streak = streak; s.backToBack = backToBack; });
Hooks.on('restore', s => { streak = s.streak; backToBack = s.backToBack; });

Hooks.addFilter('points', points => points * multiplier());

Hooks.on('clear', () => {
  if (multiplier() > 1) popup(`COMBO x${multiplier()}`);
  flash = 180;
  playSound(330 + multiplier() * 110);
});

Hooks.on('locked', ({ cleared, tspin }) => {
  if (tspin) bonus('T-SPIN', 400 * level);
  if (!cleared) { streak = 0; return; }
  streak++;
  const tetris = cleared >= 4;
  if (tetris) {
    if (backToBack) bonus('B2B TETRIS', 400 * level);
    else popup('TETRIS');
  }
  backToBack = tetris;
  if (board.every(row => row.every(v => v === 0))) {
    bonus('PERFECT CLEAR', 2000 * level);
    playSound(990, 0.5);
  }
});

Hooks.on('update', dt => {
  flash = Math.max(0, flash - dt);
  popups.forEach(p => { p.age += dt; });
  popups = popups.filter(p => p.age < 1200);
});

Hooks.on('render', c => {
  if (flash > 0) {
    c.fillStyle = `rgba(255,255,255,${flash / 900})`;
    c.fillRect(0, 0, canvas.width, canvas.height);
  }
  c.font = 'bold 20px system-ui';
  c.textAlign = 'center';
  for (const p of popups) {
    c.globalAlpha = Math.max(0, 1 - p.age / 1200);
    const y = canvas.height / 3 + p.slot * 26 - p.age / 30;
    c.lineWidth = 4;
    c.strokeStyle = '#14101a';
    c.strokeText(p.text, canvas.width / 2, y);
    c.fillStyle = '#ffe8a3';
    c.fillText(p.text, canvas.width / 2, y);
  }
  c.globalAlpha = 1;
});

Hooks.on('hud', () => { comboEl.textContent = `x${multiplier()}`; });

document.addEventListener('keydown', e => {
  if (e.code !== 'KeyM' || e.target.tagName === 'INPUT') return;
  muted = !muted;
  try { localStorage.setItem('tetris-mute', muted ? '1' : '0'); } catch (err) {}
});
