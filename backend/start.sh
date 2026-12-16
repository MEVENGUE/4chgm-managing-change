#!/bin/sh
set -eu

PORT="${PORT:-8000}"
export PYTHONPATH="${PYTHONPATH:-/app}"

# Ne pas accepter les requêtes avant la fin des migrations.
if [ -n "${DATABASE_URL:-}" ]; then
  python scripts/ensure_migrations.py
else
  case "${ENVIRONMENT:-development}" in
    development|dev|local|test) echo "DATABASE_URL absent, API locale sans base configurée." ;;
    *) echo "DATABASE_URL est requis en production." >&2; exit 1 ;;
  esac
fi

exec uvicorn main:app --host 0.0.0.0 --port "$PORT"
