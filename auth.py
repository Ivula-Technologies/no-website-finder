"""Password wall for the hosted copy. On your own computer there is no login.

Set APP_PASSWORD (12+ characters) wherever the app is hosted. A hosted copy without
one refuses every request, so it can never be public by accident.
"""
import hashlib
import hmac
import os
import time
from datetime import timedelta

from flask import jsonify, redirect, request, session

MIN_LENGTH = 12
PAGE = """<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Sign in</title>
<style>body{font:16px/1.5 system-ui,sans-serif;background:#f5f6f3;color:#1b2420;display:grid;place-items:center;min-height:100vh;margin:0}
form{background:#fff;border:1px solid #d9dfda;border-radius:10px;padding:28px;display:grid;gap:14px;width:min(340px,90vw)}
h1{font-size:22px;margin:0}label{display:grid;gap:5px;font-weight:600;font-size:14px}p{margin:0;color:#a3341f}
input,button{font:inherit;padding:10px 12px;border-radius:7px;border:1px solid #d9dfda;min-height:44px}
button{background:#1f4d3a;color:#fff;font-weight:600;cursor:pointer}</style>
<form method="post"><h1>Sign in</h1><!--error-->
<label>Password<input type="password" name="password" autocomplete="current-password" required autofocus></label>
<button>Sign in</button></form></html>"""


def init(app, password=None, hosted=None):
    password = os.environ.get("APP_PASSWORD", "") if password is None else password
    hosted = bool(os.environ.get("VERCEL") or os.environ.get("HOSTED")) if hosted is None else hosted
    # Derived from the password, so changing it signs everyone out.
    app.secret_key = hashlib.scrypt(password.encode(), salt=b"no-website-finder", n=2**14, r=8, p=1)
    app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Lax",
                      SESSION_COOKIE_SECURE=hosted, PERMANENT_SESSION_LIFETIME=timedelta(days=14))

    @app.before_request
    def guard():
        if not password and not hosted:
            return None
        if len(password) < MIN_LENGTH:
            return f"Locked: set APP_PASSWORD to at least {MIN_LENGTH} characters.", 503
        if request.path == "/login" or session.get("ok"):
            return None
        if request.path.startswith("/api/"):
            return jsonify(error="You have been signed out. Reload the page to sign in."), 401
        return redirect("/login")

    @app.route("/login", methods=["GET", "POST"])
    def login():
        if request.method == "GET":
            return PAGE
        if hmac.compare_digest(request.form.get("password", "").encode(), password.encode()):
            session.permanent = True
            session["ok"] = True
            return redirect("/")
        time.sleep(1)  # slow down guessing
        return PAGE.replace("<!--error-->", "<p role='alert'>Wrong password.</p>"), 401

    @app.after_request
    def private(response):
        response.headers["X-Robots-Tag"] = "noindex, nofollow"
        response.headers["Cache-Control"] = "private, no-store"
        response.headers["X-Frame-Options"] = "DENY"
        return response
