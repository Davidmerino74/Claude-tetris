# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla (ES6+), HTML5 Canvas y CSS. Sin dependencias, `package.json`, build, linter ni tests. No introducirlos salvo petición expresa. Texto de UI, comentarios y README en español (las etiquetas del panel `SCORE`/`LINES`/`LEVEL`/`NEXT`/`HOLD`/`COMBO` están en inglés).

## Ejecutar

```powershell
start index.html                 # abrir directamente
python -m http.server 8000       # o servidor estático (npx serve .)
```

Verificación: manual, en el navegador.

## Arquitectura

Scripts clásicos (sin módulos) con estado en variables globales. `game.js` es el núcleo; cada funcionalidad extra va en su propio archivo (`skins`, `specials`, `hold`, `combos`, `powerups`, `abilities`, `challenges`, `records`, `pausemenu`) y `main.js`, cargado el último, llama a `showStart()` (pantalla de inicio; `init()` arranca la partida). Las funcionalidades se enganchan con `Hooks.on` / `Hooks.addFilter`, `KEYS`, `POWERS` y `addPanel()`. `init()` sirve también para reiniciar: todo estado nuevo se resetea ahí o en el evento `init`; si debe poder deshacerse, engancharlo a `snapshot` / `restore`. El fin de partida emite `end` y la pausa, `pause`.

- **Índice de tipo 1–14**: el mismo número identifica la pieza en `PIECES`, su color en `COLORS` y el valor de las celdas de `shape` y `board` (`0` = vacía). El índice `0` de ambos arrays es `null`. El 8 es la tuerca (3×3 con centro hueco), 9–11 los pentominós, 12 la 1×1, 13 el power-up y 14 el bloque fijo (solo en `COLORS`). `randomPiece()` solo sortea 1..`BASE_TYPES`; el resto entra por filtros o por la cola.
- **Ciclo de pieza**: `loop` (gravedad), `softDrop` y `hardDrop` → `lockPiece` → `merge` (o `POWERS`) → `clearLines` → `spawn`. `spawn` detecta el game over.
- **Colisiones**: todo movimiento se valida con `collide(shape, x, y)` antes de aplicarse (incluidos wall kicks y ghost piece).
- **Render**: `draw()` repinta el tablero entero en cada frame; `drawNext()` hay que llamarlo al cambiar `queue[0]`.
- **Skins**: `skins.js` sustituye en caliente el contenido de `COLORS` y la función `paintBlock`; un tipo nuevo necesita color en `COLORS` y en cada skin de `SKINS`.
- **HUD**: no se actualiza solo; hay que llamar a `updateHUD()` tras cambiar `score`, `lines` o `level`.
- **Overlay**: un único `#overlay` compartido por inicio, pausa y game over, visible u oculto mediante la clase `hidden`.

## Sincronización entre archivos

- Cambiar `COLS`, `ROWS` o `BLOCK` obliga a ajustar `width`/`height` de `<canvas id="board">` en `index.html`.
- `drawNext()` centra la pieza con celdas de 24 px en `#next-canvas` (120×120).
- Los controles están descritos en tres sitios: `KEYS` y listeners `keydown` (`.js`), panel de `index.html` y tabla del README.
