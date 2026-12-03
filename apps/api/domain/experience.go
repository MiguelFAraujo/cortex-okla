package cortex

import "time"

type Experience struct {
	ID          string    `json:"id" db:"id"`
	Title       string    `json:"title" db:"title"`
	Problem     string    `json:"problem" db:"problem"`
	Hypothesis  string    `json:"hypothesis" db:"hypothesis"`
	Execution   string    `json:"execution" db:"execution"`
	Result      string    `json:"result" db:"result"`
	Lessons     string    `json:"lessons" db:"lessons"`
	EvidenceIDs []string  `json:"evidence_ids"`
	Status      string    `json:"status" db:"status"`
	Confidence  float64   `json:"confidence" db:"confidence"`
	Author      string    `json:"author" db:"author"`
	Tags        []string  `json:"tags"`
	CreatedAt   time.Time `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time `json:"updated_at" db:"updated_at"`
}

func (e Experience) TableName() string { return "experiences" }

const (
	StatusPending  = "pending"
	StatusApproved = "approved"
	StatusRejected = "rejected"
	StatusMerged   = "merged"
	StatusArchived = "archived"
)
