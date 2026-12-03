package reuse

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"

	cortex "cortex-api/domain"
)

type Assistant struct {
	corpusSearch func(ctx context.Context, query string) ([]*cortex.Knowledge, error)
	recordReuse  func(ctx context.Context, id string) error
	apiKey       string
	baseURL      string
	model        string
}

type ChatMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type ChatRequest struct {
	Model       string        `json:"model"`
	Messages    []ChatMessage `json:"messages"`
	Temperature float64       `json:"temperature,omitempty"`
	MaxTokens   int           `json:"max_tokens,omitempty"`
	Stream      bool          `json:"stream"`
}

type ChatResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
}

type QueryRequest struct {
	Question   string `json:"question"`
	MaxResults int    `json:"max_results,omitempty"`
}

type QueryResponse struct {
	Answer     string              `json:"answer"`
	Sources    []*cortex.Knowledge `json:"sources"`
	Confidence float64             `json:"confidence"`
	Timestamp  time.Time           `json:"timestamp"`
}

func NewAssistant(
	corpusSearch func(ctx context.Context, query string) ([]*cortex.Knowledge, error),
	recordReuse func(ctx context.Context, id string) error,
	apiKey, baseURL, model string,
) *Assistant {
	return &Assistant{
		corpusSearch: corpusSearch,
		recordReuse:  recordReuse,
		apiKey:       apiKey,
		baseURL:      baseURL,
		model:        model,
	}
}

func (a *Assistant) Query(ctx context.Context, req QueryRequest) (*QueryResponse, error) {
	if req.Question == "" {
		return nil, fmt.Errorf("question is required")
	}
	if req.MaxResults == 0 {
		req.MaxResults = 5
	}

	// Search corpus for relevant knowledge
	sources, err := a.corpusSearch(ctx, req.Question)
	if err != nil {
		return nil, fmt.Errorf("search corpus: %w", err)
	}

	if len(sources) > req.MaxResults {
		sources = sources[:req.MaxResults]
	}

	// Build context from knowledge
	context := buildContext(sources)

	// Query LLM via OmniRoute
	answer, err := a.queryLLM(ctx, req.Question, context)
	if err != nil {
		return nil, fmt.Errorf("query LLM: %w", err)
	}

	// Record reuse for each source
	for _, s := range sources {
		a.recordReuse(ctx, s.ID)
	}

	// Calculate confidence based on source count and reuse
	confidence := calculateConfidence(sources)

	return &QueryResponse{
		Answer:     answer,
		Sources:    sources,
		Confidence: confidence,
		Timestamp:  time.Now(),
	}, nil
}

func (a *Assistant) queryLLM(ctx context.Context, question, context string) (string, error) {
	systemPrompt := `You are Cortex OKLA's Knowledge Assistant. You answer questions using ONLY the provided knowledge base context.

Rules:
1. Only use information from the provided context
2. If the context doesn't contain enough information, say so
3. Always cite which knowledge items you used
4. Be concise and direct
5. If multiple sources conflict, mention the conflict

Format your response with:
- Direct answer
- Sources used (by ID)
- Confidence level (high/medium/low)`

	userPrompt := fmt.Sprintf("Context from Knowledge Base:\n%s\n\nQuestion: %s", context, question)

	reqBody := ChatRequest{
		Messages: []ChatMessage{
			{Role: "system", Content: systemPrompt},
			{Role: "user", Content: userPrompt},
		},
		Model:       a.model,
		Temperature: 0.3,
		MaxTokens:   1000,
		Stream:      false,
	}

	body, err := json.Marshal(reqBody)
	if err != nil {
		return "", err
	}

	url := a.baseURL + "/chat/completions"
	if a.model != "" {
		url = a.baseURL + "/chat/completions"
	}

	httpReq, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(body))
	if err != nil {
		return "", err
	}

	httpReq.Header.Set("Content-Type", "application/json")
	if a.apiKey != "" {
		httpReq.Header.Set("Authorization", "Bearer "+a.apiKey)
	}

	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("LLM request failed: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", err
	}

	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("LLM returned status %d: %s", resp.StatusCode, string(respBody))
	}

	var chatResp ChatResponse
	if err := json.Unmarshal(respBody, &chatResp); err != nil {
		return "", err
	}

	if len(chatResp.Choices) == 0 {
		return "", fmt.Errorf("no response from LLM")
	}

	return chatResp.Choices[0].Message.Content, nil
}

func buildContext(sources []*cortex.Knowledge) string {
	if len(sources) == 0 {
		return "No relevant knowledge found in the corpus."
	}

	ctx := "=== KNOWLEDGE BASE ===\n\n"
	for i, s := range sources {
		ctx += fmt.Sprintf("--- Knowledge #%d (ID: %s, Type: %s, Confidence: %.2f) ---\n", i+1, s.ID, s.Type, s.Confidence)
		ctx += fmt.Sprintf("Title: %s\n", s.Title)
		ctx += fmt.Sprintf("Content:\n%s\n\n", s.Content)
	}
	return ctx
}

func calculateConfidence(sources []*cortex.Knowledge) float64 {
	if len(sources) == 0 {
		return 0
	}

	total := 0.0
	for _, s := range sources {
		total += s.Confidence
	}
	avg := total / float64(len(sources))

	// Boost confidence if multiple sources agree
	if len(sources) >= 3 {
		avg *= 1.1
	}
	if avg > 1 {
		avg = 1
	}

	return avg
}
