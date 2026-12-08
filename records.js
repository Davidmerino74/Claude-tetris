'use strict';

// Tabla de records local: top 5, mejor combo y máximo de líneas (localStorage)

const RECORDS_KEY = 'tetris-records';
const PLAYER_KEY = 'tetris-player';
const MAX_RECORDS = 5;
const NAME_LENGTH = 12;
const DEFAULT_NAME = 'Anónimo';
const INPUT_DELAY_MS = 600; // teclas aún pulsadas al terminar la partida

// ---- Almacenamiento (tolera datos corruptos o localStorage no disponible) ----
const toCount = v => (Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const cleanName = v => (typeof v === 'string' ? v.trim().slice(0, NAME_LENGTH).trim() : '');

function sanitizeRecords(data) {
  const top = (Array.isArray(data?.top) ? data.top : [])
    .filter(r => r && toCount(r.score))
    .map(r => ({
      name: cleanName(r.name) || DEFAULT_NAME,
      score: toCount(r.score),
      lines: toCount(r.lines),
      combo: toCount(r.combo),
      date: String(r.date || ''),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RECORDS);
  return { top, maxLines: toCount(data?.maxLines), bestCombo: toCount(data?.bestCombo) };
}

let writeFailed = false; // si no se puede escribir, manda lo que hay en memoria

// `fallback` se usa si no se puede leer (o no se ha podido escribir) el almacenamiento
function readRecords(fallback) {
  if (writeFailed) return fallback;
  let raw;
  try { raw = localStorage.getItem(RECORDS_KEY); } catch (e) { return fallback; }
  try { return sanitizeRecords(JSON.parse(raw)); } catch (e) { return sanitizeRecords(null); }
}

function writeRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { writeFailed = true; }
}

function readPlayer() {
  try { return cleanName(localStorage.getItem(PLAYER_KEY)); } catch (e) { return ''; }
}

let records = readRecords(sanitizeRecords(null));
let runCombo = 0;          // mayor multiplicador aplicado en la partida
let pendingDate = null;    // entrada ya guardada a la espera de que se confirme el nombre
let highlight = null;      // entrada de la última partida: fila resaltada
let inputReadyAt = 0;      // antes de este instante el campo ignora el teclado

// ---- Interfaz ----
const RECORDS_TEMPLATE = `
  <span class="label">RECORDS</span>
  <table class="records-table"></table>
  <p class="records-stats"></p>
  <button type="button" class="records-reset">Borrar records</button>`;

const recordsPanel = addPanel('left', RECORDS_TEMPLATE);

const overlayRecords = document.createElement('div');
overlayRecords.className = 'overlay-records hidden';
overlayRecords.innerHTML = `
  <p class="records-notice"></p>
  <form class="records-form">
    <input type="text" maxlength="${NAME_LENGTH}" placeholder="Tu nombre"
      aria-label="Nombre del jugador" autocomplete="off" spellcheck="false" />
    <button type="submit">Guardar</button>
  </form>
  ${RECORDS_TEMPLATE}`;
restartBtn.before(overlayRecords);

const recordsNotice = overlayRecords.querySelector('.records-notice');
const recordsForm = overlayRecords.querySelector('.records-form');
const nameInput = recordsForm.querySelector('input');

// Los nombres se insertan siempre con textContent
function addRow(table, values, tag = 'td') {
  const row = table.insertRow();
  values.forEach(value => {
    const cell = document.createElement(tag);
    cell.textContent = value;
    row.appendChild(cell);
  });
  return row;
}

function renderRecords(container, detailed) {
  const table = container.querySelector('.records-table');
  table.textContent = '';
  if (detailed && records.top.length) addRow(table, ['#', 'Nombre', 'Puntos', 'Líneas', 'Combo'], 'th');
  records.top.forEach((r, i) => {
    const values = [i + 1, r.name, r.score.toLocaleString()];
    if (detailed) values.push(r.lines, r.combo ? `x${r.combo}` : '—');
    const row = addRow(table, values);
    row.classList.toggle('current', r.date === highlight);
  });
  if (!records.top.length) addRow(table, ['Sin records todavía']);
  container.querySelector('.records-stats').textContent =
    `Mejor combo: ${records.bestCombo ? `x${records.bestCombo}` : '—'} · Máx. líneas: ${records.maxLines}`;
}

function renderAllRecords() {
  renderRecords(recordsPanel, false);
  renderRecords(overlayRecords, true);
}

// ---- Guardado ----
// La puntuación se guarda al terminar (así no se pierde al reiniciar o recargar);
// el formulario solo cambia el nombre de esa entrada
// Aplica el nombre escrito a la entrada pendiente; false si ya no está en la tabla
function saveName() {
  if (!pendingDate) return false;
  const typed = cleanName(nameInput.value);
  records = readRecords(records);
  const entry = records.top.find(r => r.date === pendingDate);
  if (entry) {
    entry.name = typed || DEFAULT_NAME;
    writeRecords();
  }
  if (typed) {
    try { localStorage.setItem(PLAYER_KEY, typed); } catch (e) {}
  }
  return Boolean(entry);
}

function commitName() {
  const saved = saveName();
  pendingDate = null;
  return saved;
}

function finishRecord() {
  updateHUD(); // el panel debe mostrar la misma puntuación que se guarda
  records = readRecords(records);
  records.maxLines = Math.max(records.maxLines, lines);
  records.bestCombo = Math.max(records.bestCombo, runCombo);

  const entry = {
    name: readPlayer() || DEFAULT_NAME,
    score, lines, combo: runCombo,
    date: new Date().toISOString(),
  };
  // sort() es estable: a igualdad de puntos queda por delante el record antiguo
  records.top = [...records.top, entry].sort((a, b) => b.score - a.score).slice(0, MAX_RECORDS);
  // Una partida sin puntos no entra en la tabla
  if (!score) records.top = records.top.filter(r => r !== entry);
  const place = records.top.indexOf(entry) + 1; // 0 = fuera del top
  writeRecords();

  highlight = pendingDate = place ? entry.date : null;
  recordsNotice.textContent = place ? `¡Entras en el top ${MAX_RECORDS}! Puesto ${place}` : '';
  recordsForm.classList.toggle('hidden', !place);
  nameInput.value = readPlayer();
  overlayRecords.classList.remove('hidden');
  renderAllRecords();
  if (place) {
    inputReadyAt = performance.now() + INPUT_DELAY_MS;
    nameInput.focus();
    nameInput.select();
  }
}

function resetRecords() {
  const accepted = confirm('¿Borrar todos los records?');
  lastTime = performance.now(); // el tiempo que ha estado abierto el diálogo no cuenta
  if (!accepted) return;
  records = sanitizeRecords(null);
  writeRecords();
  highlight = pendingDate = null;
  recordsNotice.textContent = '';
  recordsForm.classList.add('hidden');
  renderAllRecords();
}

recordsForm.addEventListener('submit', e => {
  e.preventDefault();
  const saved = commitName();
  nameInput.blur();
  recordsForm.classList.add('hidden');
  recordsNotice.textContent = saved ? 'Record guardado' : 'Ese record ya no está en la tabla';
  renderAllRecords();
});

document.querySelectorAll('.records-reset').forEach(button => {
  button.addEventListener('click', () => {
    button.blur(); // evita que Space/Enter vuelvan a activar el botón
    resetRecords();
  });
});

// Escribiendo el nombre no debe actuar ningún atajo del juego: se corta el evento
// en la fase de captura, antes de que llegue a los listeners de document.
// Enter sigue enviando el formulario.
window.addEventListener('keydown', e => {
  if (e.target !== nameInput) return;
  e.stopImmediatePropagation();
  // Las teclas rezagadas de la partida no deben sustituir el nombre seleccionado
  const tooSoon = performance.now() < inputReadyAt && e.key !== 'Tab';
  const heldKey = e.repeat && e.key.length === 1;
  const leadingSpace = e.code === 'Space' && nameInput.selectionStart === 0;
  if (tooSoon || heldKey || leadingSpace) e.preventDefault();
}, true);

// ---- Enganches ----
// En 'clear' la racha aún no ha avanzado: multiplier() es el aplicado a esta limpieza
Hooks.on('clear', () => { runCombo = Math.max(runCombo, multiplier()); });
Hooks.on('snapshot', s => { s.runCombo = runCombo; });
Hooks.on('restore', s => { runCombo = s.runCombo; });

Hooks.on('gameover', finishRecord);

Hooks.on('init', () => {
  commitName(); // reiniciar sin pulsar Guardar conserva el record
  runCombo = 0;
  highlight = null;
  nameInput.blur();
  overlayRecords.classList.add('hidden');
  renderAllRecords();
});

// Cerrar o recargar la página también conserva el nombre escrito
// (sin cerrar el formulario: la página puede volver desde la caché de navegación)
window.addEventListener('pagehide', saveName);
