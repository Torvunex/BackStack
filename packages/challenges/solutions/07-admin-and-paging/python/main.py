import base64
import hashlib
import json
import os
import secrets
from typing import Annotated, Literal

import psycopg
import uvicorn
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from psycopg.rows import dict_row
from pydantic import BaseModel, StringConstraints
from starlette.exceptions import HTTPException as StarletteHTTPException

load_dotenv()
DATABASE_URL = os.environ.get("DATABASE_URL")
if not DATABASE_URL:
    raise SystemExit("DATABASE_URL is not set. Put it in your .env file.")

app = FastAPI()
hasher = PasswordHasher()

Email = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_lower=True,
        max_length=254,
        pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$",
    ),
]
Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]
NoteText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class SignupBody(BaseModel):
    email: Email
    password: Annotated[str, StringConstraints(min_length=8, max_length=200)]
    name: Name


class LoginBody(BaseModel):
    email: Email
    password: Annotated[str, StringConstraints(min_length=1, max_length=200)]


class NoteCreate(BaseModel):
    text: NoteText


def connect():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row)


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def current_user_id(authorization: Annotated[str | None, Header()] = None) -> int:
    token = ""
    if authorization and authorization.startswith("Bearer "):
        token = authorization[len("Bearer "):].strip()
    with connect() as conn:
        session = conn.execute(
            "select user_id from sessions where token_hash = %s and expires_at > now()",
            (hash_token(token),),
        ).fetchone()
    if token == "" or session is None:
        raise HTTPException(status_code=401, detail="Missing or invalid token")
    return session["user_id"]


MAX_CURSOR_TIME = 4102444800000000  # the year 2100, in microseconds


def list_params(
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    cursor: Annotated[str | None, Query(max_length=300)] = None,
    q: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
    sort: Literal["created_at", "-created_at"] = "created_at",
) -> dict:
    return {"limit": limit, "cursor": cursor, "q": q, "sort": sort}


def encode_cursor(row: dict) -> str:
    data = {"t": row["created_us"], "i": row["id"]}
    text = json.dumps(data, separators=(",", ":"))
    return base64.urlsafe_b64encode(text.encode()).decode().rstrip("=")


def decode_cursor(cursor: str) -> tuple[int, int]:
    try:
        data = json.loads(base64.urlsafe_b64decode(cursor + "=" * (-len(cursor) % 4)))
        t, i = data["t"], data["i"]
        valid = type(t) is int and type(i) is int and 0 <= t <= MAX_CURSOR_TIME and 1 <= i <= 2147483647
    except (ValueError, KeyError, TypeError):
        valid = False
    if not valid:
        raise HTTPException(status_code=400, detail="cursor is not valid")
    return t, i


def escape_like(text: str) -> str:
    return text.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


def to_note(row: dict) -> dict:
    return {"id": row["id"], "text": row["text"]}


def find_notes_page(user_id: int, params: dict) -> tuple[list[dict], str | None]:
    limit = params["limit"]
    descending = params["sort"] == "-created_at"
    args: list = [user_id]
    where = "user_id = %s"
    if params["q"] is not None:
        args.append(escape_like(params["q"]))
        where += " and text ilike '%%' || %s || '%%'"
    if params["cursor"] is not None:
        t, i = decode_cursor(params["cursor"])
        args.extend([t, i])
        compare = "<" if descending else ">"
        where += (
            f" and (created_at, id) {compare}"
            " (timestamptz 'epoch' + %s::bigint * interval '1 microsecond', %s)"
        )
    args.append(limit + 1)
    order = "created_at desc, id desc" if descending else "created_at, id"
    with connect() as conn:
        rows = conn.execute(
            "select id, text, created_at, (extract(epoch from created_at) * 1000000)::bigint as created_us "
            f"from notes where {where} order by {order} limit %s",
            args,
        ).fetchall()
    has_more = len(rows) > limit
    rows = rows[:limit]
    next_cursor = encode_cursor(rows[-1]) if has_more else None
    return rows, next_cursor


def require_role(role: str):
    def check(user_id: Annotated[int, Depends(current_user_id)]) -> int:
        with connect() as conn:
            row = conn.execute("select role from users where id = %s", (user_id,)).fetchone()
        if row is None or row["role"] != role:
            raise HTTPException(status_code=403, detail="You are not allowed to do this")
        return user_id

    return check


@app.exception_handler(StarletteHTTPException)
async def handle_http_error(_request: Request, error: StarletteHTTPException):
    return JSONResponse(status_code=error.status_code, content={"error": error.detail})


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_request: Request, error: RequestValidationError):
    problem = error.errors()[0]
    where = ".".join(str(part) for part in problem["loc"][1:])
    message = f"{where}: {problem['msg']}" if where else problem["msg"]
    return JSONResponse(status_code=400, content={"error": message})


@app.exception_handler(Exception)
async def handle_unexpected_error(_request: Request, _error: Exception):
    return JSONResponse(status_code=500, content={"error": "Internal Server Error"})


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/signup", status_code=201)
def signup(body: SignupBody):
    password_hash = hasher.hash(body.password)
    try:
        with connect() as conn:
            return conn.execute(
                "insert into users (email, password_hash, name) values (%s, %s, %s) returning id, email, name",
                (body.email, password_hash, body.name),
            ).fetchone()
    except psycopg.errors.UniqueViolation:
        raise HTTPException(status_code=409, detail="An account with this email already exists")


@app.post("/login")
def login(body: LoginBody):
    with connect() as conn:
        user = conn.execute(
            "select id, password_hash from users where email = %s",
            (body.email,),
        ).fetchone()
    if user is None:
        raise HTTPException(status_code=401, detail="Wrong email or password")
    try:
        hasher.verify(user["password_hash"], body.password)
    except VerifyMismatchError:
        raise HTTPException(status_code=401, detail="Wrong email or password")
    token = secrets.token_hex(32)
    with connect() as conn:
        conn.execute(
            "insert into sessions (token_hash, user_id, expires_at) values (%s, %s, now() + interval '30 days')",
            (hash_token(token), user["id"]),
        )
    return {"token": token}


@app.get("/notes")
def list_notes(
    user_id: Annotated[int, Depends(current_user_id)],
    params: Annotated[dict, Depends(list_params)],
):
    rows, next_cursor = find_notes_page(user_id, params)
    return {"items": [to_note(row) for row in rows], "next": next_cursor}


@app.post("/notes", status_code=201)
def create_note(body: NoteCreate, user_id: Annotated[int, Depends(current_user_id)]):
    with connect() as conn:
        return conn.execute(
            "insert into notes (user_id, text) values (%s, %s) returning id, text",
            (user_id, body.text),
        ).fetchone()


@app.get("/notes/{note_id}")
def read_note(note_id: int, user_id: Annotated[int, Depends(current_user_id)]):
    if note_id < 1 or note_id > 2147483647:
        raise HTTPException(status_code=400, detail="id must be a whole number from 1 to 2147483647")
    with connect() as conn:
        note = conn.execute(
            "select id, text from notes where id = %s and user_id = %s",
            (note_id, user_id),
        ).fetchone()
    if note is None:
        raise HTTPException(status_code=404, detail="Note not found")
    return note


@app.get("/admin/users")
def admin_users(admin_id: Annotated[int, Depends(require_role("admin"))]):
    with connect() as conn:
        return conn.execute("select id, email, name, role from users order by id").fetchall()


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
