'use strict';

// Tabla de récords local y pantalla de inicio

const RECORDS_KEY = 'tetris-records';
const NAME_KEY = 'tetris-last-name';
const TOP_SIZE = 5;
const DEFAULT_NAME = 'Jugador';

const emptyRecords = () => ({ top: [], bestCombo: 0, maxLines: 0 });

function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (data && Array.isArray(data.top)) return { ...emptyRecords(), ...data };
  } catch (e) {}
  return emptyRecords();
}

let records = loadRecords();
let maxStreak = 0; // mejor combo de la partida en curso

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) {}
}

// Posición que ocuparía `points` en la tabla, o -1 si no entra
function rankFor(points) {
  if (points <= 0) return -1;
  const i = records.top.findIndex(r => points > r.score);
  if (i !== -1) return i;
  return records.top.length < TOP_SIZE ? records.top.length : -1;
}

const recordsEl = document.getElementById('overlay-records');

const recordPanel = addPanel('left', `
  <span class="label">RÉCORD</span>
  <span class="value">0</span>
  <span class="top-badge hidden">¡TOP 5!</span>`);
const bestEl = recordPanel.querySelector('.value');
const badgeEl = recordPanel.querySelector('.top-badge');

function updateRecordPanel(inTop) {
  bestEl.textContent = (records.top[0]?.score ?? 0).toLocaleString();
  badgeEl.classList.toggle('hidden', !inTop);
}

// Crea un elemento con texto (nunca HTML: el nombre lo escribe el jugador)
function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function tableRow(tag, cells) {
  const tr = el('tr');
  cells.forEach(text => tr.appendChild(el(tag, text)));
  return tr;
}

// Pinta la tabla en el overlay; `highlight` es la fila de la partida actual
function renderRecords(highlight = -1) {
  recordsEl.replaceChildren();
  let nameCell = null;

  if (highlight !== -1) {
    const entry = records.top[highlight];
    const input = el('input');
    input.type = 'text';
    input.maxLength = 12;
    input.value = entry.name;
    input.setAttribute('aria-label', 'Nombre del jugador');
    input.addEventListener('input', () => {
      entry.name = input.value.trim() || DEFAULT_NAME;
      nameCell.textContent = entry.name;
      saveRecords();
      try { localStorage.setItem(NAME_KEY, entry.name); } catch (e) {}
    });
    input.addEventListener('keydown', e => { if (e.key === 'Enter') input.blur(); });
    recordsEl.append(el('p', `¡NUEVO RÉCORD! #${highlight + 1}`, 'new-record'), input);
  }

  if (records.top.length) {
    const table = el('table');
    table.appendChild(tableRow('th', ['#', 'Nombre', 'Puntos', 'Líneas', 'Combo', 'Modo']));
    records.top.forEach((r, i) => {
      const tr = tableRow('td', [i + 1, r.name, r.score.toLocaleString(), r.lines, r.combo, r.mode]);
      if (i === highlight) {
        tr.className = 'highlight';
        nameCell = tr.children[1];
      }
      table.appendChild(tr);
    });
    recordsEl.appendChild(table);
  } else {
    recordsEl.appendChild(el('p', 'Aún no hay récords.'));
  }

  recordsEl.appendChild(el('p', `Mejor combo: ${records.bestCombo} · Líneas máx: ${records.maxLines}`));

  const resetBtn = el('button', 'Borrar récords', 'reset-records');
  resetBtn.type = 'button';
  resetBtn.addEventListener('click', () => {
    resetBtn.blur();
    if (!confirm('¿Borrar todos los récords?')) return;
    records = emptyRecords();
    try { localStorage.removeItem(RECORDS_KEY); } catch (e) {}
    renderRecords();
    updateRecordPanel(false);
  });
  recordsEl.appendChild(resetBtn);
}

// Estado previo a la primera partida: gameOver bloquea los controles y la pausa
function showStartScreen() {
  gameOver = true;
  overlayTitle.textContent = 'TETRIS';
  overlayScore.textContent = 'Pulsa Jugar para empezar';
  restartBtn.textContent = 'Jugar';
  renderRecords();
  updateRecordPanel(false);
  overlay.classList.remove('hidden');
}

Hooks.on('init', () => {
  maxStreak = 0;
  recordsEl.replaceChildren(); // la pausa comparte overlay
  restartBtn.textContent = 'Reiniciar';
});
Hooks.on('snapshot', s => { s.maxStreak = maxStreak; });
Hooks.on('restore', s => { maxStreak = s.maxStreak; });

// En 'clear' y no en 'locked': un modo con objetivo puede acabar la partida antes.
// `streak` (combos.js) aún no incluye la limpieza actual.
Hooks.on('clear', () => { maxStreak = Math.max(maxStreak, streak + 1); });

Hooks.on('hud', () => updateRecordPanel(rankFor(score) !== -1));

Hooks.on('gameOver', () => {
  records.bestCombo = Math.max(records.bestCombo, maxStreak);
  records.maxLines = Math.max(records.maxLines, lines);

  const rank = rankFor(score);
  if (rank !== -1) {
    let name = DEFAULT_NAME;
    try { name = localStorage.getItem(NAME_KEY) || DEFAULT_NAME; } catch (e) {}
    // Se guarda ya, para no perderlo si se reinicia sin tocar el nombre
    records.top.splice(rank, 0, {
      name, score, lines, combo: maxStreak, mode: MODES[mode].name, date: Date.now(),
    });
    records.top.length = Math.min(records.top.length, TOP_SIZE);
  }
  saveRecords();
  renderRecords(rank);
  updateRecordPanel(rank !== -1);

  const input = recordsEl.querySelector('input');
  input?.focus();
  input?.select();
});
