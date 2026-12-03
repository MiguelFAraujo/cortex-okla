package storage

import "context"

type Filters struct {
	Status string
	Type   string
	Author string
	Tags   []string
	After  string
	Limit  int
	Offset int
}

type Storage interface {
	Create(ctx context.Context, collection, id string, data any) error
	Get(ctx context.Context, collection, id string) (any, error)
	Update(ctx context.Context, collection, id string, data any) error
	Delete(ctx context.Context, collection, id string) error
	List(ctx context.Context, collection string, filters Filters) ([]any, error)
	Search(ctx context.Context, collection, query string) ([]any, error)
}
