package experience

import (
	"context"
	"fmt"
	"time"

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

type CreateRequest struct {
	Title       string   `json:"title"`
	Problem     string   `json:"problem"`
	Hypothesis  string   `json:"hypothesis"`
	Execution   string   `json:"execution"`
	Result      string   `json:"result"`
	Lessons     string   `json:"lessons"`
	EvidenceIDs []string `json:"evidence_ids"`
	Confidence  float64  `json:"confidence"`
	Author      string   `json:"author"`
	Tags        []string `json:"tags"`
}

func (e *Engine) Create(ctx context.Context, req CreateRequest) (*cortex.Experience, error) {
	if req.Title == "" {
		return nil, fmt.Errorf("title is required")
	}
	if req.Problem == "" {
		return nil, fmt.Errorf("problem is required")
	}

	exp := &cortex.Experience{
		ID:          fmt.Sprintf("ex-%s", uuid.New().String()[:8]),
		Title:       req.Title,
		Problem:     req.Problem,
		Hypothesis:  req.Hypothesis,
		Execution:   req.Execution,
		Result:      req.Result,
		Lessons:     req.Lessons,
		EvidenceIDs: req.EvidenceIDs,
		Status:      cortex.StatusPending,
		Confidence:  req.Confidence,
		Author:      req.Author,
		Tags:        req.Tags,
		CreatedAt:   time.Now(),
		UpdatedAt:   time.Now(),
	}

	if exp.Confidence == 0 {
		exp.Confidence = 0.5
	}

	if exp.EvidenceIDs == nil {
		exp.EvidenceIDs = []string{}
	}
	if exp.Tags == nil {
		exp.Tags = []string{}
	}

	if err := e.storage.Create(ctx, "experiences", exp.ID, exp); err != nil {
		return nil, fmt.Errorf("store experience: %w", err)
	}

	return exp, nil
}

func (e *Engine) Get(ctx context.Context, id string) (*cortex.Experience, error) {
	data, err := e.storage.Get(ctx, "experiences", id)
	if err != nil {
		return nil, err
	}

	raw, _ := jsonMarshal(data)
	var exp cortex.Experience
	if err := jsonUnmarshal(raw, &exp); err != nil {
		return nil, err
	}
	return &exp, nil
}

func (e *Engine) List(ctx context.Context, status string) ([]*cortex.Experience, error) {
	data, err := e.storage.List(ctx, "experiences", storage.Filters{Status: status, Limit: 100})
	if err != nil {
		return nil, err
	}

	var results []*cortex.Experience
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var exp cortex.Experience
		if err := jsonUnmarshal(raw, &exp); err == nil {
			results = append(results, &exp)
		}
	}
	return results, nil
}

func (e *Engine) Submit(ctx context.Context, id string) (*cortex.Experience, error) {
	exp, err := e.Get(ctx, id)
	if err != nil {
		return nil, err
	}

	if exp.Status != cortex.StatusPending {
		return nil, fmt.Errorf("experience %s is not pending (status: %s)", id, exp.Status)
	}

	exp.Status = cortex.StatusPending
	exp.UpdatedAt = time.Now()

	if err := e.storage.Update(ctx, "experiences", id, exp); err != nil {
		return nil, err
	}
	return exp, nil
}
