package main

import (
	"bufio"
	"context"
	"encoding/json"
	"net/http"
	"os"
	"os/exec"
	"strconv"
	"strings"
	"time"
)

const defaultCuratorDir = "/data/curator"

func curatorDir() string {
	if value := os.Getenv("CORTEX_CURATOR_DIR"); value != "" {
		return value
	}
	return defaultCuratorDir
}

func cognitiveStatus(w http.ResponseWriter, r *http.Request) {
	data, err := os.ReadFile(curatorDir() + "/status.json")
	if err != nil {
		respondJSON(w, http.StatusServiceUnavailable, map[string]any{
			"status": "unavailable",
			"error":  "cognitive curator status is unavailable",
		})
		return
	}
	var status map[string]any
	if err := json.Unmarshal(data, &status); err != nil || status == nil {
		respondJSON(w, http.StatusInternalServerError, map[string]any{
			"status": "invalid",
			"error":  "cognitive curator status is invalid",
		})
		return
	}
	status["scope"] = "curator_snapshot_freshness"
	status["freshness_max_seconds"] = 90
	status["fresh"] = false
	stamp, valid := status["updated_at"].(string)
	checked, parseErr := time.Parse(time.RFC3339Nano, stamp)
	age := time.Since(checked)
	if !valid || parseErr != nil || age < -10*time.Second {
		status["status"] = "invalid_timestamp"
		respondJSON(w, http.StatusServiceUnavailable, status)
		return
	}
	status["age_seconds"] = age.Seconds()
	if age > 90*time.Second {
		status["status"] = "stale"
		respondJSON(w, http.StatusServiceUnavailable, status)
		return
	}
	status["fresh"] = true
	poll, exists := status["poll_status"]
	counts, _ := status["poll_counts"].(map[string]any)
	failures, _ := counts["errors"].(float64)
	if (exists && poll != "OK") || failures > 0 {
		status["status"] = "degraded"
		respondJSON(w, http.StatusServiceUnavailable, status)
		return
	}
	status["status"] = "ok"
	status["promotion_mode"] = "review_required"
	status["raw_data_preserved"] = true
	respondJSON(w, http.StatusOK, status)
}

func cognitiveCanonicals(w http.ResponseWriter, r *http.Request) {
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 || limit > 200 {
		limit = 50
	}
	minQuality, _ := strconv.ParseFloat(r.URL.Query().Get("min_quality"), 64)
	file, err := os.Open(curatorDir() + "/canonical.jsonl")
	if err != nil {
		respondJSON(w, http.StatusServiceUnavailable, map[string]any{
			"status": "unavailable",
			"error":  "canonical cognitive dataset is unavailable",
		})
		return
	}
	defer file.Close()

	items := make([]map[string]any, 0, limit)
	scanner := bufio.NewScanner(file)
	scanner.Buffer(make([]byte, 64*1024), 2*1024*1024)
	for scanner.Scan() && len(items) < limit {
		var item map[string]any
		if json.Unmarshal(scanner.Bytes(), &item) != nil {
			continue
		}
		quality, _ := item["quality"].(float64)
		if quality < minQuality {
			continue
		}
		items = append(items, item)
	}
	if err := scanner.Err(); err != nil {
		respondJSON(w, http.StatusInternalServerError, map[string]any{
			"status": "error",
			"error":  "failed reading canonical cognitive dataset",
		})
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{
		"status":         "ok",
		"promotion_mode": "review_required",
		"count":          len(items),
		"items":          items,
	})
}

func cognitiveSearch(w http.ResponseWriter, r *http.Request) {
	query := strings.TrimSpace(r.URL.Query().Get("q"))
	if query == "" || len(query) > 256 {
		respondJSON(w, http.StatusBadRequest, map[string]any{
			"status": "invalid", "error": "q must contain 1 to 256 characters",
		})
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	if limit <= 0 || limit > 50 {
		limit = 10
	}
	binary := os.Getenv("COGNITIVE_CURATOR_BINARY")
	if binary == "" {
		respondJSON(w, http.StatusServiceUnavailable, map[string]any{
			"status": "unavailable", "error": "cognitive search is not configured",
		})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	output, err := exec.CommandContext(
		ctx, binary, "--query", query, "--limit", strconv.Itoa(limit),
	).Output()
	if err != nil {
		respondJSON(w, http.StatusServiceUnavailable, map[string]any{
			"status": "unavailable", "error": "cognitive search is unavailable",
		})
		return
	}
	var items []map[string]any
	if err := json.Unmarshal(output, &items); err != nil {
		respondJSON(w, http.StatusInternalServerError, map[string]any{
			"status": "invalid", "error": "cognitive search returned invalid data",
		})
		return
	}
	respondJSON(w, http.StatusOK, map[string]any{
		"status": "ok", "query": query, "count": len(items), "items": items,
	})
}
