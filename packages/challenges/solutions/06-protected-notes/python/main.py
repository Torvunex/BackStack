import hashlib
import os
import secrets
from typing import Annotated

import psycopg
import uvicorn
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from dotenv import load_dotenv
from fastapi import Depends, FastAPI, Header, HTTPException, Request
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
def list_notes(user_id: Annotated[int, Depends(current_user_id)]):
    with connect() as conn:
        return conn.execute(
            "select id, text from notes where user_id = %s order by id",
            (user_id,),
        ).fetchall()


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


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
