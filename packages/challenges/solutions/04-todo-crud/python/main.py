import os
from typing import Annotated

import uvicorn
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, StrictBool, StringConstraints
from starlette.exceptions import HTTPException as StarletteHTTPException

app = FastAPI()

todos: list[dict] = []
next_id = 1

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class TodoCreate(BaseModel):
    title: Title


class TodoUpdate(BaseModel):
    title: Title | None = None
    done: StrictBool | None = None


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


def get_todo(todo_id: int) -> dict:
    for todo in todos:
        if todo["id"] == todo_id:
            return todo
    raise HTTPException(status_code=404, detail="Todo not found")


def ensure_title_free(title: str, ignore_id: int | None = None) -> None:
    for todo in todos:
        if todo["id"] != ignore_id and todo["title"].lower() == title.lower():
            raise HTTPException(status_code=409, detail="A todo with this title already exists")


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/todos")
def list_todos(done: bool | None = None):
    if done is None:
        return todos
    return [todo for todo in todos if todo["done"] == done]


@app.get("/todos/{todo_id}")
def read_todo(todo_id: int):
    return get_todo(todo_id)


@app.post("/todos", status_code=201)
def create_todo(body: TodoCreate):
    global next_id
    ensure_title_free(body.title)
    todo = {"id": next_id, "title": body.title, "done": False}
    next_id += 1
    todos.append(todo)
    return todo


@app.patch("/todos/{todo_id}")
def update_todo(todo_id: int, body: TodoUpdate):
    todo = get_todo(todo_id)
    if body.title is not None:
        ensure_title_free(body.title, todo["id"])
        todo["title"] = body.title
    if body.done is not None:
        todo["done"] = body.done
    return todo


@app.delete("/todos/{todo_id}", status_code=204)
def delete_todo(todo_id: int):
    todo = get_todo(todo_id)
    todos.remove(todo)
    return Response(status_code=204)


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
