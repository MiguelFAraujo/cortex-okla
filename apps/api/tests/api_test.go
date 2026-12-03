package tests

import (
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"testing"
)

var baseURL = "http://localhost:8090/api/v1"

func TestMain(m *testing.M) {
	os.Setenv("CORTEX_DATA_DIR", "/tmp/cortex-test-data")
	os.MkdirAll("/tmp/cortex-test-data/workspaces", 0755)
	os.MkdirAll("/tmp/cortex-test-data/evidence", 0755)
	os.MkdirAll("/tmp/cortex-test-data/experience", 0755)
	os.MkdirAll("/tmp/cortex-test-data/corpus", 0755)
	os.MkdirAll("/tmp/cortex-test-data/policy", 0755)
	os.MkdirAll("/tmp/cortex-test-data/audit", 0755)
	os.Exit(m.Run())
}

func apiRequest(method, path string, body interface{}) (int, map[string]interface{}) {
	var reqBody io.Reader
	if body != nil {
		b, _ := json.Marshal(body)
		reqBody = bytes.NewBuffer(b)
	}

	req, err := http.NewRequest(method, baseURL+path, reqBody)
	if err != nil {
		return 500, map[string]interface{}{"error": err.Error()}
	}
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return 500, map[string]interface{}{"error": err.Error()}
	}
	defer resp.Body.Close()

	var result map[string]interface{}
	json.NewDecoder(resp.Body).Decode(&result)
	return resp.StatusCode, result
}

func apiRequestList(method, path string) (int, []interface{}) {
	req, _ := http.NewRequest(method, baseURL+path, nil)
	req.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return 500, nil
	}
	defer resp.Body.Close()

	var result []interface{}
	json.NewDecoder(resp.Body).Decode(&result)
	return resp.StatusCode, result
}

// ========== HEALTH ==========

func TestHealth(t *testing.T) {
	code, body := apiRequest("GET", "/health", nil)
	if code != 200 {
		t.Fatalf("Expected 200, got %d", code)
	}
	if body["status"] != "ok" {
		t.Fatalf("Expected status ok, got %v", body["status"])
	}
	t.Logf("✓ Health: %v", body)
}

// ========== WORKSPACE ==========

func TestWorkspaceCRUD(t *testing.T) {
	// Create
	code, ws := apiRequest("POST", "/workspace", map[string]interface{}{
		"name":        "Test Workspace",
		"slug":        "test-workspace",
		"description": "Test",
	})
	if code != 201 {
		t.Fatalf("Create workspace: expected 201, got %d: %v", code, ws)
	}
	wsID := ws["id"].(string)
	t.Logf("✓ Workspace created: %s", wsID)

	// List
	code, list := apiRequestList("GET", "/workspace")
	if code != 200 {
		t.Fatalf("List workspaces: expected 200, got %d", code)
	}
	if len(list) == 0 {
		t.Fatal("Expected at least 1 workspace")
	}
	t.Logf("✓ Workspaces listed: %d", len(list))

	// Get
	code, got := apiRequest("GET", "/workspace/"+wsID, nil)
	if code != 200 {
		t.Fatalf("Get workspace: expected 200, got %d", code)
	}
	t.Logf("✓ Workspace got: %v", got["name"])

	// Update
	code, updated := apiRequest("PUT", "/workspace/"+wsID, map[string]interface{}{
		"name":        "Updated Workspace",
		"slug":        "test-workspace",
		"description": "Updated",
		"settings": map[string]interface{}{
			"theme":    "dark",
			"language": "pt-BR",
			"custom_fields": map[string]interface{}{
				"user_name":           "Example User",
				"onboarding_complete": "true",
			},
		},
	})
	if code != 200 {
		t.Fatalf("Update workspace: expected 200, got %d: %v", code, updated)
	}
	t.Logf("✓ Workspace updated: %v", updated["name"])

	// Delete
	code, _ = apiRequest("DELETE", "/workspace/"+wsID, nil)
	if code != 204 {
		t.Fatalf("Delete workspace: expected 204, got %d", code)
	}
	t.Log("✓ Workspace deleted")
}

// ========== EVIDENCE ==========

