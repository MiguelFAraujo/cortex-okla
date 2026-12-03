package workspace

import (
	"context"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sync"
	"time"
)

type Workspace struct {
	ID          string    `json:"id"`
	Name        string    `json:"name"`
	Slug        string    `json:"slug"`
	Description string    `json:"description,omitempty"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	Settings    Settings  `json:"settings"`
}

type Settings struct {
	Theme        string            `json:"theme,omitempty"`
	Language     string            `json:"language,omitempty"`
	CustomFields map[string]string `json:"custom_fields,omitempty"`
}

type Store struct {
	baseDir string
	mu      sync.RWMutex
}

func NewStore(baseDir string) *Store {
	return &Store{baseDir: baseDir}
}

func (s *Store) Create(ctx context.Context, ws Workspace) (*Workspace, error) {
	if ws.Slug == "" {
		return nil, fmt.Errorf("slug is required")
	}

	existing, _ := s.GetBySlug(ctx, ws.Slug)
	if existing != nil {
		return nil, fmt.Errorf("workspace with slug %s already exists", ws.Slug)
	}

	ws.ID = "ws-" + fmt.Sprintf("%d", time.Now().UnixNano())
	ws.CreatedAt = time.Now()
	ws.UpdatedAt = time.Now()

	if ws.Settings.Theme == "" {
		ws.Settings.Theme = "dark"
	}
	if ws.Settings.Language == "" {
		ws.Settings.Language = "pt-BR"
	}

	if err := s.saveWorkspace(ws); err != nil {
		return nil, err
	}

	return &ws, nil
}

func (s *Store) Get(ctx context.Context, id string) (*Workspace, error) {
	ws, err := s.loadWorkspace(id)
	if err != nil {
		return nil, fmt.Errorf("workspace not found")
	}
	return ws, nil
}

func (s *Store) GetBySlug(ctx context.Context, slug string) (*Workspace, error) {
	dir := filepath.Join(s.baseDir, "workspaces")
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, fmt.Errorf("workspace not found")
	}

	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		ws, err := s.loadWorkspace(entry.Name()[:len(entry.Name())-5])
		if err == nil && ws.Slug == slug {
			return ws, nil
		}
	}
	return nil, fmt.Errorf("workspace not found")
}

func (s *Store) List(ctx context.Context) ([]Workspace, error) {
	dir := filepath.Join(s.baseDir, "workspaces")
	entries, err := os.ReadDir(dir)
	if err != nil {
		return nil, err
	}

	var workspaces []Workspace
	for _, entry := range entries {
		if entry.IsDir() {
			continue
		}
		ws, err := s.loadWorkspace(entry.Name()[:len(entry.Name())-5])
		if err == nil {
			workspaces = append(workspaces, *ws)
		}
	}
	return workspaces, nil
}

func (s *Store) Update(ctx context.Context, ws Workspace) (*Workspace, error) {
	ws.UpdatedAt = time.Now()
	if err := s.saveWorkspace(ws); err != nil {
		return nil, err
	}
	return &ws, nil
}

func (s *Store) Delete(ctx context.Context, id string) error {
	path := filepath.Join(s.baseDir, "workspaces", id+".yaml")
	if _, err := os.Stat(path); os.IsNotExist(err) {
		return fmt.Errorf("not found")
	}
	return os.Remove(path)
}

func (s *Store) saveWorkspace(ws Workspace) error {
	dir := filepath.Join(s.baseDir, "workspaces")
	if err := os.MkdirAll(dir, 0755); err != nil {
		return err
	}

	path := filepath.Join(dir, ws.ID+".yaml")
	data, err := json.MarshalIndent(ws, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(path, data, 0644)
}

func (s *Store) loadWorkspace(id string) (*Workspace, error) {
	path := filepath.Join(s.baseDir, "workspaces", id+".yaml")
	data, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}

	var ws Workspace
	if err := json.Unmarshal(data, &ws); err != nil {
		return nil, err
	}
	return &ws, nil
}
