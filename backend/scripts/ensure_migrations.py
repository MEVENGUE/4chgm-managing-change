"""Run monotonic, non-destructive schema upgrades before starting the API."""

from __future__ import annotations

import subprocess
import sys
import time

from sqlalchemy import create_engine, inspect, text
from sqlalchemy.exc import OperationalError

from app.config import get_settings


def connect_engine(url: str):
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)
    args = {"connect_timeout": 10} if url.startswith("postgresql") else {}
    engine = create_engine(url, connect_args=args, pool_pre_ping=True)
    for attempt in range(1, 9):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            return engine
        except OperationalError:
            if attempt == 8:
                raise
            print(f"Base indisponible, nouvel essai ({attempt}/8).")
            time.sleep(3)


def main() -> int:
    settings = get_settings()
    if not settings.database_url:
        print("DATABASE_URL doit être défini pour appliquer les migrations.")
        return 1
    try:
        engine = connect_engine(settings.database_url)
        inspector = inspect(engine)
        if inspector.has_table("users"):
            columns = {c["name"]: c for c in inspector.get_columns("users")}
            if "id" not in columns or "INT" in str(columns["id"]["type"]).upper():
                print("Schéma utilisateur incompatible. Sauvegardez la base et migrez-la manuellement.")
                return 1
    except Exception as exc:
        print(f"Impossible de vérifier le schéma ({type(exc).__name__}).")
        return 1

    # 001 uses IF NOT EXISTS. Replaying it for an unversioned schema allows
    # every later revision to run instead of stamping an unverified head.
    try:
        subprocess.check_call([sys.executable, "-m", "alembic", "upgrade", "head"])
    except subprocess.CalledProcessError as exc:
        print("Migration interrompue. Vérifiez le schéma et les journaux avant de réessayer.")
        return exc.returncode or 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
