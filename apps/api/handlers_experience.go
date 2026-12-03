package main

import (
	"encoding/json"
	"net/http"
	"sort"
	"time"

	"github.com/gorilla/mux"
)

// --- Cortex Actions (what Cortex did alone) ---

type CortexAction struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description"`
	Type        string `json:"type"`   // organize, detect, update, identify, cleanup
	Impact      string `json:"impact"` // high, medium, low
	CreatedAt   string `json:"created_at"`
	Resolved    bool   `json:"resolved"`
}

var cortexActions = []CortexAction{}

func listCortexActions(w http.ResponseWriter, r *http.Request) {
	// Filter unresolved actions
	var unresolved []CortexAction
	for _, a := range cortexActions {
		if !a.Resolved {
			unresolved = append(unresolved, a)
		}
	}
	respondJSON(w, 200, unresolved)
}

func resolveCortexAction(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	for i, a := range cortexActions {
		if a.ID == id {
			cortexActions[i].Resolved = true
			respondJSON(w, 200, cortexActions[i])
			return
		}
	}
	respondError(w, 404, "action not found")
}

// --- Today's Mission ---

type Mission struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Reason      string   `json:"reason"`
	Unlocks     []string `json:"unlocks"`
	Priority    int      `json:"priority"`
	CreatedAt   string   `json:"created_at"`
	Completed   bool     `json:"completed"`
	CompletedAt string   `json:"completed_at,omitempty"`
}

var todayMission = Mission{
	ID:        "mission-1",
	Title:     "No active mission",
	Reason:    "Create a mission to see it here.",
	Unlocks:   []string{},
	Priority:  0,
	CreatedAt: time.Now().Format(time.RFC3339),
	Completed: false,
}

func getTodayMission(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, 200, todayMission)
}

func completeMission(w http.ResponseWriter, r *http.Request) {
	todayMission.Completed = true
	todayMission.CompletedAt = time.Now().Format(time.RFC3339)
	respondJSON(w, 200, todayMission)
}

// --- Timeline (Linha da Vida) ---

type TimelineEvent struct {
	ID          string   `json:"id"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	Date        string   `json:"date"`
	Month       string   `json:"month"`
	Year        int      `json:"year"`
	Type        string   `json:"type"`   // milestone, decision, discovery, problem
	Impact      string   `json:"impact"` // high, medium, low
	Tags        []string `json:"tags"`
}

var timeline = []TimelineEvent{}

func getTimeline(w http.ResponseWriter, r *http.Request) {
	// Sort by date
	sort.Slice(timeline, func(i, j int) bool {
		return timeline[i].Date < timeline[j].Date
	})

	// Group by year and month
	type MonthGroup struct {
		Month  string          `json:"month"`
		Events []TimelineEvent `json:"events"`
	}
	type YearGroup struct {
		Year   int          `json:"year"`
		Months []MonthGroup `json:"months"`
	}

	yearMap := make(map[int]*YearGroup)

	for _, e := range timeline {
		if _, ok := yearMap[e.Year]; !ok {
			yearMap[e.Year] = &YearGroup{Year: e.Year, Months: []MonthGroup{}}
		}

		// Find or create month group
		var monthGroup *MonthGroup
		for i := range yearMap[e.Year].Months {
			if yearMap[e.Year].Months[i].Month == e.Month {
				monthGroup = &yearMap[e.Year].Months[i]
				break
			}
		}
		if monthGroup == nil {
			yearMap[e.Year].Months = append(yearMap[e.Year].Months, MonthGroup{Month: e.Month, Events: []TimelineEvent{}})
			monthGroup = &yearMap[e.Year].Months[len(yearMap[e.Year].Months)-1]
		}
		monthGroup.Events = append(monthGroup.Events, e)
	}

	// Convert to sorted slice
	var years []YearGroup
	for _, yg := range yearMap {
		years = append(years, *yg)
	}
	sort.Slice(years, func(i, j int) bool {
		return years[i].Year < years[j].Year
	})

	respondJSON(w, 200, years)
}

func addTimelineEvent(w http.ResponseWriter, r *http.Request) {
	var event TimelineEvent
	if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	event.ID = "t-" + time.Now().Format("20060102150405")
	timeline = append(timeline, event)
	respondJSON(w, 201, event)
}
