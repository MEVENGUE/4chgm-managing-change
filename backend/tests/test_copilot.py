"""Copilot API integration tests with isolated SQLite and no external calls."""

import json
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.database import Base, get_db
from app.main import app
from app.models import CopilotMessage, CopilotThread
from app.services.knowledge_engine import RetrievalHit


class CopilotTests(TestCase):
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

        # The streaming endpoint persists the final message in its own session.
        self.enterContext(patch("app.database.SessionLocal", self.sessions))
        self.answer = self.enterContext(patch(
            "app.api.v1.copilot.rag_answer", return_value={"content": "Compte rendu", "mock": True},
        ))
        self.stream = self.enterContext(patch(
            "app.api.v1.copilot.rag_stream", return_value=["Point ", "mensuel"],
        ))
        self.retrieve = self.enterContext(patch("app.api.v1.copilot.hybrid_retrieve", return_value=[]))
        self.owner = self.account("lea")

    def account(self, name, role=None):
        email = f"{name}@example.com"
        data = {"email": email, "password": "a temporary test passphrase", "firstName": name, "lastName": "Martin"}
        if role:
            invitation = self.client.post("team/invitations", headers=self.owner, json={"email": email, "role": role})
            self.assertEqual(invitation.status_code, 201, invitation.text)
            data["invitationToken"] = invitation.json()["token"]
        response = self.client.post("auth/register", json=data)
        self.assertEqual(response.status_code, 200, response.text)
        return {"Authorization": "Bearer " + response.json()["token"]}

    def history(self, actor):
        response = self.client.get("copilot/threads", headers=actor)
        self.assertEqual(response.status_code, 200, response.text)
        return response.json()

    def test_preferred_language_uses_a_closed_list_without_changing_the_prompt(self):
        from app.services.ai_copilot import system_prompt

        payload = {"prompt": "Analyse", "consentAccepted": True}
        for code, language in (
            ("fr", "French"), ("en", "English"), ("de", "German"),
            ("ja", "Japanese"), ("ru", "Russian"), ("zh", "Simplified Chinese"),
        ):
            with self.subTest(locale=code):
                result = self.client.post("copilot/chat", headers=self.owner,
                    json={**payload, "context": {"locale": code}})
                self.assertEqual(result.status_code, 200, result.text)
                self.assertEqual(self.answer.call_args.args[2], "Analyse")
                self.assertIn(f"Respond in {language}", system_prompt(self.answer.call_args.args[3]))
        invalid = self.client.post("copilot/chat", headers=self.owner,
            json={**payload, "context": {"locale": "not-a-locale"}})
        self.assertEqual(invalid.status_code, 422)

    def test_explicit_consent_required_before_reading_or_writing(self):
        requests = {
            "chat": {"prompt": "Analyser", "attachments": [{"title": "Budget", "content": "Interne"}]},
            "chat/document": {"title": "Synthèse", "content": "Document confidentiel"},
            "chat/stream": {"prompt": "Expliquer le plan"},
        }
        for path, body in requests.items():
            for consent, status in (
                ({}, 403), ({"consentAccepted": False}, 403),
                ({"consentAccepted": "true"}, 422), ({"consentAccepted": 1}, 422),
            ):
                with self.subTest(path=path, consent=consent):
                    response = self.client.post("copilot/" + path, headers=self.owner, json={**body, **consent})
                    self.assertEqual(response.status_code, status, response.text)
        self.answer.assert_not_called()
        self.stream.assert_not_called()
        self.retrieve.assert_not_called()
        with self.sessions() as db:
            self.assertEqual(db.query(CopilotThread).count(), 0)
            self.assertEqual(db.query(CopilotMessage).count(), 0)

    def test_viewers_cannot_submit_prompts_even_with_consent(self):
        viewer = self.account("sam", "viewer")
        self.assertEqual(self.client.get("copilot/threads").status_code, 401)
        self.assertEqual(self.history(viewer), [])
        for path, payload in (
            ("chat", {"prompt": "Plan"}),
            ("chat/document", {"title": "Rapport", "content": "Données internes"}),
            ("chat/stream", {"prompt": "Plan"}),
        ):
            with self.subTest(path=path):
                res = self.client.post(
                    "copilot/" + path, headers=viewer, json={**payload, "consentAccepted": True},
                )
                self.assertEqual(res.status_code, 403, res.text)
        self.answer.assert_not_called()
        self.stream.assert_not_called()
        self.retrieve.assert_not_called()

    def test_messages_stay_private_across_accounts_and_organizations(self):
        editor = self.account("marie", "editor")
        outsider = self.account("alex")
        res = self.client.post("copilot/chat", headers=self.owner, json={
            "prompt": "Plan confidentiel", "consentAccepted": True,
        })
        self.assertEqual(res.status_code, 200, res.text)
        thread_id = res.json()["threadId"]
        path = f"copilot/threads/{thread_id}"
        original = self.history(self.owner)
        self.assertEqual(original[0]["messages"][0]["content"], "Plan confidentiel")
        for actor in (editor, outsider):
            self.assertEqual(self.history(actor), [])
            self.assertEqual(self.client.delete(path, headers=actor).status_code, 404)
            for endpoint, body in (
                ("chat", {"prompt": "Ma question"}),
                ("chat/stream", {"prompt": "Ma question"}),
                ("chat/document", {"title": "Plan", "content": "Notes"}),
            ):
                with self.subTest(endpoint=endpoint):
                    attempted = self.client.post("copilot/" + endpoint, headers=actor, json={
                        **body, "threadId": thread_id, "consentAccepted": True,
                    })
                    self.assertEqual(attempted.status_code, 404, attempted.text)
                    self.assertNotIn("Plan confidentiel", attempted.text)
            self.assertEqual(self.history(actor), [])
            self.assertEqual(self.history(self.owner), original)
        self.answer.assert_called_once()
        self.stream.assert_not_called()
        self.retrieve.assert_not_called()
        self.assertEqual(self.client.delete(path, headers=self.owner).status_code, 204)
        self.assertEqual(self.history(self.owner), [])
        self.assertEqual(self.client.delete(path, headers=self.owner).status_code, 404)
        stale = self.client.post("copilot/chat", headers=self.owner, json={
            "threadId": thread_id, "prompt": "Après suppression", "consentAccepted": True,
        })
        self.assertEqual(stale.status_code, 404, stale.text)
        self.assertEqual(self.history(self.owner), [])
        with self.sessions() as db:
            self.assertIsNone(db.get(CopilotThread, thread_id))
            self.assertEqual(db.query(CopilotMessage).filter_by(thread_id=thread_id).count(), 0)

    def test_stream_appends_to_own_document_thread_without_copying_document_body(self):
        response = self.client.post("copilot/chat/document", headers=self.owner, json={
            "title": "Budget", "content": "Texte non recopié dans le fil", "consentAccepted": True,
        })
        self.assertEqual(response.status_code, 200, response.text)
        thread_id = response.json()["threadId"]
        self.retrieve.return_value = [RetrievalHit("q1", "Budget", "Phase 1", 0.8, "document")]
        result = self.client.post("copilot/chat/stream", headers=self.owner, json={
            "prompt": "Détail du mois", "threadId": thread_id, "consentAccepted": True,
        })
        self.assertEqual(result.status_code, 200, result.text)
        self.assertTrue(result.headers["content-type"].startswith("text/event-stream"))
        events = [json.loads(line[6:]) for line in result.text.splitlines() if line.startswith("data: ")]
        self.assertEqual([event["type"] for event in events], ["token", "token", "done"])
        self.assertEqual(events[-1]["threadId"], thread_id)
        self.retrieve.assert_called_once()
        self.assertIs(self.stream.call_args.args[0], self.retrieve.return_value)
        self.assertEqual(events[-1]["citations"][0]["sourceId"], "q1")
        threads = self.history(self.owner)
        self.assertEqual(len(threads), 1)
        messages = threads[0]["messages"]
        self.assertEqual([m["role"] for m in messages], ["user", "assistant", "user", "assistant"])
        self.assertNotIn("Texte non recopié", str(messages))
        self.assertEqual(messages[-1]["content"], "Point mensuel")
        self.assertEqual(messages[-1]["id"], events[-1]["messageId"])
