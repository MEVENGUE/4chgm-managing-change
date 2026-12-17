"""OIDC flows with a disposable signing key and a strictly local mock provider."""

from base64 import urlsafe_b64encode
from datetime import datetime, timedelta, timezone
from hashlib import sha256
from time import time
from unittest import TestCase
from unittest.mock import patch
from urllib.parse import parse_qsl, urlsplit

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient
import httpx
from jose import jwt
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.config import get_settings
from app.core.security import token_digest
from app.database import Base, get_db
from app.main import app
from app.models import AuditLog, OIDCFlow, OIDCIdentity, User
from app.services import oidc


def _b64(value: bytes) -> str:
    return urlsafe_b64encode(value).decode().rstrip("=")


class OIDCTests(TestCase):
    @classmethod
    def setUpClass(cls):
        key = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        cls.signing_key = key.private_bytes(
            serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()
        )
        numbers = key.public_key().public_numbers()
        cls.jwk = {
            "kid": "mock-key", "kty": "RSA", "alg": "RS256", "use": "sig",
            "n": _b64(numbers.n.to_bytes(256, "big")), "e": _b64(numbers.e.to_bytes(3, "big")),
        }

    def setUp(self):
        engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
        self.addCleanup(engine.dispose)
        Base.metadata.create_all(engine)
        self.sessions = sessionmaker(bind=engine, autoflush=False)

        def session():
            with self.sessions() as db:
                yield db

        self.enterContext(patch.dict(app.dependency_overrides, {get_db: session}))
        self.settings = get_settings()
        self.enterContext(patch.multiple(
            self.settings, google_client_id="google-id", google_client_secret="google-test",
            microsoft_client_id="microsoft-id", microsoft_client_secret="microsoft-test",
            microsoft_tenant_id="52194278-ed21-4f20-bc39-6c77e4fda213", frontend_url="https://app.example.org",
        ))
        self.http = self.enterContext(patch.object(
            oidc, "_http", side_effect=lambda: httpx.Client(transport=httpx.MockTransport(self.provider))
        ))
        self.client = TestClient(app, base_url="https://testserver/api/v1/")
        self.addCleanup(self.client.close)
        self.password = "a temporary test password"
        self.owner = self.register("marie@example.org")
        self.headers = {"Authorization": f"Bearer {self.owner['token']}"}
        self.overrides = {}
        self.kid = self.jwk["kid"]
        self.tamper = False

    def register(self, email):
        result = self.client.post("auth/register", json={
            "firstName": "Marie", "lastName": "Curie", "company": "Laboratoire",
            "role": "owner", "email": email, "password": self.password,
        })
        self.assertEqual(result.status_code, 200, result.text)
        return result.json()

    def provider(self, request):
        if request.method == "GET":
            self.assertEqual(str(request.url), self.config.jwks)
            return httpx.Response(200, json={"keys": [self.jwk]})
        self.assertEqual(str(request.url), self.config.token)
        fields = dict(parse_qsl(request.content.decode()))
        self.assertEqual(fields["code"], "test-code")
        self.assertEqual(fields["grant_type"], "authorization_code")
        self.assertEqual(fields["client_secret"], self.config.secret)
        self.assertEqual(fields["redirect_uri"], self.config.redirect_uri)
        self.assertEqual(_b64(sha256(fields["code_verifier"].encode()).digest()), self.query["code_challenge"])
        now = int(time())
        claims = {
            "sub": "external-user", "iss": self.config.issuer, "aud": self.config.client_id,
            "iat": now, "exp": now + 300, "nonce": self.query["nonce"],
            "email": self.owner["user"]["email"], "email_verified": True,
        }
        if self.config.tenant:
            claims["tid"] = self.config.tenant
        token = jwt.encode({**claims, **self.overrides}, self.signing_key, algorithm="RS256", headers={"kid": self.kid})
        if self.tamper:
            data, signature = token.rsplit(".", 1)
            token = f"{data}.{'B' if signature[0] == 'A' else 'A'}{signature[1:]}"
        return httpx.Response(200, json={"id_token": token})

    def start(self, mode="login", provider="google", headers=None):
        self.config = oidc.configured(provider)
        payload = {"mode": mode, "remember": True}
        if mode == "link":
            payload["currentPassword"] = self.password
        response = self.client.post(
            f"auth/oauth/{provider}/start", json=payload, headers=headers or self.headers,
        )
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.headers["cache-control"], "no-store")
        result = response.json()
        self.assertEqual(result["expiresIn"], 600)
        self.assertNotIn(result["browserToken"], result["authorizationUrl"])
        self.assertNotIn(self.config.secret, result["authorizationUrl"])
        self.assertEqual(result["authorizationUrl"].split("?")[0], self.config.authorize)
        self.query = dict(parse_qsl(urlsplit(result["authorizationUrl"]).query))
        self.assertEqual(self.query["code_challenge_method"], "S256")
        self.assertEqual(self.query["scope"], "openid")
        self.assertEqual(self.query["redirect_uri"], f"https://app.example.org/api/oauth/{provider}/callback")
        self.assertNotEqual(self.query["nonce"], self.query["state"])
        self.callback = {"code": "test-code", "state": self.query["state"], "browserToken": result["browserToken"]}

    def finish(self, headers=None, provider=None, **changes):
        return self.client.post(
            f"auth/oauth/{provider or self.config.name}/complete",
            json={**self.callback, **changes}, headers=headers,
        )

    def test_disabled_or_incomplete_configuration(self):
        self.settings.google_client_secret = ""
        self.settings.microsoft_tenant_id = "common"
        self.assertEqual(self.client.get("auth/oauth/providers").json(), {"google": False, "microsoft": False})
        for name in ("google", "microsoft"):
            result = self.client.post(f"auth/oauth/{name}/start", json={"mode": "login"})
            self.assertEqual(result.status_code, 503)
        self.settings.google_client_secret = "mock"
        self.settings.frontend_url = "http://app.example.org"
        self.assertIsNone(oidc.configured("google"))
        self.http.assert_not_called()

    def test_explicit_link_only_and_session_revocation(self):
        self.assertEqual(self.client.get("auth/oauth/links").status_code, 401)
        self.start()
        self.assertEqual(self.finish().status_code, 403)  # Matching verified email does not bind an account.
        with self.sessions() as db:
            self.assertEqual(db.query(User).count(), 1)
            self.assertEqual(db.query(OIDCIdentity).count(), 0)
        self.start("link")
        self.assertEqual(self.finish(self.headers).json(), {"linked": True, "provider": "google"})
        self.assertEqual(self.client.get("auth/oauth/links", headers=self.headers).json(),
                         {"google": True, "microsoft": False})
        self.start()
        login = self.finish()
        self.assertEqual(login.status_code, 200, login.text)
        self.assertEqual(login.json()["workspaceId"], self.owner["workspaceId"])
        refresh = {"refreshToken": login.json()["refreshToken"]}
        session = self.client.post("auth/refresh", json=refresh).json()
        headers = {"Authorization": f"Bearer {session['token']}"}
        self.assertEqual(self.client.get("auth/me", headers=headers).json()["id"], self.owner["user"]["id"])
        for password, status in (("invalid", 403), (self.password, 204)):
            result = self.client.request(
                "DELETE", "auth/oauth/google/link", headers=self.headers, json={"currentPassword": password},
            )
            self.assertEqual(result.status_code, status, result.text)
        self.assertEqual(self.client.get("auth/me", headers=headers).status_code, 401)
        self.assertEqual(self.client.post("auth/refresh", json=refresh).status_code, 401)
        self.assertEqual(self.client.get("auth/me", headers=self.headers).status_code, 200)
        with self.sessions() as db:
            logs = db.query(AuditLog).filter(AuditLog.action.like("oauth.%")).all()
            self.assertCountEqual([row.action for row in logs], ["oauth.link", "oauth.login", "oauth.unlink"])
            self.assertTrue(all(row.details == {"provider": "google"} for row in logs))

    def test_binds_browser_provider_session_expiry_and_single_use(self):
        endpoint = "auth/oauth/google/start"
        self.assertEqual(self.client.post(endpoint, json={"mode": "link"}).status_code, 401)
        for data in ({}, {"currentPassword": "wrong"}):
            result = self.client.post(endpoint, headers=self.headers, json={"mode": "link", **data})
            self.assertEqual(result.status_code, 403)
        self.start("link")
        with self.sessions() as db:
            flow = db.query(OIDCFlow).one()
            self.assertEqual(flow.state_digest, token_digest(self.callback["state"]))
            self.assertEqual(flow.browser_digest, token_digest(self.callback["browserToken"]))
        self.assertEqual(self.finish(self.headers, provider="microsoft").status_code, 400)
        self.assertEqual(self.finish(self.headers, browserToken="a" * 43).status_code, 400)
        self.assertEqual(self.finish(self.headers, state="b" * 43).status_code, 400)
        other = self.register("other@example.org")
        self.assertEqual(self.finish({"Authorization": f"Bearer {other['token']}"}).status_code, 403)
        self.assertEqual(self.finish(self.headers).status_code, 400)
        self.start()
        with self.sessions() as db:
            db.query(OIDCFlow).one().expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
            db.commit()
        self.assertEqual(self.finish().status_code, 400)
        self.http.assert_not_called()

    def test_microsoft_tenant_and_identity_uniqueness(self):
        self.start("link", "microsoft")
        self.overrides = {"tid": "different"}
        self.assertEqual(self.finish(self.headers).status_code, 400)
        self.overrides = {}
        self.start("link", "microsoft")
        self.assertEqual(self.finish(self.headers).status_code, 200)
        self.assertEqual(self.finish(self.headers).status_code, 400)
        other = self.register("other@example.org")
        headers = {"Authorization": f"Bearer {other['token']}"}
        self.start("link", "microsoft", headers)
        self.assertEqual(self.finish(headers).status_code, 409)
        self.start("login", "microsoft")
        self.assertEqual(self.finish().json()["user"]["id"], self.owner["user"]["id"])
        self.start("login", "google")
        self.assertEqual(self.finish().status_code, 403)

    def test_validates_signed_claims_before_linking(self):
        for key, value in (
            ("nonce", "invalid"), ("iss", "https://other.example.org"), ("aud", "other"),
            ("azp", "other"), ("exp", 0), ("iat", int(time()) + 600), ("sub", ""),
        ):
            with self.subTest(key=key):
                self.start()
                self.overrides = {key: value}
                self.assertEqual(self.finish().status_code, 400)
        self.overrides = {}
        self.tamper = True
        self.start("link")
        self.assertEqual(self.finish(self.headers).status_code, 400)
        self.tamper = False
        self.kid = "untrusted-key"
        self.start("link")
        self.assertEqual(self.finish(self.headers).status_code, 400)
        with self.sessions() as db:
            self.assertEqual(db.query(OIDCIdentity).count(), 0)

    def test_upstream_errors_are_generic_and_consume_state(self):
        self.start()
        self.http.side_effect = httpx.ConnectError("sensitive provider diagnostics")
        result = self.finish()
        self.assertEqual(result.status_code, 502)
        self.assertNotIn("sensitive", result.text)
        self.assertEqual(self.finish().status_code, 400)
