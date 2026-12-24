package main

import (
	"bytes"
	"encoding/json"
	"io"
	"log"
	"mime"
	"net/http"
	"os"
)

func writeJSON(w http.ResponseWriter, status int, body []byte) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	w.Write(body)
}

func echo(w http.ResponseWriter, r *http.Request) {
	// A body that is not sent as JSON is not read, so nothing comes back.
	if kind, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type")); kind != "application/json" {
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 100<<10))
	if err != nil {
		writeJSON(w, 413, []byte(`{"error":"Request body is too large"}`))
		return
	}
	if len(body) == 0 {
		writeJSON(w, 200, []byte(`{}`))
		return
	}
	// Compact keeps the keys in the order they arrived and the numbers as written.
	var compact bytes.Buffer
	if json.Compact(&compact, body) != nil || (compact.Bytes()[0] != '{' && compact.Bytes()[0] != '[') {
		writeJSON(w, 400, []byte(`{"error":"Request body is not valid JSON"}`))
		return
	}
	writeJSON(w, 200, compact.Bytes())
}

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, []byte(`{"status":"ok"}`))
	})
	mux.HandleFunc("POST /echo", echo)
	mux.HandleFunc("/", http.NotFound)

	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}
	log.Println("Server listening on port " + port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
