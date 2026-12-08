# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Proyecto

Tetris en JavaScript vanilla (ES6+), HTML5 Canvas y CSS. Sin dependencias, `package.json`, build, linter ni tests. No introducirlos salvo petición expresa. Texto de UI, comentarios y README en español (las etiquetas del panel `SCORE`/`LINES`/`LEVEL`/`NEXT` están en inglés).

## Ejecutar

```powershell
start index.html                 # abrir directamente
python -m http.server 8000       # o servidor estático (npx serve .)
```

Verificación: manual, en el navegador.

## Arquitectura

Toda la lógica está en `game.js`: script clásico (sin módulos) con estado en variables globales. Lee los elementos del DOM por `id` al cargar y llama a `init()` al final; `init()` sirve también para reiniciar, así que todo estado nuevo debe resetearse ahí.

- **Índice de tipo 1–8**: el mismo número identifica la pieza en `PIECES`, su color en `COLORS` y el valor de las celdas de `shape` y `board` (`0` = vacía). El índice `0` de ambos arrays es `null`. El 8 es la tuerca (3×3 con centro hueco). `randomPiece()` usa `PIECES.length - 1`, así que añadir una pieza solo requiere ampliar ambos arrays.
- **Ciclo de pieza**: `loop` (gravedad), `softDrop` y `hardDrop` → `lockPiece` → `merge` → `clearLines` → `spawn`. `spawn` detecta el game over.
- **Colisiones**: todo movimiento se valida con `collide(shape, x, y)` antes de aplicarse (incluidos wall kicks y ghost piece).
- **Render**: `draw()` repinta el tablero entero en cada frame; `drawNext()` solo se llama desde `spawn`.
- **HUD**: no se actualiza solo; hay que llamar a `updateHUD()` tras cambiar `score`, `lines` o `level`.
- **Overlay**: un único `#overlay` compartido por pausa y game over, visible u oculto mediante la clase `hidden`.

## Sincronización entre archivos

- Cambiar `COLS`, `ROWS` o `BLOCK` obliga a ajustar `width`/`height` de `<canvas id="board">` en `index.html`.
- `drawNext()` asume rejilla de 4×4 celdas de 30 px (`#next-canvas` 120×120).
- Los controles están descritos en tres sitios: listener `keydown` (`game.js`), panel de `index.html` y tabla del README.
