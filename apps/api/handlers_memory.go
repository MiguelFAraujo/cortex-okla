package main

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

type memoryGrant struct {
	Principal string   `json:"principal"`
	Scopes    []string `json:"scopes"`
	ReadOnly  bool     `json:"read_only"`
}
type memoryAccess struct {
	Tokens map[string]memoryGrant `json:"tokens"`
}

var memorySlots = make(chan struct{}, 2)

func memoryAuthorize(r *http.Request) (memoryGrant, int) {
	raw := r.Header.Get("Authorization")
	if !strings.HasPrefix(raw, "Bearer ") || len(raw) < 39 || len(raw) > 520 {
		return memoryGrant{}, 401
	}
	path := os.Getenv("CORTEX_MEMORY_ACCESS_FILE")
	if path == "" {
		path = "/config/memory-access.json"
	}
	info, err := os.Stat(path)
	if err != nil || info.Mode().Perm()&0077 != 0 || info.Size() > 65536 {
		return memoryGrant{}, 503
	}
	body, err := os.ReadFile(path)
	if err != nil {
		return memoryGrant{}, 503
	}
	var access memoryAccess
	if json.Unmarshal(body, &access) != nil {
		return memoryGrant{}, 503
	}
	digest := sha256.Sum256([]byte(strings.TrimPrefix(raw, "Bearer ")))
	grant, ok := access.Tokens[hex.EncodeToString(digest[:])]
	if !ok || grant.Principal == "" || len(grant.Scopes) == 0 {
		return memoryGrant{}, 401
	}
	return grant, 200
}

type memoryOutput struct{ buf bytes.Buffer }

func (o *memoryOutput) Write(p []byte) (int, error) {
	if o.buf.Len()+len(p) > 2*1024*1024 {
		return 0, errors.New("memory response too large")
	}
	return o.buf.Write(p)
}

func memoryHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	grant, status := memoryAuthorize(r)
	if status != 200 {
		respondJSON(w, status, map[string]any{"error": "memory_access_denied_or_unconfigured"})
		return
	}
	op := ""
	path := strings.TrimPrefix(r.URL.Path, "/api/v1/memory/")
	switch {
	case r.Method == "GET" && path == "status":
		op = "status"
	case r.Method == "GET" && path == "search":
		op = "search"
	case r.Method == "GET" && path == "brief":
		op = "brief"
	case r.Method == "GET" && path == "handoffs":
		op = "handoffs"
	case r.Method == "POST" && path == "handoffs":
		op = "handoff_create"
	case r.Method == "POST" && path == "handoffs/claim":
		op = "handoff_claim"
	case r.Method == "POST" && path == "handoffs/validate":
		op = "handoff_validate"
	default:
		respondJSON(w, 404, map[string]any{"error": "memory_route_not_found"})
		return
	}
	data := map[string]any{}
	if r.Method == "POST" {
		if grant.ReadOnly {
			respondJSON(w, 403, map[string]any{"error": "read_only_grant"})
			return
		}
		decoder := json.NewDecoder(http.MaxBytesReader(w, r.Body, 65536))
		if decoder.Decode(&data) != nil || data == nil {
			respondJSON(w, 400, map[string]any{"error": "invalid_body"})
			return
		}
		var trailing any
		if decoder.Decode(&trailing) != io.EOF {
			respondJSON(w, 400, map[string]any{"error": "invalid_body"})
			return
		}
	} else {
		for _, key := range []string{"scope", "q", "valid_at", "known_at"} {
			if v := r.URL.Query().Get(key); v != "" {
				data[key] = v
			}
		}
		for _, key := range []string{"limit", "budget"} {
			if v := r.URL.Query().Get(key); v != "" {
				n, err := strconv.Atoi(v)
				if err != nil {
					respondJSON(w, 400, map[string]any{"error": "invalid_numeric_parameter"})
					return
				}
				data[key] = n
			}
		}
	}
	scope, ok := data["scope"].(string)
	if !ok || scope == "" {
		respondJSON(w, 400, map[string]any{"error": "explicit_scope_required"})
		return
	}
	allowed := false
	for _, candidate := range grant.Scopes {
		if candidate == scope {
			allowed = true
			break
		}
	}
	if !allowed {
		respondJSON(w, 403, map[string]any{"error": "scope_forbidden"})
		return
	}
	// Never accept the caller's proposed operation or identity.
	data["op"] = op
	data["_principal"] = grant.Principal
	input, err := json.Marshal(data)
	if err != nil {
		respondJSON(w, 400, map[string]any{"error": "invalid_body"})
		return
	}
	select {
	case memorySlots <- struct{}{}:
		defer func() { <-memorySlots }()
	default:
		respondJSON(w, 429, map[string]any{"error": "memory_busy"})
		return
	}
	python := os.Getenv("CORTEX_MEMORY_PYTHON")
	if python == "" {
		python = "/usr/bin/python3"
	}
	engine := os.Getenv("CORTEX_MEMORY_ENGINE")
	if engine == "" {
		engine = "/app/memory_v2/engine.py"
	}
	ctx, cancel := context.WithTimeout(r.Context(), 6*time.Second)
	defer cancel()
	cmd := exec.CommandContext(ctx, python, engine)
	cmd.Stdin = bytes.NewReader(input)
	// The memory worker needs no provider credentials inherited from Cortex.
	database := os.Getenv("CORTEX_MEMORY_DB")
	if database == "" {
		database = "/data/memory.sqlite"
	}
	cmd.Env = []string{"PATH=/usr/bin:/bin", "LC_ALL=C.UTF-8", "PYTHONDONTWRITEBYTECODE=1", "CORTEX_MEMORY_DB=" + database}
	var output memoryOutput
	cmd.Stdout = &output
	if cmd.Run() != nil {
		respondJSON(w, 503, map[string]any{"error": "memory_engine_unavailable"})
		return
	}
	var result struct {
		HTTP  int    `json:"http"`
		Data  any    `json:"data"`
		Error string `json:"error"`
	}
	if json.Unmarshal(output.buf.Bytes(), &result) != nil || result.HTTP < 200 || result.HTTP > 599 {
		respondJSON(w, 503, map[string]any{"error": "invalid_memory_response"})
		return
	}
	if result.HTTP != 200 {
		respondJSON(w, result.HTTP, map[string]any{"error": result.Error})
		return
	}
	respondJSON(w, 200, result.Data)
}
