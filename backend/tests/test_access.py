"""Run with python -m unittest discover -s tests from backend/."""

from datetime import datetime, timedelta, timezone
from unittest import TestCase
from unittest.mock import patch

from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import get_settings
from app.database import Base, get_db
from app.main import app
from app.models import Invitation, PasswordReset


class AccessTests(TestCase):
    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.sessions = sessionmaker(bind=engine, autoflush=False)

        def session():
            with self.sessions() as db:
                yield db

        previous = app.dependency_overrides.copy()
        self.addCleanup(setattr, app, "dependency_overrides", previous)
        app.dependency_overrides[get_db] = session
        self.client = TestClient(app, base_url="https://testserver/api/v1/")
        self.addCleanup(self.client.close)
        self.original = "a very long temporary password"
        self.owner = self.register("lead@example.com")

    def register(self, email, invite=None):
        data = {
            "firstName": "Marie", "lastName": "Curie", "company": "Laboratoire",
            "role": "owner", "email": email, "password": self.original, "invitationToken": invite,
        }
        result = self.client.post("auth/register", json=data)
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()

    @staticmethod
    def headers(session):
        return {"Authorization": f"Bearer {session['token']}"}

    def invite(self, email):
        response = self.client.post(
            "team/invitations", json={"email": email, "role": "viewer"}, headers=self.headers(self.owner)
        )
        self.assertEqual(response.status_code, 201, response.text)
        return response.json()["token"]

    def test_owner_viewer_isolation_and_revocation(self):
        guest = "guest@example.com"
        token = self.invite(guest)
        with self.sessions() as db:
            self.assertNotEqual(db.query(Invitation).one().digest, token)
        member = self.register(guest, token)
        self.assertEqual(member["workspaceId"], self.owner["workspaceId"])
        self.assertEqual(member["user"]["accessRole"], "viewer")
        headers = self.headers(member)
        self.assertEqual(self.client.post("team/invitations", headers=headers, json={
            "email": "other@example.com", "role": "editor",
        }).status_code, 403)
        self.assertEqual(self.client.patch("auth/me", headers=headers, json={"accessRole": "owner"}).status_code, 422)
        self.assertEqual(self.client.patch("auth/me", headers=headers, json={
            "role": "owner", "firstName": "Marie Anne",
        }).json()["accessRole"], "viewer")
        self.assertEqual(self.client.post("documents/x/parse", headers=headers).status_code, 403)
        owner_headers = self.headers(self.owner)
        endpoint = "team/members/" + member["user"]["id"]
        outsider = self.register("external@example.com")
        self.assertNotEqual(outsider["workspaceId"], member["workspaceId"])
        self.assertEqual(self.client.delete(endpoint, headers=self.headers(outsider)).status_code, 404)
        self.assertEqual(self.client.patch(endpoint, headers=owner_headers, json={"role": "editor"}).status_code, 200)
        self.assertEqual(self.client.get("auth/me", headers=headers).json()["accessRole"], "editor")
        self.assertEqual(self.client.delete(endpoint, headers=owner_headers).status_code, 204)
        self.assertEqual(self.client.get("auth/me", headers=headers).status_code, 401)
        self.assertEqual(self.client.patch(endpoint, headers=owner_headers, json={
            "role": "viewer", "active": True,
        }).status_code, 200)
        self.assertEqual(self.client.post("auth/refresh", json={"refreshToken": member["refreshToken"]}).status_code, 401)
        login = self.client.post("auth/login", json={"email": guest, "password": self.original})
        self.assertEqual(login.json()["accessRole"], "viewer")

    def test_invitation_expiry_and_email_binding(self):
        token = self.invite("invited@example.com")
        data = {"firstName": "A", "lastName": "B", "email": "different@example.com",
                "password": self.original, "invitationToken": token}
        self.assertEqual(self.client.post("auth/register", json=data).status_code, 400)
        with self.sessions() as db:
            invite = db.query(Invitation).one()
            invite.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
            db.commit()
        data["email"] = "invited@example.com"
        self.assertEqual(self.client.post("auth/register", json=data).status_code, 400)

    def test_recovery_is_single_use_and_invalidates_sessions(self):
        settings = get_settings()
        with (
            patch.object(settings, "smtp_host", "mail.example.com"),
            patch.object(settings, "smtp_from", "contact@example.com"),
            patch.object(settings, "frontend_url", "https://example.com"),
            patch("app.services.recovery.SessionLocal", self.sessions),
            patch("app.services.recovery._send") as send,
        ):
            for email in ("unknown@example.com", "lead@example.com", "lead@example.com"):
                res = self.client.post("auth/forgot-password", json={"email": email})
                self.assertEqual(res.status_code, 202)
                self.assertEqual(res.json(), {"accepted": True})
            send.assert_called_once()
            token = send.call_args.args[1]
        with self.sessions() as db:
            self.assertNotEqual(db.query(PasswordReset).one().digest, token)
        payload = {"token": token, "password": "a new confidential phrase"}
        self.assertEqual(self.client.post("auth/reset-password", json=payload).status_code, 200)
        self.assertEqual(self.client.post("auth/reset-password", json=payload).status_code, 400)
        self.assertEqual(self.client.get("auth/me", headers=self.headers(self.owner)).status_code, 401)
        response = self.client.post("auth/refresh", json={"refreshToken": self.owner["refreshToken"]})
        self.assertEqual(response.status_code, 401)
        login = self.client.post("auth/login", json={"email": "lead@example.com", "password": payload["password"]})
        self.assertEqual(login.status_code, 200)

    def test_password_change_invalidates_old_tokens_and_hides_input(self):
        headers = self.headers(self.owner)
        payload = {"currentPassword": self.original, "password": "P9-qHX"}
        bad = self.client.post("auth/change-password", headers=headers, json=payload)
        self.assertEqual(bad.status_code, 422)
        self.assertNotIn("P9-qHX", bad.text)
        self.assertNotIn(self.original, bad.text)
        payload["password"] = "another valid long passphrase"
        self.assertEqual(self.client.post("auth/change-password", headers=headers, json=payload).status_code, 200)
        self.assertEqual(self.client.get("auth/me", headers=headers).status_code, 401)
