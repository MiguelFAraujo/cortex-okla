package cortex

import "time"

type Evidence struct {
	ID         string            `json:"id" db:"id"`
	Title      string            `json:"title" db:"title"`
	Content    string            `json:"content" db:"content"`
	Source     string            `json:"source" db:"source"`
	SourceType string            `json:"source_type" db:"source_type"`
	Confidence float64           `json:"confidence" db:"confidence"`
	Status     string            `json:"status" db:"status"`
	Tags       []string          `json:"tags"`
	Metadata   map[string]string `json:"metadata"`
	CreatedAt  time.Time         `json:"created_at" db:"created_at"`
	UpdatedAt  time.Time         `json:"updated_at" db:"updated_at"`
}

func (e Evidence) TableName() string { return "evidences" }
