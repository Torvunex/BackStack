package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"mime"
	"net/http"
	"os"
	"strings"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type Note struct {
	ID   int    `json:"id"`
	Text string `json:"text"`
}

var pool *pgxpool.Pool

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

func listNotes(w http.ResponseWriter, r *http.Request) error {
	rows, err := pool.Query(r.Context(), "select id, text from notes order by id")
	if err != nil {
		return err
	}
	// An empty table collects into an empty slice, which answers [].
	notes, err := pgx.CollectRows(rows, pgx.RowToStructByName[Note])
	if err != nil {
		return err
	}
	writeJSON(w, 200, notes)
	return nil
}

func createNote(w http.ResponseWriter, r *http.Request) error {
	fields, err := object(r)
	if err != nil {
		return err
	}
	value, err := trimmed(fields, "text", 500)
	if err != nil {
		return err
	}
	var note Note
	err = pool.QueryRow(r.Context(), "insert into notes (text) values ($1) returning id, text", value).Scan(&note.ID, &note.Text)
	if err != nil {
		return err
	}
	writeJSON(w, 201, note)
	return nil
}

func main() {
	url := os.Getenv("DATABASE_URL")
	if url == "" {
		log.Fatal("DATABASE_URL is not set. Put it in your .env file.")
	}
	var err error
	pool, err = pgxpool.New(context.Background(), url)
	if err != nil {
		log.Fatal(err)
	}

	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]string{"status": "ok"})
	})
	mux.Handle("GET /notes", route(listNotes))
	mux.Handle("POST /notes", route(createNote))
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
