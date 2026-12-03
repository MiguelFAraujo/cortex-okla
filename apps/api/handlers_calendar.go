package main

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/gorilla/mux"
)

// --- Calendar ---

type CalendarEvent struct {
	ID          string `json:"id"`
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	StartDate   string `json:"start_date"`
	EndDate     string `json:"end_date,omitempty"`
	AllDay      bool   `json:"all_day"`
	Type        string `json:"type"`                // meeting, reminder, birthday, deadline, personal
	Priority    string `json:"priority"`            // low, medium, high
	Recurring   string `json:"recurring,omitempty"` // none, daily, weekly, monthly, yearly
	CreatedAt   string `json:"created_at"`
}

var calendarEvents = []CalendarEvent{}

func listCalendarEvents(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, 200, calendarEvents)
}

func createCalendarEvent(w http.ResponseWriter, r *http.Request) {
	var event CalendarEvent
	if err := json.NewDecoder(r.Body).Decode(&event); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	event.ID = "cal-" + time.Now().Format("20060102150405")
	event.CreatedAt = time.Now().Format(time.RFC3339)
	calendarEvents = append(calendarEvents, event)
	respondJSON(w, 201, event)
}

func deleteCalendarEvent(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	for i, e := range calendarEvents {
		if e.ID == id {
			calendarEvents = append(calendarEvents[:i], calendarEvents[i+1:]...)
			respondJSON(w, 204, nil)
			return
		}
	}
	respondError(w, 404, "event not found")
}

// --- User Profile ---

type UserProfile struct {
	Email     string            `json:"email"`
	Name      string            `json:"name"`
	Avatar    string            `json:"avatar,omitempty"`
	Birthday  string            `json:"birthday,omitempty"`
	Timezone  string            `json:"timezone"`
	Language  string            `json:"language"`
	Devices   []Device          `json:"devices"`
	Settings  map[string]string `json:"settings"`
	Reminders []Reminder        `json:"reminders"`
	CreatedAt string            `json:"created_at"`
	UpdatedAt string            `json:"updated_at"`
}

type Device struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Type      string `json:"type"` // desktop, mobile, tablet
	OS        string `json:"os"`
	LastSeen  string `json:"last_seen"`
	CreatedAt string `json:"created_at"`
}

type Reminder struct {
	ID        string `json:"id"`
	Title     string `json:"title"`
	Date      string `json:"date"`
	Type      string `json:"type"` // birthday, anniversary, deadline, custom
	Recurring bool   `json:"recurring"`
	Enabled   bool   `json:"enabled"`
}

var userProfile = UserProfile{
	Email:    "",
	Name:     "",
	Timezone: "America/Sao_Paulo",
	Language: "pt-BR",
	Devices:  []Device{},
	Settings: map[string]string{
		"notifications": "true",
		"auto_sync":     "true",
	},
	Reminders: []Reminder{},
}

func getUserProfile(w http.ResponseWriter, r *http.Request) {
	respondJSON(w, 200, userProfile)
}

func updateUserProfile(w http.ResponseWriter, r *http.Request) {
	var req UserProfile
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	if req.Email != "" {
		userProfile.Email = req.Email
	}
	if req.Name != "" {
		userProfile.Name = req.Name
	}
	if req.Birthday != "" {
		userProfile.Birthday = req.Birthday
	}
	if req.Timezone != "" {
		userProfile.Timezone = req.Timezone
	}
	if req.Language != "" {
		userProfile.Language = req.Language
	}
	if req.Avatar != "" {
		userProfile.Avatar = req.Avatar
	}
	if req.Settings != nil {
		for k, v := range req.Settings {
			userProfile.Settings[k] = v
		}
	}
	userProfile.UpdatedAt = time.Now().Format(time.RFC3339)
	respondJSON(w, 200, userProfile)
}

func addDevice(w http.ResponseWriter, r *http.Request) {
	var device Device
	if err := json.NewDecoder(r.Body).Decode(&device); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	device.ID = "dev-" + time.Now().Format("20060102150405")
	device.CreatedAt = time.Now().Format(time.RFC3339)
	device.LastSeen = time.Now().Format(time.RFC3339)
	userProfile.Devices = append(userProfile.Devices, device)
	respondJSON(w, 201, device)
}

func addReminder(w http.ResponseWriter, r *http.Request) {
	var reminder Reminder
	if err := json.NewDecoder(r.Body).Decode(&reminder); err != nil {
		respondError(w, 400, "invalid request body")
		return
	}
	reminder.ID = "rem-" + time.Now().Format("20060102150405")
	reminder.Enabled = true
	userProfile.Reminders = append(userProfile.Reminders, reminder)
	respondJSON(w, 201, reminder)
}

func deleteReminder(w http.ResponseWriter, r *http.Request) {
	id := mux.Vars(r)["id"]
	for i, rem := range userProfile.Reminders {
		if rem.ID == id {
			userProfile.Reminders = append(userProfile.Reminders[:i], userProfile.Reminders[i+1:]...)
			respondJSON(w, 204, nil)
			return
		}
	}
	respondError(w, 404, "reminder not found")
}

// --- Dates Context ---

type DatesContext struct {
	Today         string   `json:"today"`
	DayOfWeek     string   `json:"day_of_week"`
	Month         string   `json:"month"`
	Year          int      `json:"year"`
	Upcoming      []string `json:"upcoming"`
	Birthdays     []string `json:"birthdays"`
	Anniversaries []string `json:"anniversaries"`
}

func getDatesContext(w http.ResponseWriter, r *http.Request) {
	now := time.Now()
	ctx := DatesContext{
		Today:         now.Format("2006-01-02"),
		DayOfWeek:     now.Weekday().String(),
		Month:         now.Month().String(),
		Year:          now.Year(),
		Upcoming:      []string{},
		Birthdays:     []string{},
		Anniversaries: []string{},
	}

	// Check upcoming reminders
	for _, rem := range userProfile.Reminders {
		if rem.Enabled {
			remDate, err := time.Parse("2006-01-02", rem.Date)
			if err == nil {
				daysUntil := remDate.Sub(now).Hours() / 24
				if daysUntil >= 0 && daysUntil <= 30 {
					ctx.Upcoming = append(ctx.Upcoming, rem.Title+" em "+rem.Date)
				}
				if rem.Type == "birthday" {
					ctx.Birthdays = append(ctx.Birthdays, rem.Title+" em "+rem.Date)
				}
				if rem.Type == "anniversary" {
					ctx.Anniversaries = append(ctx.Anniversaries, rem.Title+" em "+rem.Date)
				}
			}
		}
	}

	respondJSON(w, 200, ctx)
}
