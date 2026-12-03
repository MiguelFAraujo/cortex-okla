package cortex

import "time"

type Knowledge struct {
	ID           string     `json:"id" db:"id"`
	Title        string     `json:"title" db:"title"`
	Content      string     `json:"content" db:"content"`
	Type         string     `json:"type" db:"type"`
	Confidence   float64    `json:"confidence" db:"confidence"`
	SourceExpIDs []string   `json:"source_experience_ids"`
	SourceEvIDs  []string   `json:"source_evidence_ids"`
	ReuseCount   int        `json:"reuse_count" db:"reuse_count"`
	LastReusedAt *time.Time `json:"last_reused_at" db:"last_reused_at"`
	ExpiresAt    *time.Time `json:"expires_at" db:"expires_at"`
	Status       string     `json:"status" db:"status"`
	Tags         []string   `json:"tags"`
	CreatedAt    time.Time  `json:"created_at" db:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at" db:"updated_at"`
}

func (k Knowledge) TableName() string { return "knowledge" }

const (
	KnowledgeTypeFact       = "fact"
	KnowledgeTypeProcedure  = "procedure"
	KnowledgeTypeDecision   = "decision"
	KnowledgeTypeExperience = "experience"
	KnowledgeTypeModel      = "model"
	KnowledgeTypeWisdom     = "wisdom"
)
