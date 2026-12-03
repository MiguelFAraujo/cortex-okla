package corpus

import (
	"context"
	"database/sql"
	"os"
	"path/filepath"
	"testing"
)

func fixtureDB(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	path := filepath.Join(dir, "cognitive.db")
	db, err := sql.Open("sqlite", "file:"+path)
	if err != nil {
		t.Fatalf("open fixture: %v", err)
	}
	defer db.Close()

	stmts := []string{
		`CREATE TABLE documents (
			id TEXT PRIMARY KEY, event_id TEXT, source TEXT, source_file TEXT,
			source_line INTEGER, timestamp TEXT, chat_name TEXT, text_original TEXT,
			text_normalized TEXT, exact_hash TEXT, token_json TEXT, quality REAL,
			cluster_id INTEGER, similarity REAL, created_at TEXT)`,
		`CREATE VIRTUAL TABLE documents_fts USING fts5(
			text_normalized, content='documents', content_rowid='rowid')`,
		`INSERT INTO documents (id,source,timestamp,text_normalized,quality,cluster_id) VALUES
			('d1','lab','2026-10-30T10:00:00+00:00','jellyfin import stalled for HARRY potter',30,7),
			('d2','lab','2026-10-30T10:05:00+00:00','jellyfin import stalled retry ok',60,7),
			('d3','telegram','2026-10-30T10:06:00+00:00','jellyfin chat gossip',90,8),
			('d4','lab','2026-10-30T10:07:00+00:00','jellyfin junk low quality',10,9),
			('d5','system','2026-10-30T10:08:00+00:00','bambi upload timed out',40,NULL)`,
		`INSERT INTO documents_fts(documents_fts) VALUES('rebuild')`,
	}
	for _, s := range stmts {
		if _, err := db.Exec(s); err != nil {
			t.Fatalf("fixture stmt: %v\n%s", err, s)
		}
	}
	return path
}

func openFixture(t *testing.T) *CognitiveIndex {
	t.Helper()
	idx, err := OpenCognitive(CognitiveOptions{
		Path:          fixtureDB(t),
		MinQuality:    25,
		Sources:       []string{"lab", "system", "github", "n8n", "content"},
		MaxResultSize: 20,
	})
	if err != nil {
		t.Fatalf("open cognitive: %v", err)
	}
	t.Cleanup(func() { idx.Close() })
	return idx
}

func TestCognitiveSearchDedupesByCluster(t *testing.T) {
	idx := openFixture(t)
	res, err := idx.Search(context.Background(), "jellyfin")
	if err != nil {
		t.Fatalf("search: %v", err)
	}
	if len(res) != 1 {
		t.Fatalf("want 1 cluster (dupes collapsed), got %d: %+v", len(res), res)
	}
	if res[0].Confidence != 0.6 {
		t.Fatalf("want best-of-cluster quality 0.6, got %v", res[0].Confidence)
	}
	if res[0].ID != "corpus-c7" {
		t.Fatalf("unexpected public id %q", res[0].ID)
	}
}

func TestCognitiveSearchExcludesFilteredSources(t *testing.T) {
	idx := openFixture(t)
	res, err := idx.Search(context.Background(), "jellyfin chat")
	if err != nil {
		t.Fatalf("search: %v", err)
	}
	for _, k := range res {
		if len(k.Tags) > 0 && k.Tags[0] == "telegram" {
			t.Fatalf("telegram document leaked into results: %+v", k)
		}
	}
}

func TestCognitiveSearchQualityFloor(t *testing.T) {
	idx := openFixture(t)
	res, err := idx.Search(context.Background(), "junk")
	if err != nil {
		t.Fatalf("search: %v", err)
	}
	if len(res) != 0 {
		t.Fatalf("quality floor 25 should drop q=10, got %+v", res)
	}
}

func TestCognitiveSearchPrefixAndHostileInput(t *testing.T) {
	idx := openFixture(t)
	res, err := idx.Search(context.Background(), "jelly")
	if err != nil || len(res) != 1 {
		t.Fatalf("prefix query failed: n=%d err=%v", len(res), err)
	}
	for _, q := range []string{"", "   ", "***", `"'; DROP TABLE documents;--`, "a"} {
		if _, err := idx.Search(context.Background(), q); err != nil {
			t.Fatalf("hostile query %q returned error: %v", q, err)
		}
	}
}

func TestCognitiveGetByPublicID(t *testing.T) {
	idx := openFixture(t)
	k, err := idx.Get(context.Background(), "corpus-c7")
	if err != nil {
		t.Fatalf("get: %v", err)
	}
	if k.Content == "" || k.Status != "observed" {
		t.Fatalf("unexpected knowledge %+v", k)
	}
	if _, err := idx.Get(context.Background(), "corpus-unknown"); err == nil {
		t.Fatal("want error for unknown id")
	}
}

func TestCognitiveRecentDedupes(t *testing.T) {
	idx := openFixture(t)
	res, err := idx.Recent(context.Background(), 10)
	if err != nil {
		t.Fatalf("recent: %v", err)
	}
	seen := map[string]bool{}
	for _, k := range res {
		if seen[k.ID] {
			t.Fatalf("duplicate id in recent: %s", k.ID)
		}
		seen[k.ID] = true
	}
	if len(res) != 2 {
		t.Fatalf("want 2 deduped clusters (telegram and q<25 dropped), got %d", len(res))
	}
}

func TestCognitiveReadOnlyNeverWrites(t *testing.T) {
	idx := openFixture(t)
	if _, err := idx.db.Exec("DELETE FROM documents"); err == nil {
		t.Fatal("read-only index accepted a write")
	}
}

func TestOpenCognitiveMissingFileIsReported(t *testing.T) {
	if _, err := OpenCognitive(CognitiveOptions{Path: "/nonexistent/cognitive.db"}); err == nil {
		t.Fatal("want error for missing db")
	}
}

func TestLiveCognitiveDBSmoke(t *testing.T) {
	path := os.Getenv("CORTEX_CORPUS_DB")
	if path == "" {
		t.Skip("CORTEX_CORPUS_DB is not configured")
	}
	if _, err := os.Stat(path); err != nil {
		t.Skip("live cognitive.db not present")
	}
	idx, err := OpenCognitive(CognitiveOptions{Path: path, MinQuality: 25, Sources: []string{"lab", "system", "content", "github", "n8n"}})
	if err != nil {
		t.Fatalf("open live: %v", err)
	}
	defer idx.Close()
	res, err := idx.Search(context.Background(), "jellyfin")
	if err != nil {
		t.Fatalf("live search: %v", err)
	}
	if len(res) == 0 {
		t.Fatal("live corpus returned 0 results for jellyfin")
	}
	if len(res) > 20 {
		t.Fatalf("limit not applied: %d", len(res))
	}
	for _, k := range res {
		if k.Confidence*100 < 25 {
			t.Fatalf("quality floor violated: %v", k.Confidence)
		}
	}
}
