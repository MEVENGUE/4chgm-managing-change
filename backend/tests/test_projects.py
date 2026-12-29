"""Exercise the actual FastAPI routes on a fresh isolated database for each test."""

from collections import Counter
from unittest import TestCase

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import AuditLog, Project
from app.services.knowledge_engine import search_projects

PLAN = {
    "sponsor": "Direction", "rationale": "ObjectifInterne",
    "groups": [{"id": "g1", "name": "Accueil", "size": 20, "impact": "high", "stance": "neutral",
                "signal": "routines", "evidence": "RemarqueInterne", "target": 80}],
    "actions": [{"id": "a1", "groupId": "g1", "lever": "training", "title": "Atelier de prise en main",
                 "owner": "Relais", "dueDate": "2024-02-29", "done": False}],
    "pulses": [{"id": "p1", "groupId": "g1", "date": "2024-02-29", "population": 18, "respondents": 10,
                "informed": 9, "understand": 7, "support": 4, "participate": 5, "active": None}],
    "review": {"decision": "conditional", "authority": "Comité", "date": "2024-03-01",
               "reason": "Différer le déploiement", "rollback": "ProcédureInterne"},
}


class ProjectTests(TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.sessions = sessionmaker(bind=engine, autoflush=False)

        def session():
            with self.sessions() as db:
                yield db

        self.addCleanup(setattr, app, "dependency_overrides", app.dependency_overrides.copy())
        app.dependency_overrides[get_db] = session
        self.client = TestClient(app, base_url="https://testserver/api/v1/")
        self.addCleanup(self.client.close)
        self.owner = self.account("lea")

    def account(self, name, invite=None):
        data = {
            "firstName": name.title(), "lastName": "Martin", "company": "Atlas",
            "email": f"{name}@example.com", "password": "a temporary test passphrase",
            "role": "owner", "invitationToken": invite,
        }
        res = self.client.post("auth/register", json=data)
        self.assertEqual(res.status_code, 200, res.text)
        return res.json()

    def request(self, method, path="", expected=200, *, actor=None, **options):
        token = (actor or self.owner)["token"]
        res = self.client.request(method, f"projects{path}", headers={"Authorization": f"Bearer {token}"}, **options)
        self.assertEqual(res.status_code, expected, res.text)
        return res.json() if res.content else None

    def create(self, title, *, actor=None, **fields):
        return self.request("POST", expected=201, actor=actor, json={"title": title, **fields})

    def test_workspace_isolation_including_audit_and_dependencies(self):
        other = self.account("alex")
        item = self.create("Atlas confidentiel", change_plan=PLAN)
        foreign_id = item["id"]
        self.assertEqual(self.client.get("projects").status_code, 401)
        self.assertEqual(self.request("GET", actor=other), [])
        params = {"workspace_id": self.owner["workspaceId"]}
        self.request("GET", expected=404, actor=other, params=params)
        self.request("POST", expected=404, actor=other, params=params, json={"title": "Hors espace"})
        self.request("PATCH", f"/{foreign_id}", 404, actor=other, json={"progress": 10})
        self.request("DELETE", f"/{foreign_id}", 404, actor=other)
        self.request("DELETE", f"/{foreign_id}", 404, actor=other, params={"expected_version": "invalid"})
        self.request("POST", expected=422, actor=other, json={"title": "B", "dependencies": [foreign_id]})
        self.assertEqual(self.request("GET"), [item])
        self.assertFalse(any(row["project"] for row in self.request("GET", "/activity", actor=other)))

    def test_change_plan_is_versioned_and_private_to_project_readers(self):
        project = self.create("Projet", change_plan=PLAN, progress=50, budget_planned=100, budget_spent=250)
        path = "/" + project["id"]
        self.assertEqual(project["changePlan"], PLAN)
        self.assertNotIn("change_plan", project)
        version = {"expected_version": project["version"]}
        invalid = {**PLAN, "groups": []}
        self.request("POST", expected=422, json={"title": "Invalide", "change_plan": invalid})
        error = self.request("PATCH", path, 422, params=version, json={"change_plan": invalid})
        self.assertNotIn(PLAN["rationale"], str(error))
        self.assertEqual(self.request("GET"), [project])

        updated = self.request("PATCH", path, params=version, json={"progress": 70})
        self.assertEqual(updated["changePlan"], PLAN)
        self.request("PATCH", path, 409, params=version, json={"change_plan": None})
        revised = {**PLAN, "pulses": [{**PLAN["pulses"][0], "active": 0}], "review": None}
        saved = self.request("PATCH", path, params={"expected_version": updated["version"]},
                             json={"change_plan": revised})
        self.assertGreater(saved["version"], updated["version"])
        self.assertEqual(saved["changePlan"], revised)
        self.assertEqual(self.request("GET"), [saved])

        with self.sessions() as db:
            events = db.query(AuditLog).filter(AuditLog.action.like("project.%")).all()
            self.assertEqual(len(events), 3)
            self.assertTrue(any(event.details.get("fields") == ["change_plan"] for event in events))
            for event in events:
                self.assertLessEqual(set(event.details), {"id", "workspaceId", "title", "fields"})
                self.assertNotIn(PLAN["rationale"], str(event.details))
            self.assertEqual(search_projects(db, project["workspace_id"], PLAN["rationale"]), [])

        headers = {"Authorization": f"Bearer {self.owner['token']}"}
        response = self.client.get("analytics/dashboard", headers=headers)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn(PLAN["rationale"], response.text)
        self.assertEqual(response.json()["costTrend"], [])
        self.assertEqual(response.json()["velocityTrend"], [])
        self.assertEqual(response.json()["healthScore"], 0)
        cleared = self.request("PATCH", path, params={"expected_version": saved["version"]},
                               json={"change_plan": None})
        self.assertIsNone(cleared["changePlan"])
        with self.sessions() as db:
            self.assertEqual(db.query(Project).filter(Project.change_plan.is_(None)).count(), 1)

    def test_missing_or_invalid_version_blocks_changes_and_deletes(self):
        item = self.create("Version requise")
        for params in ({}, {"expected_version": 0}, {"expected_version": "invalid"}):
            for method in ("PATCH", "DELETE"):
                with self.subTest(method=method, params=params):
                    options = {"json": {"progress": 90}} if method == "PATCH" else {}
                    result = self.request(method, "/" + item["id"], 422, params=params, **options)
                    self.assertEqual(result["detail"][0]["loc"], ["query", "expected_version"])
        self.assertEqual(self.request("GET"), [item])
        events = [row["action"] for row in self.request("GET", "/activity") if row["project"] == item["name"]]
        self.assertEqual(events, ["project.created"])

    def test_stale_writes_leave_the_new_version_and_only_one_audit_entry(self):
        item = self.create("Migration", budget_planned=5000, budget_spent=2500, progress=20)
        path = "/" + item["id"]
        params = {"expected_version": item["version"]}
        saved = self.request("PATCH", path, params=params, json={"progress": 65, "budget_spent": 2800})
        self.assertGreater(saved["version"], item["version"])
        self.assertEqual(saved["budgetSpent"], 2800)
        self.request("PATCH", path, 409, params=params, json={"progress": 99})
        self.request("DELETE", path, 409, params=params)
        self.assertEqual(self.request("GET"), [saved])
        audit = self.request("GET", "/activity")
        events = [row for row in audit if row["project"] == "Migration"]
        self.assertCountEqual([row["action"] for row in events], ["project.created", "project.updated"])
        self.assertTrue(all(row["actor"] == "Lea Martin" and row["at"] for row in events))
        self.assertEqual(len(self.request("GET", "/activity", params={"limit": 1})), 1)
        self.request("GET", "/activity", 422, params={"limit": 101})

    def test_dependency_graph_rejects_cycles_and_unlinks_deleted_projects(self):
        first = self.create("Cadrage")
        second = self.create("Pilote", dependencies=[first["id"]])
        third = self.create("Bascule", dependencies=[first["id"], second["id"]])
        path = "/" + first["id"]
        for invalid in ([first["id"]], [third["id"]], ["absent"], [second["id"]] * 2):
            with self.subTest(dependencies=invalid):
                self.request("PATCH", path, 422, params={"expected_version": first["version"]},
                             json={"dependencies": invalid})
        self.request("DELETE", path, 204, params={"expected_version": first["version"]})
        remaining = {row["id"]: row for row in self.request("GET")}
        self.assertEqual(set(remaining), {second["id"], third["id"]})
        self.assertEqual(remaining[second["id"]]["dependencies"], [])
        self.assertEqual(remaining[third["id"]]["dependencies"], [second["id"]])
        for old in (second, third):
            self.assertGreater(remaining[old["id"]]["version"], old["version"])
        with self.sessions() as db:
            entry = db.query(AuditLog).filter_by(action="project.deleted").one()
            self.assertEqual(entry.organization_id, self.owner["organizationId"])
            self.assertEqual(entry.details["workspaceId"], self.owner["workspaceId"])
            self.assertCountEqual(entry.details["unlinked"], remaining.keys())

    def test_onboarding_and_permissions_follow_the_database_role(self):
        self.assertFalse(self.request("GET", "/organization")["onboarded"])
        setup = {
            "name": "Atlas Conseil", "industry": "Finance", "size": "50-100", "departments": ["IT"],
            "tools": ["GitHub"], "cloud": ["Azure"], "methodology": "Scrum", "goals": ["Adoption"],
            "maturityScore": 64,
        }
        self.request("PATCH", "/organization", 422, json={**setup, "maturityScore": 101})
        result = self.request("PATCH", "/organization", json=setup)
        self.assertEqual(result, {**setup, "onboarded": True})
        owner_headers = {"Authorization": f"Bearer {self.owner['token']}"}
        invitation = self.client.post("team/invitations", headers=owner_headers, json={
            "email": "sam@example.com", "role": "viewer",
        })
        self.assertEqual(invitation.status_code, 201, invitation.text)
        member = self.account("sam", invitation.json()["token"])
        self.assertEqual(member["accessRole"], "viewer")
        self.assertEqual(self.request("GET", "/organization", actor=member), result)
        item = self.create("Formation")
        self.assertIsNone(item["changePlan"])
        params = {"expected_version": item["version"]}
        self.request("PATCH", "/" + item["id"], 403, actor=member, params=params, json={"change_plan": PLAN})
        self.assertEqual(self.request("GET", actor=member), [item])
        self.request("POST", expected=403, actor=member, json={"title": "Interdit"})
        self.request("PATCH", "/" + item["id"], 403, actor=member, json={"progress": 20})
        self.request("DELETE", "/" + item["id"], 403, actor=member)
        self.request("DELETE", "/" + item["id"], 403, actor=member, params={"expected_version": 0})
        self.request("GET", "/activity", 403, actor=member)
        self.request("PATCH", "/organization", 403, actor=member, json=setup)
        change = self.client.patch("team/members/" + member["user"]["id"], headers=owner_headers,
                                   json={"role": "editor"})
        self.assertEqual(change.status_code, 200, change.text)
        edited = self.request("PATCH", "/" + item["id"], actor=member, params=params, json={"change_plan": PLAN})
        self.assertEqual(edited["changePlan"], PLAN)
        self.assertEqual(self.request("GET"), [edited])
        self.create("Pilotage", actor=member)
        self.request("GET", "/activity", 403, actor=member)
        audit = self.request("GET", "/activity")
        counts = Counter(entry["action"] for entry in audit)
        self.assertEqual(counts["organization.updated"], 1)
        self.assertEqual(counts["project.created"], 2)
        self.assertTrue(any(row["project"] == "Pilotage" and row["actor"] == "Sam Martin" for row in audit))

    def test_partial_validation_and_server_computed_score(self):
        item = self.create("Audit", start_date="2026-03-01", due_date="2026-05-01",
                           progress=50, risk_score=20, impact_score=40, health_score=99)
        with self.sessions() as db:
            self.assertEqual(db.get(Project, item["id"]).health_score, 56)
        for payload in ({}, {"title": "  "}, {"start_date": "2026-05-02"}, {"progress": 101},
                        {"due_date": "2026-02-30"}, {"risk_score": -1}, {"budget_planned": -1},
                        {"status": "inconnu"}, {"dependencies": None}, {"workspace_id": "un autre espace"}):
            with self.subTest(payload=payload):
                self.request("PATCH", "/" + item["id"], 422, params={"expected_version": item["version"]},
                             json=payload)
        self.assertEqual(self.request("GET"), [item])
