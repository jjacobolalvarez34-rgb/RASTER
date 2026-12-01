#!/usr/bin/env bash
# Al terminar, si hubo cambios en el proyecto pero la bitácora no se tocó,
# le pide a Claude que la actualice antes de cerrar.
input="$(cat)"
# Evita un bucle infinito: si ya se le pidió una vez, deja terminar.
if echo "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
git rev-parse --is-inside-work-tree >/dev/null 2>&1 || exit 0
changes="$(git status --porcelain)"
[ -z "$changes" ] && exit 0
if ! echo "$changes" | grep -q 'docs/BITACORA.md'; then
  echo "Hay cambios en el proyecto pero docs/BITACORA.md no se actualizó. Agrega la entrada de esta sesión con la plantilla de la bitácora antes de terminar." >&2
  exit 2
fi
exit 0
