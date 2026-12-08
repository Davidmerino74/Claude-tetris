'use strict';

// Menú de pausa: reanudar, reiniciar, ver controles y nivel inicial

const MAX_START_LEVEL = 10;
const START_LEVEL_KEY = 'tetris-start-level';

let startLevel = 1;   // elegido en el menú
let gameLevel = 1;    // el de la partida en curso
const heldKeys = new Set(); // pulsadas con el menú abierto y aún sin soltar

try {
  const saved = Number(localStorage.getItem(START_LEVEL_KEY));
  if (Number.isInteger(saved) && saved >= 1 && saved <= MAX_START_LEVEL) startLevel = saved;
} catch (e) {}

const pauseMenu = document.createElement('div');
pauseMenu.className = 'pause-menu';
pauseMenu.innerHTML = `
  <div class="pause-main">
    <button type="button" data-action="resume">Reanudar</button>
    <button type="button" data-action="restart">Reiniciar</button>
    <button type="button" data-action="controls">Ver controles</button>
    <label>Nivel inicial <select></select></label>
    <small>Se aplica en la próxima partida</small>
  </div>
  <div class="pause-controls controls" hidden>
    <button type="button" data-action="back">Volver</button>
  </div>`;
overlay.querySelector('.overlay-box').appendChild(pauseMenu);

const pauseMain = pauseMenu.querySelector('.pause-main');
const pauseControls = pauseMenu.querySelector('.pause-controls');
const levelSelect = pauseMenu.querySelector('select');
const pauseButton = action => pauseMenu.querySelector(`[data-action="${action}"]`);

// Copia de la lista del panel lateral: así los controles no se describen dos veces
pauseControls.prepend(document.querySelector('.panel .controls ul').cloneNode(true));

for (let i = 1; i <= MAX_START_LEVEL; i++) levelSelect.add(new Option(i, i));
levelSelect.value = startLevel;

function showControls(show) {
  pauseMain.hidden = show;
  pauseControls.hidden = !show;
}

function closePauseMenu() {
  overlay.classList.remove('paused');
  showControls(false);
  // Sin foco en el menú, Space y las flechas vuelven a ser solo del juego
  if (pauseMenu.contains(document.activeElement)) document.activeElement.blur();
}

Hooks.on('pause', isPaused => {
  if (!isPaused) { closePauseMenu(); return; }
  overlay.classList.add('paused');
  pauseButton('resume').focus();
});
Hooks.on('gameOver', closePauseMenu);
Hooks.on('init', () => {
  gameLevel = startLevel;
  closePauseMenu();
});

Hooks.addFilter('level', lv => lv + gameLevel - 1);

// Una tecla mantenida desde la pausa no actúa hasta soltarla y volver a pulsarla
Hooks.addFilter('allowKey', (allow, e) => allow && !(e.repeat && heldKeys.has(e.code)));
document.addEventListener('keydown', e => {
  if (paused) heldKeys.add(e.code);
  else if (!e.repeat) heldKeys.delete(e.code);
});
document.addEventListener('keyup', e => heldKeys.delete(e.code));

// En la vista de controles, Escape vuelve al menú en lugar de reanudar
document.addEventListener('keydown', e => {
  if (e.code !== 'Escape' || !paused || pauseControls.hidden) return;
  e.stopImmediatePropagation();
  showControls(false);
  pauseButton('controls').focus();
}, true);

pauseButton('resume').addEventListener('click', togglePause);
pauseButton('restart').addEventListener('click', () => init());
pauseButton('controls').addEventListener('click', () => {
  showControls(true);
  pauseButton('back').focus();
});
pauseButton('back').addEventListener('click', () => {
  showControls(false);
  pauseButton('controls').focus();
});
levelSelect.addEventListener('change', () => {
  startLevel = Number(levelSelect.value);
  try { localStorage.setItem(START_LEVEL_KEY, startLevel); } catch (e) {}
});
