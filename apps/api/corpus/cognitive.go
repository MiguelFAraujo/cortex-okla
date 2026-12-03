package corpus

import (
	"context"
	"database/sql"
	"fmt"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
	"unicode"

	cortex "cortex-api/domain"

	_ "modernc.org/sqlite"
)

// CognitiveIndex is a read-only view over the cognitive-curator store
// (cognitive.db). It exposes the observed corpus (documents + FTS5) that the
// legacy knowledge collection never received. It never writes.
type CognitiveIndex struct {
	db        *sql.DB
	path      string
	minScore  float64
	sources   []string
	maxResult int
}

// CognitiveOptions configures the read-only cognitive index.
type CognitiveOptions struct {
	Path          string
	MinQuality    float64
	Sources       []string
	MaxResultSize int
}

// OpenCognitive opens cognitive.db read-only. A missing or unreadable file is
// not fatal for the API: the caller falls back to the legacy store.
func OpenCognitive(opts CognitiveOptions) (*CognitiveIndex, error) {
	if strings.TrimSpace(opts.Path) == "" {
		return nil, fmt.Errorf("empty cognitive db path")
	}
	if _, err := os.Stat(opts.Path); err != nil {
		return nil, fmt.Errorf("cognitive db: %w", err)
	}
	dsn := "file:" + url.PathEscape(opts.Path) + "?mode=ro&_pragma=busy_timeout(3000)&_pragma=query_only(1)"
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open cognitive db: %w", err)
	}
	db.SetMaxOpenConns(3)
	db.SetConnMaxIdleTime(time.Minute)
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	if err := db.PingContext(ctx); err != nil {
		db.Close()
		return nil, fmt.Errorf("ping cognitive db: %w", err)
	}
	if opts.MaxResultSize <= 0 {
		opts.MaxResultSize = 20
	}
	idx := &CognitiveIndex{
		db:        db,
		path:      opts.Path,
		minScore:  opts.MinQuality,
		sources:   append([]string(nil), opts.Sources...),
		maxResult: opts.MaxResultSize,
	}
	if err := idx.checkSchema(ctx); err != nil {
		db.Close()
		return nil, err
	}
	return idx, nil
}

func (c *CognitiveIndex) checkSchema(ctx context.Context) error {
	var n int
	err := c.db.QueryRowContext(ctx,
		"SELECT count(*) FROM sqlite_master WHERE name IN ('documents','documents_fts')").Scan(&n)
	if err != nil {
		return fmt.Errorf("inspect cognitive db: %w", err)
	}
	if n != 2 {
		return fmt.Errorf("cognitive db missing documents/documents_fts")
	}
	return nil
}

// Path reports the backing file (useful for status output, never the content).
func (c *CognitiveIndex) Path() string { return c.path }

// Close releases the read-only handle.
func (c *CognitiveIndex) Close() error {
	if c == nil || c.db == nil {
		return nil
	}
	return c.db.Close()
}

// Stats returns counters used by /cognitive/status consumers.
func (c *CognitiveIndex) Stats(ctx context.Context) (map[string]any, error) {
	var docs, clusters int
	var avg sql.NullFloat64
	if err := c.db.QueryRowContext(ctx, "SELECT count(*) FROM documents").Scan(&docs); err != nil {
		return nil, err
	}
	if err := c.db.QueryRowContext(ctx, "SELECT count(DISTINCT cluster_id) FROM documents").Scan(&clusters); err != nil {
		return nil, err
	}
	if err := c.db.QueryRowContext(ctx, "SELECT avg(quality) FROM documents").Scan(&avg); err != nil {
		return nil, err
	}
	return map[string]any{
		"documents":       docs,
		"clusters":        clusters,
		"average_quality": avg.Float64,
		"min_quality":     c.minScore,
		"sources":         c.sources,
	}, nil
}

// Search runs an FTS5 query, collapses duplicates by cluster and applies the
// quality floor. Returns an empty slice (never an error) when the query has no
// usable tokens; returns an error only when the store itself fails.
func (c *CognitiveIndex) Search(ctx context.Context, query string) ([]*cortex.Knowledge, error) {
	match := ftsMatch(query)
	if match == "" {
		return []*cortex.Knowledge{}, nil
	}
	srcClause, args := c.sourceClause()
	sqlText := `
WITH hits AS (
  SELECT d.cluster_id, d.id, d.source, d.timestamp, d.text_normalized, d.quality,
         bm25(documents_fts) AS score
  FROM documents_fts JOIN documents d ON d.rowid = documents_fts.rowid
  WHERE documents_fts MATCH ?` + srcClause + `
), best AS (
  SELECT *, ROW_NUMBER() OVER (
      PARTITION BY COALESCE(CAST(cluster_id AS TEXT), id)
      ORDER BY quality DESC, score ASC) AS rn
  FROM hits
)
SELECT cluster_id, id, source, timestamp, text_normalized, quality
FROM best
WHERE rn = 1 AND quality >= ?
ORDER BY quality DESC
LIMIT ?`
	qargs := append([]any{match}, args...)
	qargs = append(qargs, c.minScore, c.maxResult)

	rows, err := c.db.QueryContext(ctx, sqlText, qargs...)
	if err != nil {
		return nil, fmt.Errorf("cognitive search: %w", err)
	}
	defer rows.Close()

	out := []*cortex.Knowledge{}
	for rows.Next() {
		var (
			cluster sql.NullInt64
			id      string
			source  sql.NullString
			ts      sql.NullString
			body    sql.NullString
			quality sql.NullFloat64
		)
		if err := rows.Scan(&cluster, &id, &source, &ts, &body, &quality); err != nil {
			return nil, err
		}
		out = append(out, buildKnowledge(cluster, id, source.String, ts.String, body.String, quality.Float64))
	}
	return out, rows.Err()
}

