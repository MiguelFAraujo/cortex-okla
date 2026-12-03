package main

import (
	"context"
	"encoding/json"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"

	"github.com/gorilla/mux"

	"cortex-api/corpus"
	"cortex-api/curator"
	"cortex-api/evidence"
	"cortex-api/experience"
	"cortex-api/policy"
	"cortex-api/reuse"
	"cortex-api/storage"
	"cortex-api/workspace"
)

var (
	evidenceStore  *evidence.Store
	experienceEng  *experience.Engine
	policyEng      *policy.Engine
	curatorSvc     *curator.Curator
	corpusSvc      *corpus.Corpus
	auditLog       *curator.AuditLog
	reuseAsst      *reuse.Assistant
	workspaceStore *workspace.Store
)

func main() {
	dataDir := os.Getenv("CORTEX_DATA_DIR")
	if dataDir == "" {
		dataDir = "./data"
	}

	store, err := storage.NewFileStorage(dataDir)
	if err != nil {
		log.Fatalf("init storage: %v", err)
	}

	evidenceStore = evidence.NewStore(store)
	experienceEng = experience.NewEngine(store)
	policyEng = policy.NewEngine(store)
	auditLog = curator.NewAuditLog(store)
	curatorSvc = curator.NewCurator(store, policyEng, auditLog)
	corpusSvc = corpus.NewCorpus(store)

	if idx, err := corpus.OpenCognitive(cognitiveOptionsFromEnv()); err != nil {
		log.Printf("observed corpus disabled: %v", err)
	} else {
		corpusSvc.SetCognitiveIndex(idx)
		log.Printf("observed corpus attached (read-only): %s", idx.Path())
	}

	// Initialize Reuse Assistant with OmniRoute
	omniKey := os.Getenv("OMNI_API_KEY")
	omniURL := os.Getenv("OMNIROUTE_BASE_URL")
	if omniURL == "" {
		omniURL = "http://localhost:20128/v1"
	}
	omniModel := os.Getenv("OMNI_MODEL")
	if omniModel == "" {
		omniModel = "openrouter/meta-llama/llama-3.3-70b-instruct"
	}
	reuseAsst = reuse.NewAssistant(
		corpusSvc.Search,
		corpusSvc.RecordReuse,
		omniKey,
		omniURL,
		omniModel,
	)

	workspaceStore = workspace.NewStore(dataDir)
	seedDefaultWorkspace(context.Background())
	seedDefaultPolicies(context.Background())

	r := mux.NewRouter()
	r.Use(corsMiddleware)
	r.Use(loggingMiddleware)

	api := r.PathPrefix("/api/v1").Subrouter()

	// Evidence
	api.HandleFunc("/evidence", createEvidence).Methods("POST", "OPTIONS")
	api.HandleFunc("/evidence", listEvidence).Methods("GET", "OPTIONS")
	api.HandleFunc("/evidence/search", searchEvidence).Methods("GET", "OPTIONS")
	api.HandleFunc("/evidence/{id}", getEvidence).Methods("GET", "OPTIONS")

	// Experience
	api.HandleFunc("/experience", createExperience).Methods("POST", "OPTIONS")
	api.HandleFunc("/experience", listExperience).Methods("GET", "OPTIONS")
	api.HandleFunc("/experience/{id}", getExperience).Methods("GET", "OPTIONS")
	api.HandleFunc("/experience/{id}/submit", submitExperience).Methods("POST", "OPTIONS")
	api.HandleFunc("/experience/{id}/review", reviewExperience).Methods("POST", "OPTIONS")

	// Corpus
	api.HandleFunc("/corpus", listCorpus).Methods("GET", "OPTIONS")
	api.HandleFunc("/corpus/promote", promoteToCorpus).Methods("POST", "OPTIONS")
	api.HandleFunc("/corpus/search", searchCorpus).Methods("GET", "OPTIONS")
	api.HandleFunc("/corpus/{id}", getCorpus).Methods("GET", "OPTIONS")

	// Policy
	api.HandleFunc("/policy", listPolicies).Methods("GET", "OPTIONS")
	api.HandleFunc("/policy", createPolicy).Methods("POST", "OPTIONS")

	// Audit
	api.HandleFunc("/audit", listAudit).Methods("GET", "OPTIONS")

	// Workspace
	api.HandleFunc("/workspace", listWorkspaces).Methods("GET", "OPTIONS")
	api.HandleFunc("/workspace", createWorkspace).Methods("POST", "OPTIONS")
	api.HandleFunc("/workspace/{id}", getWorkspace).Methods("GET", "OPTIONS")
	api.HandleFunc("/workspace/{id}", updateWorkspace).Methods("PUT", "OPTIONS")
	api.HandleFunc("/workspace/{id}", deleteWorkspace).Methods("DELETE", "OPTIONS")

	// Reuse Assistant
	api.HandleFunc("/query", queryKnowledge).Methods("POST", "OPTIONS")

	// Calendar
	api.HandleFunc("/calendar", listCalendarEvents).Methods("GET", "OPTIONS")
	api.HandleFunc("/calendar", createCalendarEvent).Methods("POST", "OPTIONS")
	api.HandleFunc("/calendar/{id}", deleteCalendarEvent).Methods("DELETE", "OPTIONS")

	// User Profile
	api.HandleFunc("/profile", getUserProfile).Methods("GET", "OPTIONS")
	api.HandleFunc("/profile", updateUserProfile).Methods("PUT", "OPTIONS")
	api.HandleFunc("/profile/device", addDevice).Methods("POST", "OPTIONS")
	api.HandleFunc("/profile/reminder", addReminder).Methods("POST", "OPTIONS")
	api.HandleFunc("/profile/reminder/{id}", deleteReminder).Methods("DELETE", "OPTIONS")
	api.HandleFunc("/dates", getDatesContext).Methods("GET", "OPTIONS")

	// Continuity
	api.HandleFunc("/continuity", getContinuityContext).Methods("GET", "OPTIONS")
	api.HandleFunc("/continuity/visit", continuityUpdateLastVisit).Methods("POST", "OPTIONS")

	// Cortex Actions
	api.HandleFunc("/actions", listCortexActions).Methods("GET", "OPTIONS")
	api.HandleFunc("/actions/{id}/resolve", resolveCortexAction).Methods("POST", "OPTIONS")

	// Mission
	api.HandleFunc("/mission", getTodayMission).Methods("GET", "OPTIONS")
	api.HandleFunc("/mission/complete", completeMission).Methods("POST", "OPTIONS")

	// Timeline
	api.HandleFunc("/timeline", getTimeline).Methods("GET", "OPTIONS")
	api.HandleFunc("/timeline", addTimelineEvent).Methods("POST", "OPTIONS")

	// Health
	api.HandleFunc("/health", healthCheck).Methods("GET")
	api.HandleFunc("/cognitive/status", cognitiveStatus).Methods("GET")
	api.HandleFunc("/cognitive/canonicals", cognitiveCanonicals).Methods("GET")
	api.HandleFunc("/cognitive/search", cognitiveSearch).Methods("GET")
	api.PathPrefix("/memory/").HandlerFunc(memoryHandler).Methods("GET", "POST")

	r.HandleFunc("/", cortexRootDashboard).Methods("GET", "HEAD")
	r.HandleFunc("/dashboard", cortexRootDashboard).Methods("GET", "HEAD")
	r.HandleFunc("/health", healthCheck).Methods("GET", "HEAD")

	port := os.Getenv("CORTEX_PORT")
	if port == "" {
		port = "8090"
	}
	listenAddr := os.Getenv("CORTEX_LISTEN_ADDR")
	if listenAddr == "" {
		listenAddr = "127.0.0.1"
	}

	log.Printf("Cortex API listening on %s (data: %s)", net.JoinHostPort(listenAddr, port), dataDir)
	log.Fatal(http.ListenAndServe(net.JoinHostPort(listenAddr, port), r))
}