func TestEvidenceCRUD(t *testing.T) {
	// Create
	code, ev := apiRequest("POST", "/evidence", map[string]interface{}{
		"title":       "Teste de API",
		"content":     "Este é um teste automatizado",
		"source":      "test",
		"source_type": "observation",
		"confidence":  0.9,
		"tags":        []string{"teste", "api"},
	})
	if code != 201 {
		t.Fatalf("Create evidence: expected 201, got %d: %v", code, ev)
	}
	evID := ev["id"].(string)
	t.Logf("✓ Evidence created: %s", evID)

	// List
	code, list := apiRequestList("GET", "/evidence")
	if code != 200 {
		t.Fatalf("List evidence: expected 200, got %d", code)
	}
	t.Logf("✓ Evidence listed: %d items", len(list))

	// Get
	code, got := apiRequest("GET", "/evidence/"+evID, nil)
	if code != 200 {
		t.Fatalf("Get evidence: expected 200, got %d", code)
	}
	t.Logf("✓ Evidence got: %v", got["title"])

	// Search
	code, results := apiRequestList("GET", "/evidence/search?q=teste")
	if code != 200 {
		t.Fatalf("Search evidence: expected 200, got %d", code)
	}
	t.Logf("✓ Evidence search: %d results", len(results))

	// Search empty
	code, results = apiRequestList("GET", "/evidence/search?q=xyznonexistent")
	if code != 200 {
		t.Fatalf("Search empty: expected 200, got %d", code)
	}
	t.Logf("✓ Evidence search empty: %d results", len(results))
}

// ========== EXPERIENCE ==========

func TestExperienceCRUD(t *testing.T) {
	// Create
	code, exp := apiRequest("POST", "/experience", map[string]interface{}{
		"title":        "Test Experience",
		"problem":      "Test problem",
		"hypothesis":   "Test hypothesis",
		"execution":    "Test execution",
		"result":       "Test result",
		"lessons":      "Test lessons",
		"evidence_ids": []string{},
		"tags":         []string{"teste"},
	})
	if code != 201 {
		t.Fatalf("Create experience: expected 201, got %d: %v", code, exp)
	}
	expID := exp["id"].(string)
	t.Logf("✓ Experience created: %s", expID)

	// List
	code, list := apiRequestList("GET", "/experience")
	if code != 200 {
		t.Fatalf("List experience: expected 200, got %d", code)
	}
	t.Logf("✓ Experience listed: %d", len(list))

	// Get
	code, got := apiRequest("GET", "/experience/"+expID, nil)
	if code != 200 {
		t.Fatalf("Get experience: expected 200, got %d", code)
	}
	t.Logf("✓ Experience got: %v", got["title"])

	// Submit
	code, submitted := apiRequest("POST", "/experience/"+expID+"/submit", nil)
	if code != 200 {
		t.Fatalf("Submit experience: expected 200, got %d: %v", code, submitted)
	}
	t.Logf("✓ Experience submitted: %v", submitted["status"])

	// Review
	code, reviewed := apiRequest("POST", "/experience/"+expID+"/review", nil)
	if code != 200 {
		t.Fatalf("Review experience: expected 200, got %d: %v", code, reviewed)
	}
	t.Logf("✓ Experience reviewed: %v", reviewed["decision"])
}

// ========== CORPUS ==========

func TestCorpusCRUD(t *testing.T) {
	// List existing corpus
	code, list := apiRequestList("GET", "/corpus")
	if code != 200 {
		t.Fatalf("List corpus: expected 200, got %d", code)
	}
	t.Logf("✓ Corpus listed: %d", len(list))

	// Search
	code, results := apiRequestList("GET", "/corpus/search?q=cortex")
	if code != 200 {
		t.Fatalf("Search corpus: expected 200, got %d", code)
	}
	t.Logf("✓ Corpus search: %d results", len(results))
}

// ========== POLICY ==========

func TestPolicyCRUD(t *testing.T) {
	// List
	code, list := apiRequestList("GET", "/policy")
	if code != 200 {
		t.Fatalf("List policies: expected 200, got %d", code)
	}
	t.Logf("✓ Policies listed: %d", len(list))

	// Create
	code, pol := apiRequest("POST", "/policy", map[string]interface{}{
		"name":        "test-policy",
		"description": "Test policy",
		"type":        "flag",
		"condition":   "always",
		"action":      "flag",
		"priority":    5,
	})
	if code != 201 {
		t.Fatalf("Create policy: expected 201, got %d: %v", code, pol)
	}
	t.Logf("✓ Policy created: %v", pol["name"])
}

// ========== PROFILE ==========

func TestProfileCRUD(t *testing.T) {
	// Get
	code, profile := apiRequest("GET", "/profile", nil)
	if code != 200 {
		t.Fatalf("Get profile: expected 200, got %d", code)
	}
	t.Logf("✓ Profile got: %v", profile)

	// Update
	code, updated := apiRequest("PUT", "/profile", map[string]interface{}{
		"name":     "Example User",
		"email":    "user@example.invalid",
		"birthday": "1992-07-07",
		"timezone": "America/Sao_Paulo",
		"language": "pt-BR",
	})
	if code != 200 {
		t.Fatalf("Update profile: expected 200, got %d: %v", code, updated)
	}
	t.Logf("✓ Profile updated: %v", updated["name"])

	// Add device
	code, device := apiRequest("POST", "/profile/device", map[string]interface{}{
		"name": "Linux desktop",
		"type": "desktop",
		"os":   "Linux",
	})
	if code != 201 {
		t.Fatalf("Add device: expected 201, got %d: %v", code, device)
	}
	t.Logf("✓ Device added: %v", device["name"])

	// Add reminder
	code, reminder := apiRequest("POST", "/profile/reminder", map[string]interface{}{
		"title":     "Test Reminder",
		"date":      "2026-07-07",
		"type":      "birthday",
		"recurring": true,
	})
	if code != 201 {
		t.Fatalf("Add reminder: expected 201, got %d: %v", code, reminder)
	}
	t.Logf("✓ Reminder added: %v", reminder["title"])
}

