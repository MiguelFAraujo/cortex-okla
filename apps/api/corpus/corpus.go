package corpus

import (
	"context"
	"fmt"
	"log"
	"strings"
	"time"

	cortex "cortex-api/domain"
	"cortex-api/storage"
	"github.com/google/uuid"
)

type Corpus struct {
	storage   storage.Storage
	cognitive *CognitiveIndex
}

func NewCorpus(s storage.Storage) *Corpus {
	return &Corpus{storage: s}
}

// SetCognitiveIndex attaches the read-only observed corpus. It is optional:
// without it the legacy knowledge collection keeps serving as before.
func (c *Corpus) SetCognitiveIndex(idx *CognitiveIndex) {
	c.cognitive = idx
}

// Cognitive reports the attached observed-corpus index, if any.
func (c *Corpus) Cognitive() *CognitiveIndex {
	if c == nil {
		return nil
	}
	return c.cognitive
}

type PromoteRequest struct {
	ExperienceID string `json:"experience_id"`
}

func (c *Corpus) Promote(ctx context.Context, req PromoteRequest) (*cortex.Knowledge, error) {
	data, err := c.storage.Get(ctx, "experiences", req.ExperienceID)
	if err != nil {
		return nil, fmt.Errorf("get experience: %w", err)
	}

	raw, _ := jsonMarshal(data)
	var exp cortex.Experience
	if err := jsonUnmarshal(raw, &exp); err != nil {
		return nil, err
	}

	if exp.Status != cortex.StatusApproved {
		return nil, fmt.Errorf("experience %s is not approved (status: %s)", req.ExperienceID, exp.Status)
	}

	knowledgeType := cortex.KnowledgeTypeExperience
	if exp.Lessons != "" {
		knowledgeType = cortex.KnowledgeTypeProcedure
	}

	knowledge := &cortex.Knowledge{
		ID:           fmt.Sprintf("kn-%s", uuid.New().String()[:8]),
		Title:        exp.Title,
		Content:      fmt.Sprintf("Problem: %s\nHypothesis: %s\nResult: %s\nLessons: %s", exp.Problem, exp.Hypothesis, exp.Result, exp.Lessons),
		Type:         knowledgeType,
		Confidence:   exp.Confidence,
		SourceExpIDs: []string{exp.ID},
		SourceEvIDs:  exp.EvidenceIDs,
		ReuseCount:   0,
		Status:       "active",
		Tags:         exp.Tags,
		CreatedAt:    time.Now(),
		UpdatedAt:    time.Now(),
	}

	if err := c.storage.Create(ctx, "knowledge", knowledge.ID, knowledge); err != nil {
		return nil, fmt.Errorf("store knowledge: %w", err)
	}

	exp.Status = cortex.StatusMerged
	exp.UpdatedAt = time.Now()
	c.storage.Update(ctx, "experiences", exp.ID, exp)

	return knowledge, nil
}

func (c *Corpus) Get(ctx context.Context, id string) (*cortex.Knowledge, error) {
	if strings.HasPrefix(id, "corpus-") && c.cognitive != nil {
		return c.cognitive.Get(ctx, id)
	}
	data, err := c.storage.Get(ctx, "knowledge", id)
	if err != nil {
		return nil, err
	}

	raw, _ := jsonMarshal(data)
	var k cortex.Knowledge
	if err := jsonUnmarshal(raw, &k); err != nil {
		return nil, err
	}
	return &k, nil
}

func (c *Corpus) List(ctx context.Context, knowledgeType string) ([]*cortex.Knowledge, error) {
	data, err := c.storage.List(ctx, "knowledge", storage.Filters{Type: knowledgeType, Limit: 100})
	if err != nil {
		return nil, err
	}

	var results []*cortex.Knowledge
	if c.cognitive != nil {
		recent, cogErr := c.cognitive.Recent(ctx, 50)
		if cogErr == nil {
			results = append(results, recent...)
		}
	}
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var k cortex.Knowledge
		if err := jsonUnmarshal(raw, &k); err == nil {
			results = append(results, &k)
		}
	}
	return results, nil
}

func (c *Corpus) Search(ctx context.Context, query string) ([]*cortex.Knowledge, error) {
	if c.cognitive != nil {
		results, err := c.cognitive.Search(ctx, query)
		if err != nil {
			// Observed corpus failure must not blind the API: fall through to
			// the curated knowledge collection.
			log.Printf("cognitive search failed, falling back to knowledge: %v", err)
		} else {
			return results, nil
		}
	}
	data, err := c.storage.Search(ctx, "knowledge", query)
	if err != nil {
		return nil, err
	}

	var results []*cortex.Knowledge
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var k cortex.Knowledge
		if err := jsonUnmarshal(raw, &k); err == nil {
			results = append(results, &k)
		}
	}
	return results, nil
}

func (c *Corpus) RecordReuse(ctx context.Context, id string) error {
	k, err := c.Get(ctx, id)
	if err != nil {
		return err
	}

	k.ReuseCount++
	now := time.Now()
	k.LastReusedAt = &now
	k.UpdatedAt = time.Now()

	return c.storage.Update(ctx, "knowledge", id, k)
}
