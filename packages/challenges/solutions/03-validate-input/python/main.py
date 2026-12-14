import os
from typing import Annotated

import uvicorn
from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, StringConstraints

app = FastAPI()

todos: list[dict] = []
next_id = 1

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]


class TodoCreate(BaseModel):
    title: Title


@app.exception_handler(RequestValidationError)
async def handle_validation_error(_request: Request, error: RequestValidationError):
    problem = error.errors()[0]
    where = ".".join(str(part) for part in problem["loc"][1:])
    message = f"{where}: {problem['msg']}" if where else problem["msg"]
    return JSONResponse(status_code=400, content={"error": message})


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/todos", status_code=201)
def create_todo(body: TodoCreate):
    global next_id
    todo = {"id": next_id, "title": body.title, "done": False}
    next_id += 1
    todos.append(todo)
    return todo


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "3000"))
    uvicorn.run(app, host="0.0.0.0", port=port)
