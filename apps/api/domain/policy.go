package cortex

import "time"

type PolicyRule struct {
	ID          string            `json:"id" db:"id"`
	Name        string            `json:"name" db:"name"`
	Description string            `json:"description" db:"description"`
	Type        string            `json:"type" db:"type"`
	Condition   string            `json:"condition" db:"condition"`
	Action      string            `json:"action" db:"action"`
	Priority    int               `json:"priority" db:"priority"`
	Enabled     bool              `json:"enabled" db:"enabled"`
	Metadata    map[string]string `json:"metadata"`
	CreatedAt   time.Time         `json:"created_at" db:"created_at"`
	UpdatedAt   time.Time         `json:"updated_at" db:"updated_at"`
}

func (p PolicyRule) TableName() string { return "policy_rules" }

const (
	PolicyTypeAutoApprove = "auto_approve"
	PolicyTypeAutoReject  = "auto_reject"
	PolicyTypeFlag        = "flag"
	PolicyTypeMerge       = "merge"
	PolicyTypeEscalate    = "escalate"
)
