package main

import (
	"log"
	"net/http"
	"os"
)

func main() {
	mux := http.NewServeMux()

	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json; charset=utf-8")
		w.Write([]byte(`{"status":"ok"}`))
	})
	// Anything else, including another method on /health, answers 404.
	mux.HandleFunc("/", http.NotFound)

	port := os.Getenv("PORT")
	if port == "" {
		port = "3000"
	}
	log.Println("Server listening on port " + port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}
