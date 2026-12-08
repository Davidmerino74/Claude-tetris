'use strict';

// Menú de pausa: reanudar, reiniciar, ver controles y elegir el nivel inicial

const START_LEVEL_KEY = 'tetris-start-level';
const MAX_START_LEVEL = 10;
const RESUME_GRACE_MS = 150; // teclas de juego ignoradas justo al reanudar

let startLevel = 1; // se aplica en la próxima partida
try {
  const saved = Number(localStorage.getItem(START_LEVEL_KEY));
  if (Number.isInteger(saved) && saved >= 1 && saved <= MAX_START_LEVEL) startLevel = saved;
} catch (e) {}

let inputBlockedUntil = 0;

// El botón Reiniciar es el mismo del overlay (compartido con game over)
const resumeBtn = document.createElement('button');
resumeBtn.type = 'button';
resumeBtn.className = 'pause-btn';
resumeBtn.textContent = 'Reanudar';
restartBtn.before(resumeBtn);

const pauseExtra = document.createElement('div');
pauseExtra.className = 'pause-extra';
pauseExtra.innerHTML = `
  <button type="button" class="pause-btn" aria-expanded="false">Ver controles</button>
  <div class="pause-controls controls" hidden></div>
  <label class="pause-level">Nivel inicial <select></select></label>
  <p class="pause-hint">Se aplica en la próxima partida</p>`;
restartBtn.after(pauseExtra);

const controlsBtn = pauseExtra.querySelector('button');
const controlsBox = pauseExtra.querySelector('.pause-controls');
const levelSelect = pauseExtra.querySelector('select');

// La lista de teclas se copia del panel lateral para no mantenerla dos veces
controlsBox.appendChild(document.querySelector('.controls ul').cloneNode(true));

for (let i = 1; i <= MAX_START_LEVEL; i++) levelSelect.add(new Option(i, i));
levelSelect.value = startLevel;

function showControls(show) {
  controlsBox.hidden = !show;
  controlsBtn.setAttribute('aria-expanded', show);
  controlsBtn.textContent = show ? 'Ocultar controles' : 'Ver controles';
}

function showPauseMenu(show) {
  resumeBtn.hidden = pauseExtra.hidden = !show;
  showControls(false);
  // Con Tab no se debe llegar a los paneles tapados (el selector de modo reinicia)
  document.querySelector('.game-container').inert = show;
  // Ningún elemento del menú debe quedarse con el foco al volver al juego
  if (!show && overlay.contains(document.activeElement)) document.activeElement.blur();
}

resumeBtn.addEventListener('click', () => {
  resumeBtn.blur();
  togglePause();
});

controlsBtn.addEventListener('click', e => {
  if (e.detail) controlsBtn.blur(); // solo con ratón: con teclado conserva el foco
  showControls(controlsBox.hidden);
});

// Sin blur() aquí: con teclado, cada flecha dispara change
levelSelect.addEventListener('change', () => {
  startLevel = Number(levelSelect.value);
  try { localStorage.setItem(START_LEVEL_KEY, startLevel); } catch (e) {}
});

Hooks.on('pause', isPaused => {
  showPauseMenu(isPaused);
  if (!isPaused) inputBlockedUntil = performance.now() + RESUME_GRACE_MS;
});

Hooks.on('init', () => {
  inputBlockedUntil = 0;
  showPauseMenu(false);
});

Hooks.addFilter('startLevel', () => startLevel);
Hooks.addFilter('inputBlocked', blocked => blocked || performance.now() < inputBlockedUntil);
