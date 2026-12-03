package evidence

import (
	"context"
	"fmt"
	"time"

	cortex "cortex-api/domain"
	"cortex-api/storage"
	"github.com/google/uuid"
)

type Store struct {
	storage storage.Storage
}

func NewStore(s storage.Storage) *Store {
	return &Store{storage: s}
}

type CreateRequest struct {
	Title      string            `json:"title"`
	Content    string            `json:"content"`
	Source     string            `json:"source"`
	SourceType string            `json:"source_type"`
	Confidence float64           `json:"confidence"`
	Tags       []string          `json:"tags"`
	Metadata   map[string]string `json:"metadata"`
}

func (s *Store) Create(ctx context.Context, req CreateRequest) (*cortex.Evidence, error) {
	if req.Title == "" {
		return nil, fmt.Errorf("title is required")
	}
	if req.Content == "" {
		return nil, fmt.Errorf("content is required")
	}

	evidence := &cortex.Evidence{
		ID:         fmt.Sprintf("ev-%s", uuid.New().String()[:8]),
		Title:      req.Title,
		Content:    req.Content,
		Source:     req.Source,
		SourceType: req.SourceType,
		Confidence: req.Confidence,
		Status:     "active",
		Tags:       req.Tags,
		Metadata:   req.Metadata,
		CreatedAt:  time.Now(),
		UpdatedAt:  time.Now(),
	}

	if evidence.Confidence == 0 {
		evidence.Confidence = 0.5
	}

	if evidence.Tags == nil {
		evidence.Tags = []string{}
	}
	if evidence.Metadata == nil {
		evidence.Metadata = map[string]string{}
	}

	if err := s.storage.Create(ctx, "evidences", evidence.ID, evidence); err != nil {
		return nil, fmt.Errorf("store evidence: %w", err)
	}

	return evidence, nil
}

func (s *Store) Get(ctx context.Context, id string) (*cortex.Evidence, error) {
	data, err := s.storage.Get(ctx, "evidences", id)
	if err != nil {
		return nil, err
	}

	raw, _ := jsonMarshal(data)
	var evidence cortex.Evidence
	if err := jsonUnmarshal(raw, &evidence); err != nil {
		return nil, err
	}
	return &evidence, nil
}

func (s *Store) List(ctx context.Context, status string) ([]*cortex.Evidence, error) {
	data, err := s.storage.List(ctx, "evidences", storage.Filters{Status: status, Limit: 100})
	if err != nil {
		return nil, err
	}

	var results []*cortex.Evidence
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var e cortex.Evidence
		if err := jsonUnmarshal(raw, &e); err == nil {
			results = append(results, &e)
		}
	}
	return results, nil
}

func (s *Store) Search(ctx context.Context, query string) ([]*cortex.Evidence, error) {
	data, err := s.storage.Search(ctx, "evidences", query)
	if err != nil {
		return nil, err
	}

	var results []*cortex.Evidence
	for _, item := range data {
		raw, _ := jsonMarshal(item)
		var e cortex.Evidence
		if err := jsonUnmarshal(raw, &e); err == nil {
			results = append(results, &e)
		}
	}
	return results, nil
}
