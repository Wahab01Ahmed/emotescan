#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"
FRONTEND_DIR="$ROOT_DIR/frontend"
BACKEND_PY="$BACKEND_DIR/.venv/bin/python"
BACKEND_PORT=5001
FRONTEND_PORT=5173

if [ ! -x "$BACKEND_PY" ]; then
  echo "Error: Python virtualenv not found at $BACKEND_PY"
  exit 1
fi

if [ ! -d "$FRONTEND_DIR/node_modules" ]; then
  echo "Error: node_modules missing in $FRONTEND_DIR. Run 'npm install' inside frontend/ first."
  exit 1
fi

if command -v pg_isready >/dev/null 2>&1; then
  if ! pg_isready -q; then
    echo "Warning: PostgreSQL does not appear to be accepting connections. Start PostgreSQL before using the app."
  fi
fi

if command -v lsof >/dev/null 2>&1; then
  if lsof -iTCP:"$BACKEND_PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "Error: Port $BACKEND_PORT is already in use. Stop the existing Flask server first."
    exit 1
  fi
  if lsof -iTCP:"$FRONTEND_PORT" -sTCP:LISTEN -t >/dev/null 2>&1; then
    echo "Error: Port $FRONTEND_PORT is already in use. Stop the existing Vite server first."
    exit 1
  fi
fi

if [ ! -f "$ROOT_DIR/ml_engine/artifacts/text_model.joblib" ]; then
  echo "Notice: ML .joblib artifacts not found. Run '$BACKEND_PY -m ml_engine.train_pipeline' to enable hybrid-ml-v2 (falling back to weighted-lexicon-v1)."
fi

BACKEND_PID=""
FRONTEND_PID=""

cleanup() {
  echo ""
  echo "Stopping EmoteScan servers..."
  [ -n "$FRONTEND_PID" ] && kill "$FRONTEND_PID" 2>/dev/null || true
  [ -n "$BACKEND_PID" ] && kill "$BACKEND_PID" 2>/dev/null || true
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "Starting Flask backend on http://127.0.0.1:$BACKEND_PORT ..."
(cd "$BACKEND_DIR" && exec "$BACKEND_PY" run.py) &
BACKEND_PID=$!

echo "Starting Vite frontend on http://localhost:$FRONTEND_PORT ..."
(cd "$FRONTEND_DIR" && exec npm run dev) &
FRONTEND_PID=$!

echo "EmoteScan is running. Press Ctrl+C to stop both servers."
wait "$BACKEND_PID" "$FRONTEND_PID"
