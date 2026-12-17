from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from app.config import get_settings
from app.database import Base
from app.models import *  # noqa: F401, F403

config = context.config
settings = get_settings()
_db = settings.database_url or ""
if _db.startswith("postgres://"):
    _db = _db.replace("postgres://", "postgresql://", 1)
config.set_main_option("sqlalchemy.url", (_db or "postgresql://127.0.0.1:5432/4chgm").replace("%", "%%"))

if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    url = config.get_main_option("sqlalchemy.url")
    context.configure(url=url, target_metadata=target_metadata, literal_binds=True)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    connectable = engine_from_config(
        config.get_section(config.config_ini_section, {}),
        prefix="sqlalchemy.",
        poolclass=pool.NullPool,
    )
    with connectable.begin() as connection:
        if connection.dialect.name == "postgresql":
            # Serialize schema upgrades when replicas start simultaneously.
            connection.exec_driver_sql("SELECT pg_advisory_xact_lock(4043673)")
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
