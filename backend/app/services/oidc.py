"""Confidential-client OIDC with fixed endpoints, PKCE and browser binding."""

from base64 import urlsafe_b64encode
from dataclasses import dataclass, field
from hashlib import sha256
import hmac
from time import time
from typing import Literal
from urllib.parse import urlencode, urlsplit
from uuid import UUID

from fastapi import HTTPException
import httpx
from jose import jwt
from jose.exceptions import JOSEError

from app.config import get_settings

Provider = Literal["google", "microsoft"]
FLOW_SECONDS = 600


@dataclass(frozen=True)
class Client:
    name: Provider
    client_id: str
    secret: str = field(repr=False)
    redirect_uri: str
    issuer: str
    authorize: str
    token: str
    jwks: str
    tenant: str | None = None


def configured(name: Provider) -> Client | None:
    settings = get_settings()
    base = settings.frontend_url.strip().rstrip("/")
    try:
        origin = urlsplit(base)
    except ValueError:
        return None
    local = not settings.production and origin.hostname in {"localhost", "127.0.0.1", "::1"}
    if not origin.hostname or origin.path or origin.query or origin.fragment or origin.username or origin.password:
        return None
    if origin.scheme != "https" and not (local and origin.scheme == "http"):
        return None

    callback = f"{base}/api/oauth/{name}/callback"
    if name == "google" and settings.google_client_id.strip() and settings.google_client_secret.strip():
        return Client(
            name, settings.google_client_id.strip(), settings.google_client_secret, callback,
            "https://accounts.google.com", "https://accounts.google.com/o/oauth2/v2/auth",
            "https://oauth2.googleapis.com/token", "https://www.googleapis.com/oauth2/v3/certs",
        )
    if name == "microsoft" and settings.microsoft_client_id.strip() and settings.microsoft_client_secret.strip():
        try:
            tenant = str(UUID(settings.microsoft_tenant_id.strip()))
        except ValueError:
            return None
        authority = f"https://login.microsoftonline.com/{tenant}"
        return Client(
            name, settings.microsoft_client_id.strip(), settings.microsoft_client_secret, callback,
            f"{authority}/v2.0", f"{authority}/oauth2/v2.0/authorize", f"{authority}/oauth2/v2.0/token",
            f"{authority}/discovery/v2.0/keys", tenant,
        )
    return None


def _b64(data: bytes) -> str:
    return urlsafe_b64encode(data).decode("ascii").rstrip("=")


def _derive(client: Client, state: str, purpose: str) -> str:
    # Each random state is stored as a digest only. Replicas derive distinct
    # nonce and PKCE values using the same private server key.
    data = f"4chgm-oidc|{purpose}|{client.issuer}|{client.client_id}|{state}".encode()
    return _b64(hmac.new(get_settings().jwt_secret.encode(), data, sha256).digest())


def authorization_url(client: Client, state: str) -> str:
    verifier = _derive(client, state, "pkce")
    query = urlencode({
        "client_id": client.client_id,
        "redirect_uri": client.redirect_uri,
        "response_type": "code",
        "scope": "openid",
        "prompt": "select_account",
        "state": state,
        "nonce": _derive(client, state, "nonce"),
        "code_challenge": _b64(sha256(verifier.encode()).digest()),
        "code_challenge_method": "S256",
    })
    return f"{client.authorize}?{query}"


def _verify(client: Client, tokens: dict, keys: list, state: str) -> str:
    id_token = tokens["id_token"]
    header = jwt.get_unverified_header(id_token)
    kid = header.get("kid")
    if not isinstance(kid, str) or not kid or header.get("alg") != "RS256":
        raise ValueError("header")
    matching = [
        key for key in keys if key.get("kid") == kid and key.get("kty") == "RSA"
        and key.get("use", "sig") == "sig" and key.get("alg", "RS256") == "RS256"
    ]
    if len(matching) != 1:
        raise ValueError("key")
    claims = jwt.decode(
        id_token, matching[0], algorithms=["RS256"], audience=client.client_id,
        issuer=client.issuer, access_token=tokens.get("access_token"),
        options={
            "require_exp": True, "require_iat": True, "require_iss": True,
            "require_aud": True, "require_sub": True,
        },
    )
    if claims["aud"] not in (client.client_id, [client.client_id]) or claims.get("azp", client.client_id) != client.client_id:
        raise ValueError("audience")
    now = time()
    if not now - FLOW_SECONDS - 60 <= int(claims["iat"]) <= now + 60 or int(claims["exp"]) <= now:
        raise ValueError("time")
    if not hmac.compare_digest(claims["nonce"], _derive(client, state, "nonce")):
        raise ValueError("nonce")
    if client.tenant and claims.get("tid") != client.tenant:
        raise ValueError("tenant")
    subject = claims["sub"]
    if not subject.strip() or len(subject) > 255:
        raise ValueError("subject")
    return subject


def _http() -> httpx.Client:
    return httpx.Client(timeout=8, follow_redirects=False)


def exchange(client: Client, code: str, state: str) -> str:
    """Only the verified (issuer, subject) identity is needed. No provider tokens are stored."""
    try:
        with _http() as http:
            response = http.post(client.token, data={
                "grant_type": "authorization_code",
                "code": code,
                "client_id": client.client_id,
                "client_secret": client.secret,
                "redirect_uri": client.redirect_uri,
                "code_verifier": _derive(client, state, "pkce"),
            })
            if response.status_code in {400, 401, 403}:
                raise HTTPException(400, "Autorisation refusée ou expirée.")
            response.raise_for_status()
            keys = http.get(client.jwks)
            keys.raise_for_status()
            return _verify(client, response.json(), keys.json()["keys"], state)
    except httpx.HTTPError:
        raise HTTPException(502, "Fournisseur de connexion indisponible.") from None
    except (JOSEError, ValueError, TypeError, KeyError, AttributeError, OverflowError):
        raise HTTPException(400, "L’identité reçue n’a pas pu être vérifiée.") from None
