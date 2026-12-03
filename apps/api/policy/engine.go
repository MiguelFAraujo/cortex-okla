package policy

import (
	"context"
	"fmt"
	"strings"

	cortex "cortex-api/domain"
	"cortex-api/storage"
	"github.com/google/uuid"
)

type Engine struct {
	storage storage.Storage
}

func NewEngine(s storage.Storage) *Engine {
	return &Engine{storage: s}
}

type EvaluationResult struct {
	Action    string          `json:"action"`
	Rules     []EvaluatedRule `json:"rules"`
	Reasoning string          `json:"reasoning"`
}

type EvaluatedRule struct {
	RuleID   string `json:"rule_id"`
	RuleName string `json:"rule_name"`
	Matched  bool   `json:"matched"`
	Action   string `json:"action"`
}

func (e *Engine) Evaluate(ctx context.Context, exp *cortex.Experience) (*EvaluationResult, error) {
	rules, err := e.listEnabledRules(ctx)
	if err != nil {
		return nil, fmt.Errorf("list rules: %w", err)
	}

	result := &EvaluationResult{
		Action: "pending",
		Rules:  []EvaluatedRule{},
	}

	for _, rule := range rules {
		matched := e.evaluateCondition(rule, exp)
		evaluated := EvaluatedRule{
			RuleID:   rule.ID,
			RuleName: rule.Name,
			Matched:  matched,
			Action:   rule.Action,
		}
		result.Rules = append(result.Rules, evaluated)

		if matched {
			result.Action = rule.Action
			result.Reasoning = fmt.Sprintf("Rule '%s' matched: %s", rule.Name, rule.Description)
			break
		}
	}

	if result.Action == "pending" {
		result.Reasoning = "No rules matched. Experience requires manual review."
	}

	return result, nil
}

func (e *Engine) evaluateCondition(rule cortex.PolicyRule, exp *cortex.Experience) bool {
	condition := strings.ToLower(rule.Condition)

	switch {
	case strings.Contains(condition, "has_evidence") && len(exp.EvidenceIDs) > 0:
		return true
	case strings.Contains(condition, "no_evidence") && len(exp.EvidenceIDs) == 0:
		return true
	case strings.Contains(condition, "has_result") && exp.Result != "":
		return true
	case strings.Contains(condition, "no_result") && exp.Result == "":
		return true
	case strings.Contains(condition, "has_lessons") && exp.Lessons != "":
		return true
	case strings.Contains(condition, "always"):
		return true
	default:
		return false
	}
}

func (e *Engine) listEnabledRules(ctx context.Context) ([]cortex.PolicyRule, error) {
	data, err := e.storage.List(ctx, "policy_rules", storage.Filters{Limit: 100})
	if err != nil {
		return nil, err
	}

	var rules []cortex.PolicyRule
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var rule cortex.PolicyRule
		if err := jsonUnmarshal(raw, &rule); err == nil && rule.Enabled {
			rules = append(rules, rule)
		}
	}
	return rules, nil
}

func (e *Engine) List(ctx context.Context) ([]cortex.PolicyRule, error) {
	data, err := e.storage.List(ctx, "policy_rules", storage.Filters{Limit: 100})
	if err != nil {
		return nil, err
	}

	var rules []cortex.PolicyRule
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var rule cortex.PolicyRule
		if err := jsonUnmarshal(raw, &rule); err == nil {
			rules = append(rules, rule)
		}
	}
	return rules, nil
}

func (e *Engine) CreateRule(ctx context.Context, name, description, typ, condition, action string, priority int) (*cortex.PolicyRule, error) {
	rule := &cortex.PolicyRule{
		ID:          fmt.Sprintf("pr-%s", uuid.New().String()[:8]),
		Name:        name,
		Description: description,
		Type:        typ,
		Condition:   condition,
		Action:      action,
		Priority:    priority,
		Enabled:     true,
	}

	if err := e.storage.Create(ctx, "policy_rules", rule.ID, rule); err != nil {
		return nil, err
	}
	return rule, nil
}
