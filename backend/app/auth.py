"""Simple account system: SQLite + PBKDF2 password hashing + bearer tokens.

Uses only the Python standard library (no extra packages to install).
Users are stored in backend/users.db (created automatically).
"""

import hashlib
import hmac
import re
import secrets
import sqlite3
import time
from pathlib import Path

DB_PATH = Path(__file__).resolve().parent.parent / "users.db"
TOKEN_TTL = 60 * 60 * 24 * 14  # 14 days
EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _db():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    con.execute(
        "CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, salt TEXT NOT NULL, "
        "pw_hash TEXT NOT NULL, created REAL NOT NULL)"
    )
    con.execute(
        "CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, "
        "user_id INTEGER NOT NULL, expires REAL NOT NULL)"
    )
    return con


def _hash(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 200_000).hex()


def _new_session(con, user_id: int) -> str:
    token = secrets.token_urlsafe(32)
    con.execute("INSERT INTO sessions VALUES (?,?,?)", (token, user_id, time.time() + TOKEN_TTL))
    con.commit()
    return token


def register(name: str, email: str, password: str):
    name, email = name.strip(), email.strip().lower()
    if len(name) < 2:
        raise ValueError("Please enter your name.")
    if not EMAIL_RE.match(email):
        raise ValueError("Please enter a valid email address.")
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters.")
    salt = secrets.token_hex(16)
    con = _db()
    try:
        cur = con.execute(
            "INSERT INTO users (name,email,salt,pw_hash,created) VALUES (?,?,?,?,?)",
            (name, email, salt, _hash(password, salt), time.time()),
        )
    except sqlite3.IntegrityError:
        raise ValueError("An account with this email already exists. Please sign in.")
    con.commit()
    token = _new_session(con, cur.lastrowid)
    con.close()
    return {"token": token, "user": {"name": name, "email": email}}


def login(email: str, password: str):
    con = _db()
    row = con.execute("SELECT * FROM users WHERE email=?", (email.strip().lower(),)).fetchone()
    if not row or not hmac.compare_digest(row["pw_hash"], _hash(password, row["salt"])):
        con.close()
        raise ValueError("Incorrect email or password.")
    token = _new_session(con, row["id"])
    con.close()
    return {"token": token, "user": {"name": row["name"], "email": row["email"]}}


def user_for_token(token: str):
    con = _db()
    row = con.execute(
        "SELECT u.name, u.email FROM sessions s JOIN users u ON u.id=s.user_id "
        "WHERE s.token=? AND s.expires>?",
        (token, time.time()),
    ).fetchone()
    con.close()
    return {"name": row["name"], "email": row["email"]} if row else None


def logout(token: str):
    con = _db()
    con.execute("DELETE FROM sessions WHERE token=?", (token,))
    con.commit()
    con.close()
