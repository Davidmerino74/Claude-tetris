'use strict';

// Menú de pausa: reanudar, reiniciar, ver controles y nivel inicial

const MAX_START_LEVEL = 15;
const PASSTHROUGH_KEYS = ['KeyT', 'KeyM']; // tema y sonido siguen activos en el menú

const pauseMenu = document.getElementById('pause-menu');
const mainView = pauseMenu.querySelector('.menu-main');
const controlsView = pauseMenu.querySelector('.menu-controls');
const resumeBtn = document.getElementById('resume-btn');
const controlsBtn = document.getElementById('controls-btn');
const backBtn = document.getElementById('back-btn');
const levelRow = pauseMenu.querySelector('.level-row');
const levelValueEl = document.getElementById('start-level');

// La lista del panel lateral es la única fuente de los controles
controlsView.querySelector('ul').innerHTML = document.querySelector('.controls ul').innerHTML;

let chosenLevel = 1;
try {
  const saved = Number(localStorage.getItem('tetris-start-level'));
  if (Number.isInteger(saved) && saved >= 1 && saved <= MAX_START_LEVEL) chosenLevel = saved;
} catch (e) {}
levelValueEl.textContent = chosenLevel;

function changeStartLevel(delta) {
  chosenLevel = Math.max(1, Math.min(MAX_START_LEVEL, chosenLevel + delta));
  levelValueEl.textContent = chosenLevel;
  try { localStorage.setItem('tetris-start-level', chosenLevel); } catch (e) {}
}

function showView(view) {
  mainView.hidden = view !== mainView;
  controlsView.hidden = view !== controlsView;
  (view === mainView ? resumeBtn : backBtn).focus();
}

function backToMain() {
  showView(mainView);
  controlsBtn.focus();
}

// Teclas pulsadas desde cero durante la partida. Una autorrepetición de otra tecla
// viene de antes (o de dentro) del menú y se ignora hasta que se vuelva a pulsar.
const freshKeys = new Set();

function setMenuOpen(open) {
  freshKeys.clear();
  overlay.classList.toggle('paused', open);
  if (open) showView(mainView);
  else if (pauseMenu.contains(document.activeElement)) document.activeElement.blur();
}

function handleMenuKey(e) {
  const inControls = !controlsView.hidden;
  const view = inControls ? controlsView : mainView;
  const buttons = [...view.querySelectorAll('button')];
  const focused = document.activeElement;

  switch (e.code) {
    case 'ArrowUp':
    case 'ArrowDown': {
      // La fila de nivel cuenta como una sola parada (su botón «+»)
      const stops = buttons.filter(b => b.dataset.step !== '-1');
      const dir = e.code === 'ArrowDown' ? 1 : -1;
      let i = stops.indexOf(focused.dataset.step ? levelRow.querySelector('[data-step="1"]') : focused);
      if (i === -1) i = dir === 1 ? -1 : 0;
      stops[(i + dir + stops.length) % stops.length].focus();
      break;
    }
    case 'ArrowLeft':
    case 'ArrowRight':
      if (levelRow.contains(focused)) changeStartLevel(e.code === 'ArrowRight' ? 1 : -1);
      break;
    case 'Enter':
    case 'NumpadEnter':
    case 'Space':
      if (!e.repeat && buttons.includes(focused)) focused.click();
      break;
    case 'Escape':
      if (e.repeat) break;
      if (inControls) backToMain();
      else togglePause();
      break;
    case 'KeyP':
      if (!e.repeat) togglePause();
      break;
  }
}

// En fase de captura sobre window: se ejecuta antes que los listeners de document
window.addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d+$/.test(e.code)) return; // atajos del navegador
  if (PASSTHROUGH_KEYS.includes(e.code)) return;
  if (e.target.matches('input')) return; // escribiendo el nombre del récord

  if (paused && !gameOver) {
    e.preventDefault();
    e.stopPropagation();
    handleMenuKey(e);
    return;
  }

  if (!e.repeat) {
    freshKeys.add(e.code);
  } else if (!freshKeys.has(e.code)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

// Evita que soltar Space vuelva a pulsar el botón enfocado
window.addEventListener('keyup', e => {
  if (paused && e.code === 'Space') e.preventDefault();
}, true);

resumeBtn.addEventListener('click', togglePause);
document.getElementById('menu-restart-btn').addEventListener('click', () => init());
controlsBtn.addEventListener('click', () => showView(controlsView));
backBtn.addEventListener('click', backToMain);
levelRow.querySelectorAll('button').forEach(button => {
  button.addEventListener('click', () => changeStartLevel(Number(button.dataset.step)));
});

Hooks.addFilter('startLevel', () => chosenLevel);
Hooks.on('pause', setMenuOpen);
Hooks.on('init', () => setMenuOpen(false));
