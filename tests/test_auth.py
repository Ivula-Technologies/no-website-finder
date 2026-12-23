import sys
from pathlib import Path

import pytest
from flask import Flask

sys.path.insert(0, str(Path(__file__).parents[1]))
import auth

GOOD = "correct horse battery"


def client(password, hosted):
    app = Flask(__name__)
    auth.init(app, password, hosted)
    app.add_url_rule("/", "home", lambda: "secret")
    app.add_url_rule("/api/x", "x", lambda: "secret")
    app.add_url_rule("/download/<f>", "d", lambda f: "secret")
    return app.test_client()


def test_local_needs_no_login():
    assert client("", False).get("/").data == b"secret"


@pytest.mark.parametrize("password", ["", "short"])
def test_hosted_without_a_strong_password_is_locked(password):
    c = client(password, True)
    for path in ("/", "/login", "/api/x", "/download/a", "/static/index.html"):
        assert c.get(path).status_code == 503
    assert c.post("/login", data={"password": password}).status_code == 503


def test_login(monkeypatch):
    monkeypatch.setattr(auth.time, "sleep", lambda s: None)
    c = client(GOOD, True)
    assert c.get("/").location == c.get("/download/a").location == c.get("/static/a").location == "/login"
    assert c.get("/api/x").status_code == 401
    assert c.post("/login", data={"password": "nope"}).status_code == 401
    assert c.get("/api/x").status_code == 401
    r = c.post("/login", data={"password": GOOD}, base_url="https://localhost")
    assert "Secure" in r.headers["Set-Cookie"] and "HttpOnly" in r.headers["Set-Cookie"]
    page = c.get("/", base_url="https://localhost")
    assert page.data == b"secret" and "noindex" in page.headers["X-Robots-Tag"]
