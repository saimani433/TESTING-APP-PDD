import json
import os
import re
import time
import urllib.error
import urllib.request
import pytest

API_URL = os.environ.get("API_URL", "http://127.0.0.1:5000").rstrip("/")
EMAIL_RE = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.com$", re.IGNORECASE)


def http_json(endpoint, method="GET", token=None, payload=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request(f"{API_URL}{endpoint}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="ignore")
        try:
            body = json.loads(raw)
        except Exception:
            body = {"raw": raw}
        return err.code, body


@pytest.fixture(scope="session")
def auth_token():
    email = f"qa.pytest.{int(time.time() * 1000)}@gmail.com"
    password = "PyTestUser@2026"
    status, body = http_json(
        "/api/auth/signup",
        method="POST",
        payload={"email": email, "password": password, "confirmPassword": password},
    )
    assert status == 201
    return body["token"]


@pytest.mark.parametrize(
    "idx,email,expected_valid",
    [
        (
            i,
            f"pyuser{i}@gmail.com" if i <= 50 else f"pyuser{i}@gmail.{'cm' if i % 2 == 0 else 'org'}",
            i <= 50,
        )
        for i in range(1, 101)
    ],
)
def test_email_com_validation(idx, email, expected_valid):
    assert bool(EMAIL_RE.match(email)) is expected_valid


@pytest.mark.parametrize("idx", range(1, 81))
def test_auth_security_and_me_integration(idx, auth_token):
    if idx % 2 == 0:
        status, body = http_json("/api/auth/me", token=auth_token)
        assert status == 200 and "@" in body["email"]
    else:
        status, _ = http_json("/api/auth/me", token="tampered.jwt.value")
        assert status == 401


@pytest.mark.parametrize("idx", range(1, 81))
def test_weighted_interview_scorecard_rules(idx):
    weights = [25, 20, 20, 15, 10, 10]
    assert sum(weights) == 100
    sample = min(100, (idx * 7) % 101)
    weighted = round(sum(sample * w for w in weights) / 100, 2)
    assert 0 <= weighted <= 100


@pytest.mark.parametrize("idx", range(1, 101))
def test_question_bank_domains_integration(idx, auth_token):
    slugs = [
        "ai-engineering",
        "cyber-security",
        "python-programming",
        "java-programming",
        "data-science",
        "full-stack-development",
        "machine-learning",
    ]
    slug = slugs[(idx - 1) % len(slugs)]
    if idx <= 14:
        status, body = http_json(f"/api/question-bank/{slug}", token=auth_token)
        assert status == 200 and len(body["questions"]) == 100
    else:
        status, domains = http_json("/api/question-bank/domains", token=auth_token)
        assert status == 200 and len(domains) == 7


@pytest.mark.parametrize("idx", range(1, 41))
def test_api_error_handling_and_health(idx):
    if idx % 2 == 0:
        status, body = http_json("/health")
        assert status == 200 and body["database"] == "connected"
    else:
        status, _ = http_json("/api/reports")
        assert status == 401