func cognitiveOptionsFromEnv() corpus.CognitiveOptions {
	path := os.Getenv("CORTEX_CORPUS_DB")
	if path == "" {
		path = "/data/cognitive.db"
	}
	minQuality := 25.0
	if raw := os.Getenv("CORTEX_CORPUS_MIN_QUALITY"); raw != "" {
		if v, err := strconv.ParseFloat(raw, 64); err == nil {
			minQuality = v
		}
	}
	sources := []string{"lab", "system", "content", "github", "n8n"}
	if raw := os.Getenv("CORTEX_CORPUS_SOURCES"); raw != "" {
		sources = nil
		for _, s := range strings.Split(raw, ",") {
			if s = strings.TrimSpace(s); s != "" {
				sources = append(sources, s)
			}
		}
	}
	limit := 20
	if raw := os.Getenv("CORTEX_CORPUS_LIMIT"); raw != "" {
		if v, err := strconv.Atoi(raw); err == nil && v > 0 {
			limit = v
		}
	}
	return corpus.CognitiveOptions{
		Path:          path,
		MinQuality:    minQuality,
		Sources:       sources,
		MaxResultSize: limit,
	}
}

func seedDefaultWorkspace(ctx context.Context) {
	existing, _ := workspaceStore.List(ctx)
	if len(existing) == 0 {
		ws := workspace.Workspace{
			Name:        "Personal Workspace",
			Slug:        "personal-workspace",
			Description: "Default workspace for local knowledge and memory",
			Settings: workspace.Settings{
				Theme:    "dark",
				Language: "pt-BR",
				CustomFields: map[string]string{
					"area":  "tecnologia",
					"nivel": "avançado",
				},
			},
		}
		workspaceStore.Create(ctx, ws)
		log.Printf("Default workspace created: %s", ws.Name)
	}
}

