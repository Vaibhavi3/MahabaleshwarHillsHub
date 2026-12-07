"""Verify Firebase Phone Auth ID tokens without a service-account key.

Firebase signs ID tokens with Google's public keys, so checking the
signature, audience (project id), issuer and expiry is enough to trust
the `phone_number` claim - no secret needs to live on this server.
"""
import os
import re
import time

import requests
from jose import jwt

CERTS_URL = "https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com"
_cache = {"certs": None, "expires": 0.0}


class FirebaseTokenError(Exception):
    pass


def project_id() -> str:
    return os.getenv("FIREBASE_PROJECT_ID", "mahabaleshwar-hills-hub")


def _certs() -> dict:
    if _cache["certs"] and time.time() < _cache["expires"]:
        return _cache["certs"]
    resp = requests.get(CERTS_URL, timeout=10)
    resp.raise_for_status()
    max_age = re.search(r"max-age=(\d+)", resp.headers.get("Cache-Control", ""))
    _cache["certs"] = resp.json()
    _cache["expires"] = time.time() + (int(max_age.group(1)) if max_age else 3600)
    return _cache["certs"]


def _decode_firebase_token(id_token: str) -> dict:
    """Verify a Firebase ID token's signature, audience, issuer and expiry
    (shared by phone and Google sign-in, which both issue this same kind of
    token) and return its claims."""
    pid = project_id()
    if not pid:
        raise FirebaseTokenError("Login is not configured on the server")
    try:
        kid = jwt.get_unverified_header(id_token).get("kid")
        cert = _certs().get(kid)
        if not cert:
            raise FirebaseTokenError("Unknown signing key")
        return jwt.decode(
            id_token,
            cert,
            algorithms=["RS256"],
            audience=pid,
            issuer=f"https://securetoken.google.com/{pid}",
            options={"verify_at_hash": False},
        )
    except FirebaseTokenError:
        raise
    except Exception as exc:  # jose raises several error types for bad/expired tokens
        raise FirebaseTokenError("Invalid or expired verification") from exc


def verify_phone_id_token(id_token: str) -> str:
    """Return the verified E.164 phone number (e.g. +919876543210)."""
    claims = _decode_firebase_token(id_token)
    phone = claims.get("phone_number")
    if not claims.get("sub") or not phone:
        raise FirebaseTokenError("Token has no verified phone number")
    return phone


def verify_google_id_token(id_token: str) -> dict:
    """Return the verified Google profile behind a "Continue with Google"
    sign-in: the stable account id, email, display name and photo. Only
    accepts a token Firebase issued for an actual Google sign-in with a
    verified email, so a shopper can never claim someone else's address."""
    claims = _decode_firebase_token(id_token)
    sub = claims.get("sub")
    email = claims.get("email")
    provider = (claims.get("firebase") or {}).get("sign_in_provider")
    if not sub or not email or provider != "google.com":
        raise FirebaseTokenError("Token is not a verified Google sign-in")
    if not claims.get("email_verified"):
        raise FirebaseTokenError("This Google account's email isn't verified")
    return {
        "sub": sub,
        "email": email.strip().lower(),
        "name": (claims.get("name") or "").strip(),
        "picture": claims.get("picture"),
    }


def phone_digits(phone: str) -> str:
    """Last 10 digits, used to match numbers saved as '98765 43210', '+91-9876543210', etc."""
    return re.sub(r"\D", "", phone or "")[-10:]
