"""Change plan contract and a local Alembic upgrade from an existing portfolio."""

from datetime import datetime, timedelta, timezone
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from alembic import command
from alembic.config import Config
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import create_engine, inspect, text

from app.main import health_ready, settings
from app.schemas.change_plan import ChangeAction, ChangeGroup, ChangePlan, ChangePulse, ChangeReview


GROUP = dict(id="g", name="Équipe", size=50, stance="champion", impact="medium", signal="none", evidence="", target=90)
ACTION = dict(id="a", groupId="g", lever="support", title="Écoute", owner="RH", dueDate="2024-06-01", done=True)
PULSE = dict(id="p", groupId="g", date="2024-02-29", population=40, respondents=25, informed=18,
             understand=12, support=8, participate=0, active=32)
REVIEW = dict(decision="hold", authority="RH", date="2024-05-01", reason="Retard", rollback="Plan initial")
PLAN = dict(sponsor="", rationale="", groups=[GROUP], actions=[ACTION], pulses=[PULSE], review=REVIEW)


class ChangePlanTests(TestCase):
    def test_strict_contract_for_every_record(self):
        for model, record in ((ChangePlan, PLAN), (ChangeGroup, GROUP), (ChangeAction, ACTION),
                              (ChangePulse, PULSE), (ChangeReview, REVIEW)):
            self.assertEqual(model.model_validate(record).model_dump(), record)
            with self.assertRaises(ValidationError):
                model.model_validate({**record, "extraField": 1})
            for key in record:
                with self.subTest(model=model.__name__, key=key), self.assertRaises(ValidationError):
                    model.model_validate({k: v for k, v in record.items() if k != key})

    def test_invalid_values_and_denominators(self):
        tomorrow = (datetime.now(timezone.utc).date() + timedelta(days=1)).isoformat()
        cases = [
            (ChangeGroup, GROUP, {"id": ["", " a", "ß", "a/b", "g" * 65], "name": ["  ", "g" * 81],
                                  "target": [0, 101, "4", True], "size": [0, 10_000_001, 2.5],
                                  "evidence": ["x" * 401], "signal": ["other"], "stance": ["unknown"],
                                  "impact": ["critical"]}),
            (ChangeAction, ACTION, {"owner": [" ", "x" * 101], "title": ["", "x" * 161],
                                    "dueDate": ["2023-02-29", "20240101", "2024-W10-2"],
                                    "lever": ["other"], "done": ["false", 1]}),
            (ChangePulse, PULSE, {"date": ["2024-04-31", tomorrow], "active": [-1, 41, "0"],
                                  "respondents": [0, 41], "population": [0, 10_000_001],
                                  "informed": [26], "understand": [26], "support": [26], "participate": [-1, 26]}),
            (ChangeReview, REVIEW, {"reason": ["", "x" * 501], "rollback": ["  ", "x" * 501],
                                    "date": ["2024-02-30"], "authority": [""], "decision": ["other"]}),
            (ChangePlan, PLAN, {"sponsor": ["x" * 101], "rationale": ["x" * 601]}),
        ]
        for model, record, fields in cases:
            for field, invalid_values in fields.items():
                for value in invalid_values:
                    with self.subTest(model=model.__name__, field=field, value=value), self.assertRaises(ValidationError):
                        model.model_validate({**record, field: value})

    def test_uniqueness_and_group_references(self):
        other = {**GROUP, "id": "h", "name": "Accueil"}
        same_day = {**PULSE, "id": "q", "groupId": "h"}
        ChangePlan.model_validate({**PLAN, "groups": [GROUP, other], "pulses": [PULSE, same_day]})
        for invalid in (
            {"groups": [GROUP, {**other, "id": GROUP["id"]}]},
            {"groups": [GROUP, {**other, "name": "  E\u0301QUIPE  "}]},
            {"actions": [ACTION, ACTION]},
            {"pulses": [PULSE, {**PULSE, "date": "2024-02-28"}]},
            {"pulses": [PULSE, {**PULSE, "id": "q"}]},
            {"actions": [{**ACTION, "groupId": "absent"}]},
            {"pulses": [{**PULSE, "groupId": "absent"}]},
        ):
            with self.subTest(invalid=invalid), self.assertRaises(ValidationError):
                ChangePlan.model_validate({**PLAN, **invalid})

    def test_collection_limits(self):
        groups = [{**GROUP, "id": f"g{i}", "name": f"Groupe {i}"} for i in range(41)]
        actions = [{**ACTION, "id": f"a{i}", "groupId": "g0"} for i in range(201)]
        day = datetime.now(timezone.utc).date()
        pulses = [{**PULSE, "id": f"p{i}", "groupId": "g0", "date": (day - timedelta(days=i)).isoformat()}
                  for i in range(401)]
        plan = {**PLAN, "groups": groups[:-1], "actions": actions[:-1], "pulses": pulses[:-1]}
        ChangePlan.model_validate(plan)
        for field, rows in (("groups", groups), ("actions", actions), ("pulses", pulses)):
            with self.subTest(field=field), self.assertRaises(ValidationError):
                ChangePlan.model_validate({**plan, field: rows})


class MigrationTests(TestCase):
    def test_existing_projects_survive_upgrade_and_plans_block_destructive_downgrade(self):
        config = Config()
        config.set_main_option("script_location", str(Path(__file__).resolve().parents[1] / "alembic"))
        engine = create_engine("sqlite://")
        self.addCleanup(engine.dispose)
        self.enterContext(patch.object(settings, "database_url", "sqlite://"))
        self.enterContext(patch("app.database.engine", engine))
        self.enterContext(patch("sqlalchemy.engine_from_config", return_value=engine))
        command.upgrade(config, "006_uploads")
        with engine.begin() as conn:
            conn.execute(text("INSERT INTO projects(id, title, workspace_id, version) VALUES ('p', 'Test', 'w', 3)"))
        with self.assertRaises(HTTPException) as unavailable:
            health_ready()
        self.assertEqual(unavailable.exception.status_code, 503)
        command.upgrade(config, "head")
        self.assertEqual(health_ready()["revision"], "007_change_plan")
        with engine.begin() as conn:
            row = conn.execute(text("SELECT title, version, change_plan FROM projects")).one()
            self.assertEqual(tuple(row), ("Test", 3, None))
            conn.execute(text("UPDATE projects SET change_plan = :plan"), {"plan": ChangePlan(**PLAN).model_dump_json()})
        with self.assertRaisesRegex(RuntimeError, "plans de changement"):
            command.downgrade(config, "006_uploads")
        with engine.begin() as conn:
            data = conn.scalar(text("SELECT change_plan FROM projects"))
            self.assertEqual(ChangePlan.model_validate_json(data).model_dump(), PLAN)
            conn.execute(text("UPDATE projects SET change_plan = NULL"))
        command.downgrade(config, "006_uploads")
        self.assertNotIn("change_plan", {column["name"] for column in inspect(engine).get_columns("projects")})
