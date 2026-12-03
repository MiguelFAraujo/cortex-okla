package storage

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
)

type FileStorage struct {
	baseDir string
	mu      sync.RWMutex
}

func NewFileStorage(baseDir string) (*FileStorage, error) {
	collections := []string{"evidences", "experiences", "knowledge", "policy_rules", "audit_events"}
	for _, c := range collections {
		dir := filepath.Join(baseDir, c)
		if err := os.MkdirAll(dir, 0755); err != nil {
			return nil, fmt.Errorf("create collection dir %s: %w", c, err)
		}
	}
	return &FileStorage{baseDir: baseDir}, nil
}

func (f *FileStorage) collectionDir(collection string) string {
	return filepath.Join(f.baseDir, collection)
}

func (f *FileStorage) filePath(collection, id string) string {
	return filepath.Join(f.collectionDir(collection), id+".yaml")
}

func (f *FileStorage) Create(ctx context.Context, collection, id string, data any) error {
	f.mu.Lock()
	defer f.mu.Unlock()

	path := f.filePath(collection, id)
	if _, err := os.Stat(path); err == nil {
		return fmt.Errorf("entity %s/%s already exists", collection, id)
	}

	raw, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return fmt.Errorf("marshal data: %w", err)
	}
	return os.WriteFile(path, raw, 0644)
}

func (f *FileStorage) Get(ctx context.Context, collection, id string) (any, error) {
	f.mu.RLock()
	defer f.mu.RUnlock()

	path := f.filePath(collection, id)
	raw, err := os.ReadFile(path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, fmt.Errorf("not found: %s/%s", collection, id)
		}
		return nil, err
	}

	var result any
	if err := json.Unmarshal(raw, &result); err != nil {
		return nil, err
	}
	return result, nil
}

func (f *FileStorage) Update(ctx context.Context, collection, id string, data any) error {
	f.mu.Lock()
	defer f.mu.Unlock()

	path := f.filePath(collection, id)
	if _, err := os.Stat(path); os.IsNotExist(err) {
		return fmt.Errorf("not found: %s/%s", collection, id)
	}

	raw, err := json.MarshalIndent(data, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, raw, 0644)
}

func (f *FileStorage) Delete(ctx context.Context, collection, id string) error {
	f.mu.Lock()
	defer f.mu.Unlock()

	path := f.filePath(collection, id)
	if _, err := os.Stat(path); os.IsNotExist(err) {
		return fmt.Errorf("not found: %s/%s", collection, id)
	}
	return os.Remove(path)
}

func (f *FileStorage) List(ctx context.Context, collection string, filters Filters) ([]any, error) {
	f.mu.RLock()
	defer f.mu.RUnlock()

	dir := f.collectionDir(collection)
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	var results []any
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".yaml") {
			continue
		}

		raw, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			continue
		}

		var item any
		if err := json.Unmarshal(raw, &item); err != nil {
			continue
		}

		results = append(results, item)
	}

	if filters.Limit > 0 && len(results) > filters.Limit {
		results = results[:filters.Limit]
	}

	return results, nil
}

func (f *FileStorage) Search(ctx context.Context, collection, query string) ([]any, error) {
	f.mu.RLock()
	defer f.mu.RUnlock()

	dir := f.collectionDir(collection)
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	query = strings.ToLower(query)
	var results []any
	for _, entry := range entries {
		if entry.IsDir() || !strings.HasSuffix(entry.Name(), ".yaml") {
			continue
		}

		raw, err := os.ReadFile(filepath.Join(dir, entry.Name()))
		if err != nil {
			continue
		}

		if strings.Contains(strings.ToLower(string(raw)), query) {
			var item any
			if err := json.Unmarshal(raw, &item); err == nil {
				results = append(results, item)
			}
		}
	}

	sort.Slice(results, func(i, j int) bool {
		return fmt.Sprintf("%v", results[i]) < fmt.Sprintf("%v", results[j])
	})

	return results, nil
}
