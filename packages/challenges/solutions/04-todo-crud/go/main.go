package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"mime"
	"net/http"
	"os"
	"slices"
	"strconv"
	"strings"
	"sync"
	"unicode/utf8"
)

type Todo struct {
	ID    int    `json:"id"`
	Title string `json:"title"`
	Done  bool   `json:"done"`
}

// Handlers run at the same time, so the list needs a lock.
var (
	mu     sync.Mutex
	todos  = []Todo{}
	nextID = 1
)

type httpError struct {
	status  int
	message string
}

func (e httpError) Error() string { return e.message }

func badRequest(format string, args ...any) error {
	return httpError{400, fmt.Sprintf(format, args...)}
}

// route lets a handler return an error instead of writing the error answer itself.
type route func(w http.ResponseWriter, r *http.Request) error

func (h route) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	if err := h(w, r); err != nil {
		writeError(w, err)
	}
}

func writeError(w http.ResponseWriter, err error) {
	var known httpError
	if !errors.As(err, &known) {
		log.Println(err)
		known = httpError{500, "Internal Server Error"}
	}
	writeJSON(w, known.status, map[string]string{"error": known.message})
}

func writeJSON(w http.ResponseWriter, status int, value any) {
	var out bytes.Buffer
	encoder := json.NewEncoder(&out)
	encoder.SetEscapeHTML(false)
	if err := encoder.Encode(value); err != nil {
		log.Println(err)
		status, out = 500, *bytes.NewBufferString(`{"error":"Internal Server Error"}`)
	}
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	w.Write(bytes.TrimSuffix(out.Bytes(), []byte("\n")))
}

type bodyKey struct{}

// jsonBody reads a JSON body before any route runs. Without the JSON content type there is no body.
func jsonBody(next http.Handler) http.Handler {
	return route(func(w http.ResponseWriter, r *http.Request) error {
		if kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); kind == "application/json" {
			body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 100<<10))
			if err != nil {
				return err
			}
			if len(body) == 0 {
				body = []byte("{}")
			}
			body = bytes.TrimSpace(body)
			if !json.Valid(body) || (body[0] != '{' && body[0] != '[') {
				return badRequest("Request body is not valid JSON")
			}
			r = r.WithContext(context.WithValue(r.Context(), bodyKey{}, body))
		}
		next.ServeHTTP(w, r)
		return nil
	})
}

// kindOf names the type of a JSON value. A field that was not sent is "undefined".
func kindOf(value []byte) string {
	if len(value) == 0 {
		return "undefined"
	}
	switch value[0] {
	case '"':
		return "string"
	case '{':
		return "object"
	case '[':
		return "array"
	case 't', 'f':
		return "boolean"
	case 'n':
		return "null"
	}
	return "number"
}

// object answers the fields of the request body, which must be a JSON object.
func object(r *http.Request) (map[string]json.RawMessage, error) {
	body, _ := r.Context().Value(bodyKey{}).([]byte)
	if kind := kindOf(body); kind != "object" {
		return nil, badRequest("Invalid input: expected object, received %s", kind)
	}
	var fields map[string]json.RawMessage
	return fields, json.Unmarshal(body, &fields)
}

// text answers one string field.
func text(fields map[string]json.RawMessage, name string) (string, error) {
	if kind := kindOf(fields[name]); kind != "string" {
		return "", badRequest("%s: Invalid input: expected string, received %s", name, kind)
	}
	var value string
	return value, json.Unmarshal(fields[name], &value)
}

func checkLength(name, value string, min, max int) error {
	length := utf8.RuneCountInString(value)
	if length < min {
		return badRequest("%s: Too small: expected string to have >=%d characters", name, min)
	}
	if length > max {
		return badRequest("%s: Too big: expected string to have <=%d characters", name, max)
	}
	return nil
}

// trimmed answers a string field without the spaces around it, from 1 to max characters long.
func trimmed(fields map[string]json.RawMessage, name string, max int) (string, error) {
	value, err := text(fields, name)
	if err != nil {
		return "", err
	}
	value = strings.TrimSpace(value)
	return value, checkLength(name, value, 1, max)
}

func parseID(r *http.Request) (int, error) {
	id, err := strconv.ParseFloat(r.PathValue("id"), 64)
	if err != nil || math.IsInf(id, 0) || id != math.Trunc(id) {
		return 0, badRequest("id must be a whole number")
	}
	return int(id), nil
}

