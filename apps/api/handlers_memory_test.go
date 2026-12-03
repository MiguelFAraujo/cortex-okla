package main

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestMemoryBoundary(t *testing.T) {
	token := strings.Repeat("a", 48)
	digest := sha256.Sum256([]byte(token))
	file := filepath.Join(t.TempDir(), "access.json")
	config := memoryAccess{Tokens: map[string]memoryGrant{hex.EncodeToString(digest[:]): {Principal: "codex", Scopes: []string{"lab"}, ReadOnly: true}}}
	body, _ := json.Marshal(config)
	if err := os.WriteFile(file, body, 0600); err != nil {
		t.Fatal(err)
	}
	t.Setenv("CORTEX_MEMORY_ACCESS_FILE", file)
	cases := []struct {
		name, method, url, body, token string
		want                           int
	}{
		{"no_token", "GET", "/api/v1/memory/status?scope=lab", "", "", 401},
		{"bad_token", "GET", "/api/v1/memory/status?scope=lab", "", strings.Repeat("b", 48), 401},
		{"no_scope", "GET", "/api/v1/memory/status", "", token, 400},
		{"forbidden_scope", "GET", "/api/v1/memory/status?scope=private", "", token, 403},
		{"readonly", "POST", "/api/v1/memory/handoffs", `{"scope":"lab"}`, token, 403},
		{"bad_number", "GET", "/api/v1/memory/brief?scope=lab&q=test&budget=x", "", token, 400},
		{"unknown_route", "GET", "/api/v1/memory/backup?scope=lab", "", token, 404},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			req := httptest.NewRequest(tt.method, tt.url, strings.NewReader(tt.body))
			if tt.token != "" {
				req.Header.Set("Authorization", "Bearer "+tt.token)
			}
			w := httptest.NewRecorder()
			memoryHandler(w, req)
			if w.Code != tt.want {
				t.Fatalf("got %d want %d: %s", w.Code, tt.want, w.Body.String())
			}
			if strings.Contains(w.Body.String(), token) {
				t.Fatal("credential in response")
			}
		})
	}
	if err := os.Chmod(file, 0644); err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest("GET", "/api/v1/memory/status?scope=lab", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	memoryHandler(w, req)
	if w.Code != 503 {
		t.Fatalf("permissive credential config: %d", w.Code)
	}
}

func TestMemoryEngineRoundTrip(t *testing.T) {
	token := strings.Repeat("c", 48)
	digest := sha256.Sum256([]byte(token))
	file := filepath.Join(t.TempDir(), "access.json")
	config := memoryAccess{Tokens: map[string]memoryGrant{hex.EncodeToString(digest[:]): {Principal: "codex", Scopes: []string{"lab"}}}}
	body, _ := json.Marshal(config)
	os.WriteFile(file, body, 0600)
	t.Setenv("CORTEX_MEMORY_ACCESS_FILE", file)
	// This test requires an explicitly supplied fixture store, never production.
	db := os.Getenv("CORTEX_MEMORY_TEST_DB")
	if db == "" {
		t.Skip("isolated fixture DB not supplied")
	}
	t.Setenv("CORTEX_MEMORY_DB", db)
	t.Setenv("CORTEX_MEMORY_ENGINE", filepath.Join("memory_v2", "engine.py"))
	req := httptest.NewRequest("GET", "/api/v1/memory/search?scope=lab&q=memory", nil)
	req.Header.Set("Authorization", "Bearer "+token)
	w := httptest.NewRecorder()
	memoryHandler(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), "fixture://memory") {
		t.Fatalf("roundtrip: %d %s", w.Code, w.Body.String())
	}
	req = httptest.NewRequest("POST", "/api/v1/memory/handoffs", strings.NewReader(`{"scope":"lab","to":"codex","body":"Test","replay_key":"go-fixture","_principal":"spoofed","op":"backup"}`))
	req.Header.Set("Authorization", "Bearer "+token)
	w = httptest.NewRecorder()
	memoryHandler(w, req)
	if w.Code != 200 || !strings.Contains(w.Body.String(), "pending") {
		t.Fatalf("identity override: %d %s", w.Code, w.Body.String())
	}
}
