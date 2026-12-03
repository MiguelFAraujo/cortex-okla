package main

import (
	"net/http"
	"time"
)

// --- Continuity ---

type ContinuityContext struct {
	LastVisit    string            `json:"last_visit"`
	DaysSince    int               `json:"days_since"`
	Summary      ContinuitySummary `json:"summary"`
	Continuation *Continuation     `json:"continuation,omitempty"`
}

type ContinuitySummary struct {
	TotalEvents int              `json:"total_events"`
	Problems    []ContinuityItem `json:"problems"`
	Decisions   []ContinuityItem `json:"decisions"`
	Discoveries []ContinuityItem `json:"discoveries"`
	Notes       []ContinuityItem `json:"notes"`
	Unresolved  []ContinuityItem `json:"unresolved"`
}

type ContinuityItem struct {
	ID      string `json:"id"`
	Title   string `json:"title"`
	Content string `json:"content"`
	Date    string `json:"date"`
	Type    string `json:"type"`
}

type Continuation struct {
	LastConversation string `json:"last_conversation"`
	LastTopic        string `json:"last_topic"`
	Suggestion       string `json:"suggestion"`
}

var lastVisitTime time.Time

func init() {
	lastVisitTime = time.Now()
}

func getContinuityContext(w http.ResponseWriter, r *http.Request) {
	now := time.Now()

	// Calculate time since last visit
	daysSince := 0
	if !lastVisitTime.IsZero() {
		daysSince = int(now.Sub(lastVisitTime).Hours() / 24)
	}

	// Get all evidence
	allEvidence, _ := evidenceStore.List(r.Context(), "")

	// Build summary
	summary := ContinuitySummary{
		TotalEvents: len(allEvidence),
		Problems:    []ContinuityItem{},
		Decisions:   []ContinuityItem{},
		Discoveries: []ContinuityItem{},
		Notes:       []ContinuityItem{},
		Unresolved:  []ContinuityItem{},
	}

	// Filter evidence since last visit or recent
	cutoff := now.AddDate(0, 0, -7) // Last 7 days

	for _, e := range allEvidence {
		createdAt := e.CreatedAt

		if createdAt.Before(cutoff) {
			continue
		}

		item := ContinuityItem{
			ID:      e.ID,
			Title:   e.Title,
			Content: e.Content,
			Date:    createdAt.Format("2006-01-02"),
			Type:    getEvidenceType(e.Tags),
		}

		switch getEvidenceType(e.Tags) {
		case "problema":
			summary.Problems = append(summary.Problems, item)
			// Check if unresolved
			hasResolution := false
			for _, tag := range e.Tags {
				if tag == "resolvido" || tag == "resolved" {
					hasResolution = true
					break
				}
			}
			if !hasResolution {
				summary.Unresolved = append(summary.Unresolved, item)
			}
		case "decisao":
			summary.Decisions = append(summary.Decisions, item)
		case "descoberta":
			summary.Discoveries = append(summary.Discoveries, item)
		default:
			summary.Notes = append(summary.Notes, item)
		}
	}

	// Build continuation context
	continuation := &Continuation{
		LastConversation: "",
		LastTopic:        "",
		Suggestion:       "",
	}

	// Find most recent evidence for continuation
	if len(allEvidence) > 0 {
		last := allEvidence[len(allEvidence)-1]
		continuation.LastConversation = last.Title
		continuation.LastTopic = last.Content

		// Generate suggestion based on context
		if len(summary.Unresolved) > 0 {
			continuation.Suggestion = "Você tem problemas pendentes. Quer ver?"
		} else if len(summary.Decisions) > 0 {
			continuation.Suggestion = "Há decisões recentes. Quer revisar?"
		} else if len(summary.Discoveries) > 0 {
			continuation.Suggestion = "Você fez descobertas recentes. Quer continuar?"
		} else {
			continuation.Suggestion = "O que você quer fazer hoje?"
		}
	}

	ctx := ContinuityContext{
		LastVisit:    lastVisitTime.Format(time.RFC3339),
		DaysSince:    daysSince,
		Summary:      summary,
		Continuation: continuation,
	}

	// Update last visit
	lastVisitTime = now

	respondJSON(w, 200, ctx)
}

func getEvidenceType(tags []string) string {
	for _, tag := range tags {
		switch tag {
		case "problema":
			return "problema"
		case "decisao":
			return "decisao"
		case "descoberta":
			return "descoberta"
		case "nota":
			return "nota"
		}
	}
	return "nota"
}

func continuityUpdateLastVisit(w http.ResponseWriter, r *http.Request) {
	lastVisitTime = time.Now()
	respondJSON(w, 200, map[string]string{"status": "updated"})
}
