---
description: Crea un git worktree en .trees/ y ejecuta dentro las instrucciones recibidas
argument-hint: <instrucciones a ejecutar en el worktree>
---

# Crear worktree y ejecutar la tarea dentro

Requerimiento:

<requerimiento>
$ARGUMENTS
</requerimiento>

Si el requerimiento está vacío, pide las instrucciones y detente.

## 1. Elegir nombre

Deduce un nombre del requerimiento: kebab-case, 2-4 palabras, minúsculas, sin acentos ni `ñ` (p. ej. `menu-pausa`, `tabla-records`).

Comprueba con `git worktree list` y `git branch --list <nombre>` que no exista. Si ya existe el worktree o la rama, no los reutilices ni borres: añade un sufijo (`-2`, `-3`...).

## 2. Crear el worktree

Desde la raíz del repositorio principal:

```bash
git worktree add .trees/<nombre>
```

Crea la rama `<nombre>` a partir del `HEAD` actual. Los cambios sin commit no se copian: si afectan a la tarea, avisa antes de continuar.

Si el comando falla, informa del error y detente. No uses `--force`.

## 3. Ejecutar el requerimiento

Ejecuta las instrucciones **dentro de `.trees/<nombre>/`**:

- Lee y edita solo archivos bajo esa ruta; ejecuta ahí los comandos (`git -C .trees/<nombre> ...`).
- No modifiques el directorio principal ni otros worktrees.
- Respeta el `CLAUDE.md` del proyecto.
- No hagas commit, push ni merge salvo que el requerimiento lo pida.

## 4. Informar

Al terminar indica: nombre y ruta del worktree, rama, qué se ha hecho y cómo probarlo (p. ej. `start .trees/<nombre>/index.html`).