func seedDefaultPolicies(ctx context.Context) {
	policies := []struct {
		name, desc, typ, condition, action string
		priority                           int
	}{
		{"require-human-review", "Experiences with evidence remain pending until a person reviews them", "review", "has_evidence", "flag", 10},
		{"flag-incomplete", "Flag experiences missing results for human review", "review", "no_result", "flag", 5},
	}

	existing, _ := policyEng.List(ctx)
	if len(existing) > 0 {
		return
	}
	for _, p := range policies {
		if _, err := policyEng.CreateRule(ctx, p.name, p.desc, p.typ, p.condition, p.action, p.priority); err != nil {
			log.Printf("create default policy %q: %v", p.name, err)
		}
	}
}

// --- Handlers ---

func respondJSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	json.NewEncoder(w).Encode(data)
}

func respondError(w http.ResponseWriter, status int, msg string) {
	respondJSON(w, status, map[string]string{"error": msg})
}

func createEvidence(w http.ResponseWriter, r *http.Request) {
	var req evidence.CreateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	result, err := evidenceStore.Create(r.Context(), req)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 201, result)
}

func listEvidence(w http.ResponseWriter, r *http.Request) {
	status := r.URL.Query().Get("status")
	results, err := evidenceStore.List(r.Context(), status)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func getEvidence(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	result, err := evidenceStore.Get(r.Context(), id)
	if err != nil {
		respondError(w, 404, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func searchEvidence(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	if q == "" {
		respondError(w, 400, "q parameter required")
		return
	}
	results, err := evidenceStore.Search(r.Context(), q)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func createExperience(w http.ResponseWriter, r *http.Request) {
	var req experience.CreateRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	result, err := experienceEng.Create(r.Context(), req)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 201, result)
}

func listExperience(w http.ResponseWriter, r *http.Request) {
	status := r.URL.Query().Get("status")
	results, err := experienceEng.List(r.Context(), status)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func getExperience(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	result, err := experienceEng.Get(r.Context(), id)
	if err != nil {
		respondError(w, 404, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func submitExperience(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	result, err := experienceEng.Submit(r.Context(), id)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func reviewExperience(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	result, err := curatorSvc.Review(r.Context(), id)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func listCorpus(w http.ResponseWriter, r *http.Request) {
	typ := r.URL.Query().Get("type")
	results, err := corpusSvc.List(r.Context(), typ)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func getCorpus(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	result, err := corpusSvc.Get(r.Context(), id)
	if err != nil {
		respondError(w, 404, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func promoteToCorpus(w http.ResponseWriter, r *http.Request) {
	var req corpus.PromoteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	result, err := corpusSvc.Promote(r.Context(), req)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 201, result)
}

func searchCorpus(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query().Get("q")
	if q == "" {
		respondError(w, 400, "q parameter required")
		return
	}
	results, err := corpusSvc.Search(r.Context(), q)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func listPolicies(w http.ResponseWriter, r *http.Request) {
	results, err := policyEng.List(r.Context())
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func createPolicy(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		Type        string `json:"type"`
		Condition   string `json:"condition"`
		Action      string `json:"action"`
		Priority    int    `json:"priority"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	result, err := policyEng.CreateRule(r.Context(), req.Name, req.Description, req.Type, req.Condition, req.Action, req.Priority)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 201, result)
}

func listAudit(w http.ResponseWriter, r *http.Request) {
	entityType := r.URL.Query().Get("entity_type")
	entityID := r.URL.Query().Get("entity_id")
	results, err := auditLog.List(r.Context(), entityType, entityID)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func queryKnowledge(w http.ResponseWriter, r *http.Request) {
	var req reuse.QueryRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	result, err := reuseAsst.Query(r.Context(), req)
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func listWorkspaces(w http.ResponseWriter, r *http.Request) {
	results, err := workspaceStore.List(r.Context())
	if err != nil {
		respondError(w, 500, err.Error())
		return
	}
	respondJSON(w, 200, results)
}

func createWorkspace(w http.ResponseWriter, r *http.Request) {
	var req workspace.Workspace
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	result, err := workspaceStore.Create(r.Context(), req)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 201, result)
}

func getWorkspace(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	result, err := workspaceStore.Get(r.Context(), id)
	if err != nil {
		respondError(w, 404, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func updateWorkspace(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	var req workspace.Workspace
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	req.ID = id
	result, err := workspaceStore.Update(r.Context(), req)
	if err != nil {
		respondError(w, 400, err.Error())
		return
	}
	respondJSON(w, 200, result)
}

func deleteWorkspace(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	if err := workspaceStore.Delete(r.Context(), id); err != nil {
		respondError(w, 404, err.Error())
		return
	}
	respondJSON(w, 204, nil)
}

func healthCheck(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, 200, map[string]string{
		"status":  "ok",
		"version": "0.3.0",
		"product": "Cortex-OKLA",
	})
}

// --- Middleware ---

func corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		allowedOrigins := strings.Split(os.Getenv("CORTEX_ALLOWED_ORIGINS"), ",")
		if os.Getenv("CORTEX_ALLOWED_ORIGINS") == "" {
			allowedOrigins = []string{"http://localhost:3000", "http://127.0.0.1:3000"}
		}
		allowed := origin == ""
		for _, candidate := range allowedOrigins {
			if origin != "" && strings.TrimSpace(candidate) == origin {
				allowed = true
				break
			}
		}
		if !allowed {
			http.Error(w, "origin not allowed", http.StatusForbidden)
			return
		}
		if origin != "" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Add("Vary", "Origin")
		}
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func loggingMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		log.Printf("%s %s", r.Method, r.URL.Path)
		next.ServeHTTP(w, r)
	})
}

func cortexRootDashboard(w http.ResponseWriter, r *http.Request) {
	if r.Header.Get("Accept") == "application/json" {
		healthCheck(w, r)
		return
	}
	http.Redirect(w, r, "http://localhost:3000", http.StatusTemporaryRedirect)
}
