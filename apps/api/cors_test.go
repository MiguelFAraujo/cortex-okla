package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestCORSMiddlewareAllowsLocalAppAndRejectsOtherOrigins(t *testing.T) {
	t.Setenv("CORTEX_ALLOWED_ORIGINS", "")
	called := false
	handler := corsMiddleware(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		called = true
		w.WriteHeader(http.StatusNoContent)
	}))

	allowed := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	allowed.Header.Set("Origin", "http://localhost:3000")
	allowedResponse := httptest.NewRecorder()
	handler.ServeHTTP(allowedResponse, allowed)
	if allowedResponse.Code != http.StatusNoContent || allowedResponse.Header().Get("Access-Control-Allow-Origin") != "http://localhost:3000" || !called {
		t.Fatalf("local origin should be allowed: status=%d headers=%v called=%v", allowedResponse.Code, allowedResponse.Header(), called)
	}

	called = false
	blocked := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	blocked.Header.Set("Origin", "https://untrusted.example")
	blockedResponse := httptest.NewRecorder()
	handler.ServeHTTP(blockedResponse, blocked)
	if blockedResponse.Code != http.StatusForbidden || called || blockedResponse.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatalf("untrusted origin should be rejected: status=%d headers=%v called=%v", blockedResponse.Code, blockedResponse.Header(), called)
	}
}

func TestCORSMiddlewareAllowsNonBrowserClients(t *testing.T) {
	t.Setenv("CORTEX_ALLOWED_ORIGINS", "")
	handler := corsMiddleware(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		w.WriteHeader(http.StatusNoContent)
	}))
	request := httptest.NewRequest(http.MethodGet, "/api/v1/health", nil)
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, request)
	if response.Code != http.StatusNoContent {
		t.Fatalf("request without Origin should be allowed: status=%d", response.Code)
	}
	if response.Header().Get("Access-Control-Allow-Origin") != "" {
		t.Fatal("server should not add CORS headers to requests without an Origin")
	}
}