// findTodo answers the position of a todo in the list. Call it with the lock held.
func findTodo(id int) (int, error) {
	i := slices.IndexFunc(todos, func(t Todo) bool { return t.ID == id })
	if i < 0 {
		return 0, httpError{404, "Todo not found"}
	}
	return i, nil
}

func ensureTitleFree(title string, ignoreID int) error {
	taken := slices.ContainsFunc(todos, func(t Todo) bool {
		return t.ID != ignoreID && strings.ToLower(t.Title) == strings.ToLower(title)
	})
	if taken {
		return httpError{409, "A todo with this title already exists"}
	}
	return nil
}

func listTodos(w http.ResponseWriter, r *http.Request) error {
	mu.Lock()
	defer mu.Unlock()
	done, filtered := r.URL.Query()["done"]
	if !filtered {
		writeJSON(w, 200, todos)
		return nil
	}
	if len(done) != 1 || (done[0] != "true" && done[0] != "false") {
		return badRequest("done must be true or false")
	}
	// Starts empty, not nil, so no matches answers [] and not null.
	matching := []Todo{}
	for _, todo := range todos {
		if todo.Done == (done[0] == "true") {
			matching = append(matching, todo)
		}
	}
	writeJSON(w, 200, matching)
	return nil
}

func readTodo(w http.ResponseWriter, r *http.Request) error {
	id, err := parseID(r)
	if err != nil {
		return err
	}
	mu.Lock()
	defer mu.Unlock()
	i, err := findTodo(id)
	if err != nil {
		return err
	}
	writeJSON(w, 200, todos[i])
	return nil
}

func createTodo(w http.ResponseWriter, r *http.Request) error {
	fields, err := object(r)
	if err != nil {
		return err
	}
	title, err := trimmed(fields, "title", 200)
	if err != nil {
		return err
	}
	mu.Lock()
	defer mu.Unlock()
	if err := ensureTitleFree(title, 0); err != nil {
		return err
	}
	todo := Todo{ID: nextID, Title: title}
	nextID++
	todos = append(todos, todo)
	writeJSON(w, 201, todo)
	return nil
}

func updateTodo(w http.ResponseWriter, r *http.Request) error {
	id, err := parseID(r)
	if err != nil {
		return err
	}
	fields, err := object(r)
	if err != nil {
		return err
	}
	// Both fields are optional: a pointer stays nil when the field was not sent.
	var title *string
	var done *bool
	if _, sent := fields["title"]; sent {
		value, err := trimmed(fields, "title", 200)
		if err != nil {
			return err
		}
		title = &value
	}
	if value, sent := fields["done"]; sent {
		if kind := kindOf(value); kind != "boolean" {
			return badRequest("done: Invalid input: expected boolean, received %s", kind)
		}
		if err := json.Unmarshal(value, &done); err != nil {
			return err
		}
	}
	mu.Lock()
	defer mu.Unlock()
	i, err := findTodo(id)
	if err != nil {
		return err
	}
	if title != nil {
		if err := ensureTitleFree(*title, id); err != nil {
			return err
		}
		todos[i].Title = *title
	}
	if done != nil {
		todos[i].Done = *done
	}
	writeJSON(w, 200, todos[i])
	return nil
}

func deleteTodo(w http.ResponseWriter, r *http.Request) error {
	id, err := parseID(r)
	if err != nil {
		return err
	}
	mu.Lock()
	defer mu.Unlock()
	i, err := findTodo(id)
	if err != nil {
		return err
	}
	todos = slices.Delete(todos, i, i+1)
	w.WriteHeader(204)
	return nil
}

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]string{"status": "ok"})
	})
	mux.Handle("GET /todos", route(listTodos))
	mux.Handle("GET /todos/{id}", route(readTodo))
	mux.Handle("POST /todos", route(createTodo))
	mux.Handle("PATCH /todos/{id}", route(updateTodo))
	mux.Handle("DELETE /todos/{id}", route(deleteTodo))
	mux.Handle("/", route(func(w http.ResponseWriter, r *http.Request) error {
		return httpError{404, "Not Found"}
	}))

	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}
	log.Println("Server listening on port " + port)
	log.Fatal(http.ListenAndServe(":"+port, jsonBody(mux)))
}