// ========== CALENDAR ==========

func TestCalendarCRUD(t *testing.T) {
	// Create
	code, event := apiRequest("POST", "/calendar", map[string]interface{}{
		"title":       "Test Event",
		"description": "Test description",
		"start_date":  "2026-07-26T10:00:00-03:00",
		"end_date":    "2026-07-26T11:00:00-03:00",
		"all_day":     false,
		"type":        "meeting",
		"priority":    "medium",
	})
	if code != 201 {
		t.Fatalf("Create calendar: expected 201, got %d: %v", code, event)
	}
	eventID := event["id"].(string)
	t.Logf("✓ Calendar event created: %s", eventID)

	// List
	code, list := apiRequestList("GET", "/calendar")
	if code != 200 {
		t.Fatalf("List calendar: expected 200, got %d", code)
	}
	t.Logf("✓ Calendar listed: %d", len(list))

	// Delete
	code, _ = apiRequest("DELETE", "/calendar/"+eventID, nil)
	if code != 204 {
		t.Fatalf("Delete calendar: expected 204, got %d", code)
	}
	t.Log("✓ Calendar event deleted")
}

// ========== DATES ==========

func TestDates(t *testing.T) {
	code, dates := apiRequest("GET", "/dates", nil)
	if code != 200 {
		t.Fatalf("Get dates: expected 200, got %d", code)
	}
	t.Logf("✓ Dates context: %v", dates)
}

// ========== CONTINUITY ==========

func TestContinuity(t *testing.T) {
	// Get context
	code, ctx := apiRequest("GET", "/continuity", nil)
	if code != 200 {
		t.Fatalf("Get continuity: expected 200, got %d", code)
	}
	t.Logf("✓ Continuity context: %v", ctx)

	// Update visit
	code, visit := apiRequest("POST", "/continuity/visit", nil)
	if code != 200 {
		t.Fatalf("Update visit: expected 200, got %d", code)
	}
	t.Logf("✓ Visit updated: %v", visit)
}

// ========== ACTIONS ==========

func TestActions(t *testing.T) {
	code, actions := apiRequestList("GET", "/actions")
	if code != 200 {
		t.Fatalf("List actions: expected 200, got %d", code)
	}
	t.Logf("✓ Actions listed: %d", len(actions))
}

// ========== MISSION ==========

func TestMission(t *testing.T) {
	code, mission := apiRequest("GET", "/mission", nil)
	if code != 200 {
		t.Fatalf("Get mission: expected 200, got %d", code)
	}
	t.Logf("✓ Mission: %v", mission["title"])
}

// ========== TIMELINE ==========

func TestTimeline(t *testing.T) {
	// List
	code, timeline := apiRequestList("GET", "/timeline")
	if code != 200 {
		t.Fatalf("List timeline: expected 200, got %d", code)
	}
	t.Logf("✓ Timeline listed: %d groups", len(timeline))

	// Add event
	code, event := apiRequest("POST", "/timeline", map[string]interface{}{
		"title":       "Test Timeline Event",
		"description": "Automated test event",
		"date":        "2026-07-26",
		"month":       "Julho",
		"year":        2026,
		"type":        "milestone",
		"impact":      "medium",
		"tags":        []string{"teste"},
	})
	if code != 201 {
		t.Fatalf("Add timeline: expected 201, got %d: %v", code, event)
	}
	t.Logf("✓ Timeline event added: %v", event["title"])
}

// ========== AUDIT ==========

func TestAudit(t *testing.T) {
	code, audit := apiRequestList("GET", "/audit")
	if code != 200 {
		t.Fatalf("List audit: expected 200, got %d", code)
	}
	t.Logf("✓ Audit listed: %d", len(audit))
}

// ========== QUERY ==========

func TestQuery(t *testing.T) {
	code, result := apiRequest("POST", "/query", map[string]interface{}{
		"question": "O que é o Cortex?",
	})
	// Query may fail if OmniRoute is not running, that's ok
	if code == 200 {
		t.Logf("✓ Query: %v", result["answer"])
	} else {
		t.Logf("⚠ Query (OmniRoute offline): %d", code)
	}
}

