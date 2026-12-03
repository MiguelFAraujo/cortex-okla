package main

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"testing"
	"time"
)

func TestCognitiveStatusRejectsInvalidOrOldSnapshots(t *testing.T) {
	fresh := time.Now().UTC().Format(time.RFC3339Nano)
	cases := []struct {
		name, body, status string
		code               int
	}{
		{"fresh", `{"updated_at":"` + fresh + `","poll_status":"OK","documents":2}`, "ok", 200},
		{"stale", `{"updated_at":"2020-01-01T00:00:00Z","documents":2}`, "stale", 503},
		{"future", `{"updated_at":"` + time.Now().Add(time.Hour).UTC().Format(time.RFC3339Nano) + `"}`, "invalid_timestamp", 503},
		{"missing_timestamp", `{"documents":2}`, "invalid_timestamp", 503},
		{"degraded", `{"updated_at":"` + fresh + `","poll_status":"DEGRADED"}`, "degraded", 503},
		{"contradictory_errors", `{"updated_at":"` + fresh + `","poll_status":"OK","poll_counts":{"errors":1}}`, "degraded", 503},
		{"null", `null`, "invalid", 500},
		{"malformed", `{`, "invalid", 500},
	}
	for _, tt := range cases {
		t.Run(tt.name, func(t *testing.T) {
			defer func() {
				if r := recover(); r != nil {
					t.Errorf("status handler panicked: %v", r)
				}
			}()
			dir := t.TempDir()
			t.Setenv("CORTEX_CURATOR_DIR", dir)
			if err := os.WriteFile(filepath.Join(dir, "status.json"), []byte(tt.body), 0600); err != nil {
				t.Fatal(err)
			}
			w := httptest.NewRecorder()
			cognitiveStatus(w, httptest.NewRequest(http.MethodGet, "/api/v1/cognitive/status", nil))
			var body map[string]any
			if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
				t.Fatal(err)
			}
			if w.Code != tt.code || body["status"] != tt.status {
				t.Fatalf("code=%d body=%s; want %d/%s", w.Code, w.Body.String(), tt.code, tt.status)
			}
			if tt.code == 200 && (body["fresh"] != true || body["scope"] != "curator_snapshot_freshness") {
				t.Fatalf("missing bounded freshness scope: %s", w.Body.String())
			}
		})
	}
}
func TestCognitiveStatusMissingFile(t *testing.T) {
	t.Setenv("CORTEX_CURATOR_DIR", t.TempDir())
	w := httptest.NewRecorder()
	cognitiveStatus(w, httptest.NewRequest(http.MethodGet, "/api/v1/cognitive/status", nil))
	if w.Code != 503 {
		t.Fatal(w.Code)
	}
}
