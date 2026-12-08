'use strict';

// Tabla de récords local (localStorage) y pantalla de inicio

const RECORDS_KEY = 'tetris-records';
const PLAYER_KEY = 'tetris-player';
const TOP_SIZE = 5;
const DEFAULT_NAME = 'Jugador';

let bestStreak = 0;   // mejor combo de la partida en curso
let newEntry = null;  // entrada de la última partida, si entró en el top

const emptyRecords = () => ({ top: [], bestCombo: 0, maxLines: 0 });

function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (data && Array.isArray(data.top)) return { ...emptyRecords(), ...data };
  } catch (e) {}
  return emptyRecords();
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) {}
}

let records = loadRecords();

const recordsEl = document.createElement('div');
recordsEl.className = 'records';
recordsEl.innerHTML = `
  <p class="records-notice"></p>
  <form class="records-form">
    <input type="text" maxlength="12" autocomplete="off" aria-label="Nombre del jugador" />
    <button type="submit">Guardar</button>
  </form>
  <table>
    <thead><tr><th>#</th><th>Nombre</th><th>Puntos</th><th>Líneas</th><th>Combo</th></tr></thead>
    <tbody></tbody>
  </table>
  <p class="records-bests">Mejor combo: <span class="best-combo"></span> · Líneas máx.: <span class="max-lines"></span></p>
  <button type="button" class="records-reset">Borrar récords</button>`;
restartBtn.before(recordsEl);

const noticeEl = recordsEl.querySelector('.records-notice');
const nameForm = recordsEl.querySelector('.records-form');
const nameInput = nameForm.querySelector('input');
const recordsBody = recordsEl.querySelector('tbody');
const bestComboEl = recordsEl.querySelector('.best-combo');
const maxLinesEl = recordsEl.querySelector('.max-lines');
const resetBtn = recordsEl.querySelector('.records-reset');

const formatCombo = n => (n ? `x${n}` : '—');

function renderRecords(newCombo = false, newLines = false) {
  recordsBody.textContent = '';
  for (let i = 0; i < TOP_SIZE; i++) {
    const entry = records.top[i];
    const row = recordsBody.insertRow();
    const cells = entry
      ? [i + 1, entry.name, entry.score.toLocaleString(), entry.lines, formatCombo(entry.combo)]
      : [i + 1, '—', '—', '—', '—'];
    // textContent: el nombre lo escribe el jugador
    cells.forEach(value => { row.insertCell().textContent = value; });
    if (entry && entry === newEntry) row.className = 'new';
  }
  bestComboEl.textContent = formatCombo(records.bestCombo);
  maxLinesEl.textContent = records.maxLines;
  bestComboEl.classList.toggle('new', newCombo);
  maxLinesEl.classList.toggle('new', newLines);
}

// Guarda la entrada desde el principio: el nombre se puede cambiar después
function addEntry() {
  if (score <= 0) return null;
  let name = DEFAULT_NAME;
  try { name = localStorage.getItem(PLAYER_KEY) || DEFAULT_NAME; } catch (e) {}
  const entry = { name, score, lines, combo: bestStreak };
  // A igualdad de puntos conserva su puesto la más antigua
  const index = records.top.findIndex(e => e.score < score);
  records.top.splice(index === -1 ? records.top.length : index, 0, entry);
  records.top.length = Math.min(records.top.length, TOP_SIZE);
  return records.top.includes(entry) ? entry : null;
}

function showStart() {
  gameOver = true; // todavía no hay partida: bloquea teclas y pausa
  newEntry = null;
  overlayTitle.textContent = 'RÉCORDS';
  overlayScore.textContent = 'Pulsa Jugar para empezar';
  restartBtn.textContent = 'Jugar';
  noticeEl.textContent = '';
  nameForm.hidden = true;
  recordsEl.hidden = false;
  renderRecords();
  overlay.classList.remove('hidden');
}

Hooks.on('init', () => {
  bestStreak = 0;
  newEntry = null;
  recordsEl.hidden = true;
  restartBtn.textContent = 'Reiniciar';
});
Hooks.on('snapshot', s => { s.bestStreak = bestStreak; });
Hooks.on('restore', s => { bestStreak = s.bestStreak; });

// combos.js se registra antes, así que streak ya está actualizado
Hooks.on('locked', () => {
  bestStreak = Math.max(bestStreak, streak);
});

Hooks.on('end', () => {
  // endGame() puede llegar desde 'locked' antes de que este archivo cuente el combo
  bestStreak = Math.max(bestStreak, streak);
  records = loadRecords(); // por si otra pestaña guardó entretanto
  const newCombo = bestStreak > records.bestCombo;
  const newLines = lines > records.maxLines;
  records.bestCombo = Math.max(records.bestCombo, bestStreak);
  records.maxLines = Math.max(records.maxLines, lines);
  newEntry = addEntry();
  saveRecords();

  noticeEl.textContent = newEntry ? `¡Nuevo récord! Puesto #${records.top.indexOf(newEntry) + 1}` : '';
  nameForm.hidden = !newEntry;
  recordsEl.hidden = false;
  renderRecords(newCombo, newLines);
  if (newEntry) {
    nameInput.value = newEntry.name;
    nameInput.focus();
    nameInput.select();
  }
});

nameInput.addEventListener('input', () => {
  if (!newEntry) return;
  const name = nameInput.value.trim();
  newEntry.name = name || DEFAULT_NAME;
  try { localStorage.setItem(PLAYER_KEY, name); } catch (e) {}
  saveRecords();
  const row = recordsBody.querySelector('tr.new');
  if (row) row.cells[1].textContent = newEntry.name;
});

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  nameInput.blur();
  nameForm.hidden = true;
});

resetBtn.addEventListener('click', () => {
  resetBtn.blur();
  if (!confirm('¿Borrar todos los récords?')) return;
  records = emptyRecords();
  newEntry = null;
  saveRecords();
  noticeEl.textContent = '';
  nameForm.hidden = true;
  renderRecords();
});
