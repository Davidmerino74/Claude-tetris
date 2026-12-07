---
name: clima
description: Consulta el tiempo actual y la previsión de 3 días con Open-Meteo (por defecto en Muskiz). Usar cuando el usuario pida el clima o el tiempo, o con /clima [ciudad].
argument-hint: "[ciudad]"
allowed-tools: PowerShell(powershell -NoProfile -File .claude/skills/clima/clima.ps1*)
---

# Clima

Ciudad pedida: `$ARGUMENTS`

1. Ejecuta desde la raíz del proyecto:

   ```powershell
   powershell -NoProfile -File .claude/skills/clima/clima.ps1 -Ciudad '<ciudad>'
   ```

   Sin ciudad, omite `-Ciudad`: usa Muskiz (Bizkaia). Pasa solo el nombre de la ciudad, sin región ni país; si contiene una comilla simple, duplícala.

2. Presenta el resultado en español, breve: tiempo actual y tabla con los 3 próximos días.
3. Indica el lugar encontrado (puede haber ciudades con el mismo nombre).
4. Si el script devuelve un error, comunícalo tal cual. No inventes datos.