// ========== INTEGRATION TEST ==========

func TestFullWorkflow(t *testing.T) {
	t.Log("=== Full Workflow Test ===")

	// 1. Create evidence
	_, ev := apiRequest("POST", "/evidence", map[string]interface{}{
		"title":       "Problema: API retornando 500",
		"content":     "A API está retornando erro 500 ao criar evidência",
		"source":      "user",
		"source_type": "observation",
		"confidence":  0.9,
		"tags":        []string{"problema", "api"},
	})
	evID := ev["id"].(string)
	t.Logf("1. Evidence created: %s", evID)

	// 2. Create experience from evidence
	_, exp := apiRequest("POST", "/experience", map[string]interface{}{
		"title":        "Fix API 500 error",
		"problem":      "API returning 500",
		"hypothesis":   "Missing input validation",
		"execution":    "Added validation middleware",
		"result":       "API now returns 201",
		"lessons":      "Always validate input before processing",
		"evidence_ids": []string{evID},
		"tags":         []string{"api", "fix"},
	})
	expID := exp["id"].(string)
	t.Logf("2. Experience created: %s", expID)

	// 3. Submit experience
	_, submitted := apiRequest("POST", "/experience/"+expID+"/submit", nil)
	t.Logf("3. Experience submitted: %v", submitted["status"])

	// 4. Review experience
	_, reviewed := apiRequest("POST", "/experience/"+expID+"/review", nil)
	t.Logf("4. Experience reviewed: %v", reviewed["decision"])

	// 5. Search for the evidence
	_, results := apiRequestList("GET", "/evidence/search?q=API+500")
	t.Logf("5. Found %d related evidences", len(results))

	// 6. Check continuity
	_, ctx := apiRequest("GET", "/continuity", nil)
	t.Logf("6. Continuity: %d problems, %d decisions",
		int(ctx["summary"].(map[string]interface{})["total_events"].(float64)),
		0)

	// 7. Check timeline
	_, timeline := apiRequestList("GET", "/timeline")
	t.Logf("7. Timeline: %d groups", len(timeline))

	t.Log("=== Workflow Complete ===")
}

// ========== RESPONSE FORMAT TEST ==========

func TestResponseFormat(t *testing.T) {
	t.Log("=== Response Format Validation ===")

	// All responses should have proper Content-Type
	endpoints := []string{"/health", "/evidence", "/workspace", "/profile", "/dates", "/continuity", "/actions", "/mission", "/timeline", "/audit", "/policy"}

	for _, ep := range endpoints {
		req, _ := http.NewRequest("GET", baseURL+ep, nil)
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Errorf("GET %s: %v", ep, err)
			continue
		}
		defer resp.Body.Close()

		ct := resp.Header.Get("Content-Type")
		if ct != "application/json" {
			t.Errorf("GET %s: Content-Type=%s, want application/json", ep, ct)
		}

		var body map[string]interface{}
		json.NewDecoder(resp.Body).Decode(&body)

		if resp.StatusCode >= 400 {
			if _, ok := body["error"]; !ok {
				t.Errorf("GET %s: error response missing 'error' field", ep)
			}
		}
		t.Logf("✓ %s: %d (Content-Type: %s)", ep, resp.StatusCode, ct)
	}

	t.Log("=== Format Validation Complete ===")
}

func TestCORSHeaders(t *testing.T) {
	t.Log("=== CORS Headers Test ===")

	req, _ := http.NewRequest("OPTIONS", baseURL+"/evidence", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	req.Header.Set("Access-Control-Request-Method", "POST")

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatalf("OPTIONS request failed: %v", err)
	}
	defer resp.Body.Close()

	allowOrigin := resp.Header.Get("Access-Control-Allow-Origin")
	if allowOrigin == "" {
		t.Error("Missing Access-Control-Allow-Origin header")
	} else {
		t.Logf("✓ CORS: Allow-Origin=%s", allowOrigin)
	}

	allowMethods := resp.Header.Get("Access-Control-Allow-Methods")
	if allowMethods == "" {
		t.Error("Missing Access-Control-Allow-Methods header")
	} else {
		t.Logf("✓ CORS: Allow-Methods=%s", allowMethods)
	}
}

// Benchmark
func BenchmarkHealth(b *testing.B) {
	for i := 0; i < b.N; i++ {
		apiRequest("GET", "/health", nil)
	}
}

func BenchmarkEvidenceList(b *testing.B) {
	for i := 0; i < b.N; i++ {
		apiRequestList("GET", "/evidence")
	}
}

func BenchmarkQuery(b *testing.B) {
	for i := 0; i < b.N; i++ {
		apiRequest("POST", "/query", map[string]interface{}{
			"question": "test",
		})
	}
}
