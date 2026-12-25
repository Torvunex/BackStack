package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"mime"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/alexedwards/argon2id"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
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

type User struct {
	ID    int    `json:"id"`
	Email string `json:"email"`
	Name  string `json:"name"`
}

var emailShape = regexp.MustCompile(`^[^@\s]+@[^@\s]+\.[^@\s]+$`)

func email(fields map[string]json.RawMessage) (string, error) {
	value, err := text(fields, "email")
	if err != nil {
		return "", err
	}
	value = strings.ToLower(strings.TrimSpace(value))
	if err := checkLength("email", value, 0, 254); err != nil {
		return "", err
	}
	if !emailShape.MatchString(value) {
		return "", badRequest("email: must be an email address")
	}
	return value, nil
}

// password answers the password field as sent: spaces count.
func password(fields map[string]json.RawMessage, min int) (string, error) {
	value, err := text(fields, "password")
	if err != nil {
		return "", err
	}
	return value, checkLength("password", value, min, 200)
}

func hashToken(token string) string {
	sum := sha256.Sum256([]byte(token))
	return hex.EncodeToString(sum[:])
}

type userKey struct{}

func userID(r *http.Request) int {
	id, _ := r.Context().Value(userKey{}).(int)
	return id
}

func requireLogin(next http.Handler) http.Handler {
	return route(func(w http.ResponseWriter, r *http.Request) error {
		token, found := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		token = strings.TrimSpace(token)
		if !found || token == "" {
			return httpError{401, "Missing or invalid token"}
		}
		var id int
		err := pool.QueryRow(r.Context(), "select user_id from sessions where token_hash = $1 and expires_at > now()", hashToken(token)).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			return httpError{401, "Missing or invalid token"}
		}
		if err != nil {
			return err
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userKey{}, id)))
		return nil
	})
}

// protectNotes asks for a token on /notes and everything under it, known route or not.
func protectNotes(next http.Handler) http.Handler {
	protected := requireLogin(next)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/notes" || strings.HasPrefix(r.URL.Path, "/notes/") {
			protected.ServeHTTP(w, r)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func signup(w http.ResponseWriter, r *http.Request) error {
	fields, err := object(r)
	if err != nil {
		return err
	}
	address, err := email(fields)
	if err != nil {
		return err
	}
	secret, err := password(fields, 8)
	if err != nil {
		return err
	}
	name, err := trimmed(fields, "name", 100)
	if err != nil {
		return err
	}
	hash, err := argon2id.CreateHash(secret, argon2id.DefaultParams)
	if err != nil {
		return err
	}
	var user User
	err = pool.QueryRow(r.Context(),
		"insert into users (email, password_hash, name) values ($1, $2, $3) returning id, email, name",
		address, hash, name,
	).Scan(&user.ID, &user.Email, &user.Name)
	var dbError *pgconn.PgError
	if errors.As(err, &dbError) && dbError.Code == "23505" {
		return httpError{409, "An account with this email already exists"}
	}
	if err != nil {
		return err
	}
	writeJSON(w, 201, user)
	return nil
}

func login(w http.ResponseWriter, r *http.Request) error {
	fields, err := object(r)
	if err != nil {
		return err
	}
	address, err := email(fields)
	if err != nil {
		return err
	}
	secret, err := password(fields, 1)
	if err != nil {
		return err
	}
	var id int
	var hash string
	err = pool.QueryRow(r.Context(), "select id, password_hash from users where email = $1", address).Scan(&id, &hash)
	if errors.Is(err, pgx.ErrNoRows) {
		return httpError{401, "Wrong email or password"}
	}
	if err != nil {
		return err
	}
	match, err := argon2id.ComparePasswordAndHash(secret, hash)
	if err != nil {
		return err
	}
	if !match {
		return httpError{401, "Wrong email or password"}
	}
	random := make([]byte, 32)
	if _, err := rand.Read(random); err != nil {
		return err
	}
	token := hex.EncodeToString(random)
	_, err = pool.Exec(r.Context(),
		"insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '30 days')",
		hashToken(token), id,
	)
	if err != nil {
		return err
	}
	writeJSON(w, 200, map[string]string{"token": token})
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
	err = pool.QueryRow(r.Context(), "insert into notes (user_id, text) values ($1, $2) returning id, text", userID(r), value).Scan(&note.ID, &note.Text)
	if err != nil {
		return err
	}
	writeJSON(w, 201, note)
	return nil
}

func readNote(w http.ResponseWriter, r *http.Request) error {
	id, err := strconv.ParseFloat(r.PathValue("id"), 64)
	if err != nil || id != math.Trunc(id) || id < 1 || id > math.MaxInt32 {
		return badRequest("id must be a whole number from 1 to 2147483647")
	}
	var note Note
	err = pool.QueryRow(r.Context(), "select id, text from notes where id = $1 and user_id = $2", int(id), userID(r)).Scan(&note.ID, &note.Text)
	if errors.Is(err, pgx.ErrNoRows) {
		return httpError{404, "Note not found"}
	}
	if err != nil {
		return err
	}
	writeJSON(w, 200, note)
	return nil
}

func listNotes(w http.ResponseWriter, r *http.Request) error {
	rows, err := pool.Query(r.Context(), "select id, text from notes where user_id = $1 order by id", userID(r))
	if err != nil {
		return err
	}
	// No rows collects into an empty slice, which answers [].
	notes, err := pgx.CollectRows(rows, pgx.RowToStructByName[Note])
	if err != nil {
		return err
	}
	writeJSON(w, 200, notes)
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
	mux.Handle("POST /signup", route(signup))
	mux.Handle("POST /login", route(login))
	mux.Handle("GET /notes", route(listNotes))
	mux.Handle("POST /notes", route(createNote))
	mux.Handle("GET /notes/{id}", route(readNote))
	mux.Handle("/", route(func(w http.ResponseWriter, r *http.Request) error {
		return httpError{404, "Not Found"}
	}))

	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}
	log.Println("Server listening on port " + port)
	log.Fatal(http.ListenAndServe(":"+port, jsonBody(protectNotes(mux))))
}