// Recent returns the freshest documents, deduplicated by cluster.
func (c *CognitiveIndex) Recent(ctx context.Context, limit int) ([]*cortex.Knowledge, error) {
	if limit <= 0 || limit > 100 {
		limit = 100
	}
	srcClause, args := c.sourceClause()
	sqlText := `
WITH hits AS (
  SELECT cluster_id, id, source, timestamp, text_normalized, quality
  FROM documents
  WHERE quality >= ?` + srcClause + `
), best AS (
  SELECT *, ROW_NUMBER() OVER (
      PARTITION BY COALESCE(CAST(cluster_id AS TEXT), id)
      ORDER BY timestamp DESC) AS rn
  FROM hits
)
SELECT cluster_id, id, source, timestamp, text_normalized, quality
FROM best WHERE rn = 1
ORDER BY timestamp DESC
LIMIT ?`
	qargs := append([]any{c.minScore}, args...)
	qargs = append(qargs, limit)

	rows, err := c.db.QueryContext(ctx, sqlText, qargs...)
	if err != nil {
		return nil, fmt.Errorf("cognitive recent: %w", err)
	}
	defer rows.Close()
	out := []*cortex.Knowledge{}
	for rows.Next() {
		var (
			cluster sql.NullInt64
			id      string
			source  sql.NullString
			ts      sql.NullString
			body    sql.NullString
			quality sql.NullFloat64
		)
		if err := rows.Scan(&cluster, &id, &source, &ts, &body, &quality); err != nil {
			return nil, err
		}
		out = append(out, buildKnowledge(cluster, id, source.String, ts.String, body.String, quality.Float64))
	}
	return out, rows.Err()
}

// Get resolves a document by its public id (corpus-<cluster> or corpus-<doc>).
func (c *CognitiveIndex) Get(ctx context.Context, publicID string) (*cortex.Knowledge, error) {
	raw := strings.TrimPrefix(publicID, "corpus-")
	if len(raw) > 1 && raw[0] == 'c' {
		if _, err := strconv.ParseInt(raw[1:], 10, 64); err == nil {
			raw = raw[1:]
		}
	}
	if raw == "" {
		return nil, fmt.Errorf("unknown corpus id %q", publicID)
	}
	srcClause, args := c.sourceClause()
	sqlText := `
SELECT cluster_id, id, source, timestamp, text_normalized, quality
FROM documents
WHERE (CAST(cluster_id AS TEXT) = ? OR id = ?)` + srcClause + `
ORDER BY quality DESC
LIMIT 1`
	qargs := append([]any{raw, raw}, args...)

	var (
		cluster sql.NullInt64
		id      string
		source  sql.NullString
		ts      sql.NullString
		body    sql.NullString
		quality sql.NullFloat64
	)
	err := c.db.QueryRowContext(ctx, sqlText, qargs...).
		Scan(&cluster, &id, &source, &ts, &body, &quality)
	if err == sql.ErrNoRows {
		return nil, fmt.Errorf("unknown corpus id %q", publicID)
	}
	if err != nil {
		return nil, err
	}
	return buildKnowledge(cluster, id, source.String, ts.String, body.String, quality.Float64), nil
}

func (c *CognitiveIndex) sourceClause() (string, []any) {
	if len(c.sources) == 0 {
		return "", nil
	}
	marks := make([]string, 0, len(c.sources))
	args := make([]any, 0, len(c.sources))
	for _, s := range c.sources {
		s = strings.TrimSpace(s)
		if s == "" {
			continue
		}
		marks = append(marks, "?")
		args = append(args, s)
	}
	if len(marks) == 0 {
		return "", nil
	}
	return " AND source IN (" + strings.Join(marks, ",") + ")", args
}

func buildKnowledge(cluster sql.NullInt64, id, source, ts, body string, quality float64) *cortex.Knowledge {
	publicID := "corpus-" + id
	if cluster.Valid {
		publicID = fmt.Sprintf("corpus-c%d", cluster.Int64)
	}
	created := time.Now().UTC()
	if t, err := time.Parse(time.RFC3339, ts); err == nil {
		created = t
	} else if t, err := time.Parse("2006-01-02T15:04:05", ts); err == nil {
		created = t
	}
	return &cortex.Knowledge{
		ID:         publicID,
		Title:      titleOf(body),
		Content:    body,
		Type:       "observation",
		Confidence: quality / 100,
		Status:     "observed",
		Tags:       []string{source},
		CreatedAt:  created,
		UpdatedAt:  created,
	}
}

func titleOf(body string) string {
	body = strings.TrimSpace(body)
	if body == "" {
		return "(sem texto)"
	}
	line := body
	if idx := strings.IndexByte(line, '\n'); idx >= 0 {
		line = line[:idx]
	}
	line = strings.TrimSpace(line)
	r := []rune(line)
	if len(r) > 100 {
		return string(r[:100]) + "..."
	}
	if line == "" {
		return "(sem texto)"
	}
	return line
}

// ftsMatch converts free text into a safe FTS5 prefix query. It never passes
// user punctuation through, so a malformed query cannot raise a syntax error.
func ftsMatch(query string) string {
	tokens := strings.FieldsFunc(strings.ToLower(query), func(r rune) bool {
		return !unicode.IsLetter(r) && !unicode.IsNumber(r)
	})
	if len(tokens) == 0 {
		return ""
	}
	if len(tokens) > 8 {
		tokens = tokens[:8]
	}
	parts := make([]string, 0, len(tokens))
	seen := map[string]bool{}
	for _, t := range tokens {
		if seen[t] || len([]rune(t)) < 2 {
			continue
		}
		seen[t] = true
		parts = append(parts, `"`+t+`"*`)
	}
	return strings.Join(parts, " AND ")
}
