#!/usr/bin/env bash
# Levanta backend (FastAPI :8000) y frontend (Vite :5173). Ctrl+C detiene ambos.
set -e
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [ ! -d "$ROOT/backend/.venv" ]; then
  echo ">> Instalando dependencias del backend..."
  (cd "$ROOT/backend" && uv sync)
fi
if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo ">> Instalando dependencias del frontend..."
  (cd "$ROOT/frontend" && npm install)
fi

cleanup() {
  echo; echo ">> Deteniendo servicios..."
  kill "$BACK_PID" "$FRONT_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

(cd "$ROOT/backend" && UV_LINK_MODE=copy uv run python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000) &
BACK_PID=$!
(cd "$ROOT/frontend" && npm run dev -- --host 127.0.0.1) &
FRONT_PID=$!

echo
echo ">> Backend:  http://127.0.0.1:8000/docs"
echo ">> Frontend: http://127.0.0.1:5173"
echo ">> Cuentas demo (clave demo1234): admin@asociacion.org / participante@asociacion.org"
echo ">> Ctrl+C para detener"
wait
