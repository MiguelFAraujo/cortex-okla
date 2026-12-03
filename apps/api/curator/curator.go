package curator

import (
	"context"
	"fmt"
	"time"

	cortex "cortex-api/domain"
	"cortex-api/policy"
	"cortex-api/storage"
)

type Curator struct {
	storage  storage.Storage
	policy   *policy.Engine
	auditLog *AuditLog
}

func NewCurator(s storage.Storage, p *policy.Engine, a *AuditLog) *Curator {
	return &Curator{storage: s, policy: p, auditLog: a}
}

type DecisionResult struct {
	ExperienceID string                   `json:"experience_id"`
	Decision     string                   `json:"decision"`
	Evaluation   *policy.EvaluationResult `json:"evaluation"`
	Reasoning    string                   `json:"reasoning"`
	NextStep     string                   `json:"next_step"`
}

func (c *Curator) Review(ctx context.Context, experienceID string) (*DecisionResult, error) {
	data, err := c.storage.Get(ctx, "experiences", experienceID)
	if err != nil {
		return nil, fmt.Errorf("get experience: %w", err)
	}

	raw, _ := jsonMarshal(data)
	var exp cortex.Experience
	if err := jsonUnmarshal(raw, &exp); err != nil {
		return nil, err
	}

	if exp.Status != cortex.StatusPending {
		return nil, fmt.Errorf("experience %s is not pending", experienceID)
	}

	evaluation, err := c.policy.Evaluate(ctx, &exp)
	if err != nil {
		return nil, fmt.Errorf("evaluate: %w", err)
	}

	result := &DecisionResult{
		ExperienceID: experienceID,
		Evaluation:   evaluation,
	}

	switch evaluation.Action {
	case "auto_approve":
		exp.Status = cortex.StatusApproved
		exp.UpdatedAt = time.Now()
		if err := c.storage.Update(ctx, "experiences", experienceID, exp); err != nil {
			return nil, err
		}
		result.Decision = "approved"
		result.Reasoning = evaluation.Reasoning
		result.NextStep = "Experience approved by policy. Ready for promotion to Corpus."

	case "auto_reject":
		exp.Status = cortex.StatusRejected
		exp.UpdatedAt = time.Now()
		if err := c.storage.Update(ctx, "experiences", experienceID, exp); err != nil {
			return nil, err
		}
		result.Decision = "rejected"
		result.Reasoning = evaluation.Reasoning
		result.NextStep = "Experience rejected by policy. Review criteria."

	case "flag":
		result.Decision = "flagged"
		result.Reasoning = evaluation.Reasoning
		result.NextStep = "Experience flagged for human review."

	default:
		result.Decision = "pending"
		result.Reasoning = evaluation.Reasoning
		result.NextStep = "No policy matched. Requires manual decision."
	}

	c.auditLog.Record(ctx, "curator_review", "experience", experienceID, "system",
		fmt.Sprintf("Decision: %s | %s", result.Decision, result.Reasoning))

	return result, nil
}
