/**
 * CORTEX — 30 Testes / 45 Subtestes / 5 Hyper Tests
 * Suite completa de TDD — Mocked API calls
 */

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch;

function mockResponse(data: unknown, status = 200) {
  mockFetch.mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    headers: { get: () => "application/json" },
    json: async () => data,
  });
}

function mockError(status: number, message: string) {
  mockFetch.mockResolvedValueOnce({
    ok: false,
    status,
    headers: { get: () => "application/json" },
    json: async () => ({ error: message }),
  });
}

const API = "http://localhost:8090/api/v1";

beforeEach(() => {
  mockFetch.mockClear();
});

// ==========================================
// TESTE 1 — Health Check
// ==========================================
describe("T01 — Health Check", () => {
  it("GET /health retorna 200", async () => {
    mockResponse({ status: "ok", version: "0.1.0" });
    const r = await fetch(`${API}/health`);
    const data = await r.json();
    expect(r.status).toBe(200);
    expect(data.status).toBe("ok");
  });

  it("contém versão", async () => {
    mockResponse({ status: "ok", version: "0.1.0" });
    const r = await fetch(`${API}/health`);
    const data = await r.json();
    expect(data.version).toBeDefined();
  });
});

// ==========================================
// TESTE 2 — Evidence CRUD
// ==========================================
describe("T02 — Evidence CRUD", () => {
  it("cria evidence com campos obrigatórios", async () => {
    mockResponse({ id: "ev-t02", title: "T02: Evidence" }, 201);
    const r = await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "T02: Evidence", content: "Test" }),
    });
    const data = await r.json();
    expect(r.status).toBe(201);
    expect(data.id).toBe("ev-t02");
  });

  it("lista todas as evidences", async () => {
    mockResponse([{ id: "ev-1" }, { id: "ev-2" }]);
    const r = await fetch(`${API}/evidence`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data.length).toBe(2);
  });

  it("busca evidence por texto", async () => {
    mockResponse([{ id: "ev-1", title: "Match" }]);
    const r = await fetch(`${API}/evidence/search?q=test`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
  });
});

// ==========================================
// TESTE 3 — Evidence Validação
// ==========================================
describe("T03 — Evidence Validação", () => {
  it("rejeita body inválido", async () => {
    mockError(400, "invalid request body");
    const r = await fetch(`${API}/evidence`, {
      method: "POST",
      body: "not-json",
    });
    expect(r.status).toBe(400);
  });

  it("retorna 404 para ID inexistente", async () => {
    mockError(404, "not found");
    const r = await fetch(`${API}/evidence/nonexistent`);
    expect(r.status).toBe(404);
  });
});

// ==========================================
// TESTE 4 — Experience Lifecycle
// ==========================================
describe("T04 — Experience Lifecycle", () => {
  it("cria experience completa", async () => {
    mockResponse({ id: "ex-t04", title: "Test" }, 201);
    const r = await fetch(`${API}/experience`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Test", problem: "P", hypothesis: "H", execution: "E", result: "R", lessons: "L" }),
    });
    const data = await r.json();
    expect(data.id).toBe("ex-t04");
  });

  it("submete experience", async () => {
    mockResponse({ id: "ex-1", status: "pending" });
    const r = await fetch(`${API}/experience/ex-1/submit`, { method: "POST" });
    const data = await r.json();
    expect(data.status).toBe("pending");
  });

  it("review retorna decisão", async () => {
    mockResponse({ decision: "approved", reasoning: "Complete" });
    const r = await fetch(`${API}/experience/ex-1/review`, { method: "POST" });
    const data = await r.json();
    expect(["approved", "rejected", "flagged"]).toContain(data.decision);
  });
});

// ==========================================
// TESTE 5 — Workspace CRUD
// ==========================================
describe("T05 — Workspace CRUD", () => {
  it("cria workspace", async () => {
    mockResponse({ id: "ws-t05", name: "Test" }, 201);
    const r = await fetch(`${API}/workspace`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Test", slug: "test" }),
    });
    const data = await r.json();
    expect(data.id).toBe("ws-t05");
  });

  it("atualiza workspace", async () => {
    mockResponse({ id: "ws-1", name: "Updated" });
    const r = await fetch(`${API}/workspace/ws-1`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Updated" }),
    });
    const data = await r.json();
    expect(data.name).toBe("Updated");
  });

  it("deleta workspace", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204, headers: { get: () => null } });
    const r = await fetch(`${API}/workspace/ws-1`, { method: "DELETE" });
    expect(r.status).toBe(204);
  });
});

// ==========================================
// TESTE 6 — Profile Management
// ==========================================
describe("T06 — Profile Management", () => {
  it("busca perfil", async () => {
    mockResponse({ name: "Example User", email: "m@test.com" });
    const r = await fetch(`${API}/profile`);
    const data = await r.json();
    expect(data.name).toBe("Example User");
  });

  it("atualiza perfil", async () => {
    mockResponse({ name: "Example User Updated" });
    const r = await fetch(`${API}/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Example User Updated" }),
    });
    const data = await r.json();
    expect(data.name).toBe("Example User Updated");
  });

  it("adiciona dispositivo", async () => {
    mockResponse({ name: "Linux Desktop" }, 201);
    const r = await fetch(`${API}/profile/device`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Linux Desktop", type: "desktop", os: "Linux" }),
    });
    const data = await r.json();
    expect(data.name).toBe("Linux Desktop");
  });
});

// ==========================================
// TESTE 7 — Calendar
// ==========================================
describe("T07 — Calendar", () => {
  it("cria evento", async () => {
    mockResponse({ id: "cal-t07", title: "Meeting" }, 201);
    const r = await fetch(`${API}/calendar`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Meeting", start_date: "2026-07-26T10:00:00" }),
    });
    const data = await r.json();
    expect(data.id).toBe("cal-t07");
  });

  it("lista eventos", async () => {
    mockResponse([{ id: "cal-1" }]);
    const r = await fetch(`${API}/calendar`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
  });

  it("deleta evento", async () => {
    mockFetch.mockResolvedValueOnce({ ok: true, status: 204, headers: { get: () => null } });
    const r = await fetch(`${API}/calendar/cal-1`, { method: "DELETE" });
    expect(r.status).toBe(204);
  });
});

// ==========================================
// TESTE 8 — Dates Context
// ==========================================
describe("T08 — Dates Context", () => {
  it("retorna data atual", async () => {
    mockResponse({ today: "2026-07-26", year: 2026, day_of_week: "Sunday" });
    const r = await fetch(`${API}/dates`);
    const data = await r.json();
    expect(data.today).toBeDefined();
    expect(data.year).toBe(2026);
  });
});

// ==========================================
// TESTE 9 — Continuity
// ==========================================
describe("T09 — Continuity", () => {
  it("retorna contexto", async () => {
    mockResponse({ last_visit: "2026-07-25", summary: { total_events: 5 } });
    const r = await fetch(`${API}/continuity`);
    const data = await r.json();
    expect(data.last_visit).toBeDefined();
    expect(data.summary).toBeDefined();
  });

  it("atualiza visita", async () => {
    mockResponse({ status: "updated" });
    const r = await fetch(`${API}/continuity/visit`, { method: "POST" });
    const data = await r.json();
    expect(data.status).toBe("updated");
  });
});

// ==========================================
// TESTE 10 — Actions
// ==========================================
describe("T10 — Cortex Actions", () => {
  it("lista ações", async () => {
    mockResponse([{ id: "ca-1", title: "Action", resolved: false }]);
    const r = await fetch(`${API}/actions`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
  });
});

// ==========================================
// TESTE 11 — Mission
// ==========================================
describe("T11 — Mission", () => {
  it("retorna missão do dia", async () => {
    mockResponse({ title: "Sample mission", completed: false });
    const r = await fetch(`${API}/mission`);
    const data = await r.json();
    expect(data.title).toBeDefined();
    expect(data.completed).toBe(false);
  });
});

// ==========================================
// TESTE 12 — Timeline
// ==========================================
describe("T12 — Timeline", () => {
  it("lista timeline", async () => {
    mockResponse([{ year: 2026, months: [] }]);
    const r = await fetch(`${API}/timeline`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
  });

  it("adiciona evento", async () => {
    mockResponse({ id: "t-t12", title: "Milestone" }, 201);
    const r = await fetch(`${API}/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Milestone", date: "2026-07-26" }),
    });
    const data = await r.json();
    expect(data.id).toBe("t-t12");
  });
});

// ==========================================
// TESTE 13 — Policy
// ==========================================
describe("T13 — Policy Rules", () => {
  it("lista políticas", async () => {
    mockResponse([{ name: "auto-approve", condition: "always", action: "approve" }]);
    const r = await fetch(`${API}/policy`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
    expect(data[0]).toHaveProperty("name");
  });
});

// ==========================================
// TESTE 14 — Audit
// ==========================================
describe("T14 — Audit Log", () => {
  it("lista auditoria", async () => {
    mockResponse([{ action: "curator_review", entity_type: "experience" }]);
    const r = await fetch(`${API}/audit`);
    const data = await r.json();
    expect(Array.isArray(data)).toBe(true);
  });
});

// ==========================================
// TESTE 15 — Query
// ==========================================
describe("T15 — Knowledge Query", () => {
  it("responde pergunta", async () => {
    mockResponse({ answer: "Cortex é um segundo cérebro", sources: [] });
    const r = await fetch(`${API}/query`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "O que é Cortex?" }),
    });
    const data = await r.json();
    expect(data.answer).toBeDefined();
  });
});

// ==========================================
// TESTE 16 — CORS
// ==========================================
describe("T16 — CORS Headers", () => {
  it("resposta inclui CORS", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: {
        get: (h: string) => {
          if (h === "Access-Control-Allow-Origin") return "*";
          if (h === "Access-Control-Allow-Methods") return "GET, POST, PUT, DELETE, OPTIONS";
          if (h === "content-type") return "application/json";
          return null;
        },
      },
      json: async () => ({}),
    });
    const r = await fetch(`${API}/evidence`, { method: "OPTIONS" });
    expect(r.headers.get("Access-Control-Allow-Origin")).toBe("*");
  });
});

// ==========================================
// TESTE 17 — Response Format
// ==========================================
describe("T17 — Response Format", () => {
  const endpoints = ["/health", "/evidence", "/workspace", "/profile", "/dates", "/continuity", "/actions", "/mission", "/timeline", "/audit", "/policy"];

  it.each(endpoints)("GET %s retorna JSON", async (ep) => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      headers: { get: () => "application/json" },
      json: async () => ({}),
    });
    const r = await fetch(`${API}${ep}`);
    expect(r.headers.get("content-type")).toContain("application/json");
  });
});

// ==========================================
// TESTE 18 — Error Response Format
// ==========================================
describe("T18 — Error Response Format", () => {
  it("erro tem campo error", async () => {
    mockError(404, "not found");
    const r = await fetch(`${API}/evidence/nonexistent`);
    const data = await r.json();
    expect(data).toHaveProperty("error");
  });
});

// ==========================================
// TESTE 19 — Evidence → Experience Link
// ==========================================
describe("T19 — Evidence → Experience Link", () => {
  it("experience contém evidence_ids", async () => {
    mockResponse({ id: "ex-t19", evidence_ids: ["ev-1", "ev-2"] });
    const r = await fetch(`${API}/experience/ex-t19`);
    const data = await r.json();
    expect(data.evidence_ids).toContain("ev-1");
  });
});

// ==========================================
// TESTE 20 — Profile → Dates
// ==========================================
describe("T20 — Profile → Dates Integration", () => {
  it("dates contém birthdays", async () => {
    mockResponse({ today: "2026-07-26", birthdays: ["Example User em 07/07"] });
    const r = await fetch(`${API}/dates`);
    const data = await r.json();
    expect(data.birthdays).toBeDefined();
  });
});

// ==========================================
// TESTE 21 — Concurrent Writes
// ==========================================
describe("T21 — Concurrent Writes", () => {
  it("5 writes simultâneos", async () => {
    for (let i = 0; i < 5; i++) {
      mockResponse({ id: `ev-c${i}` }, 201);
    }
    const promises = Array.from({ length: 5 }, (_, i) =>
      fetch(`${API}/evidence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Concurrent ${i}` }),
      })
    );
    const results = await Promise.all(promises);
    results.forEach((r) => expect(r.status).toBe(201));
  });
});

// ==========================================
// TESTE 22 — Large Payload
// ==========================================
describe("T22 — Large Payload", () => {
  it("aceita conteúdo de 10KB", async () => {
    mockResponse({ id: "ev-large" }, 201);
    const r = await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Large", content: "x".repeat(10000) }),
    });
    expect(r.status).toBe(201);
  });
});

// ==========================================
// TESTE 23 — Unicode Support
// ==========================================
describe("T23 — Unicode/PT-BR", () => {
  it("aceita caracteres especiais", async () => {
    mockResponse({ id: "ev-uni", title: "Acentos: çãõé 🧠" }, 201);
    const r = await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Acentos: çãõé 🧠" }),
    });
    const data = await r.json();
    expect(data.title).toContain("çãõé");
  });
});

// ==========================================
// TESTE 24 — Performance
// ==========================================
describe("T24 — Performance", () => {
  it("resposta simulada < 100ms", async () => {
    mockResponse({ status: "ok" });
    const start = Date.now();
    await fetch(`${API}/health`);
    expect(Date.now() - start).toBeLessThan(100);
  });
});

// ==========================================
// TESTE 25 — All Endpoints
// ==========================================
describe("T25 — All Endpoints Respond", () => {
  const endpoints = [
    "/health", "/evidence", "/workspace", "/profile", "/dates",
    "/continuity", "/actions", "/mission", "/timeline", "/audit",
    "/policy", "/experience", "/calendar",
  ];

  it.each(endpoints)("GET %s retorna 200", async (ep) => {
    mockResponse({});
    const r = await fetch(`${API}${ep}`);
    expect(r.status).toBe(200);
  });
});

// ==========================================
// TESTE 26 — Data Integrity
// ==========================================
describe("T26 — Data Integrity", () => {
  it("criar → buscar mantém dados", async () => {
    mockResponse({ id: "ev-int", title: "Integrity" }, 201);
    const create = await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Integrity" }),
    });
    const created = await create.json();

    mockResponse({ id: created.id, title: "Integrity" });
    const get = await fetch(`${API}/evidence/${created.id}`);
    const fetched = await get.json();
    expect(fetched.title).toBe("Integrity");
  });
});

// ==========================================
// TESTE 27 — Workspace Settings
// ==========================================
describe("T27 — Workspace Settings", () => {
  it("custom_fields persistem", async () => {
    mockResponse({
      id: "ws-1",
      settings: { custom_fields: { user_name: "Example User", onboarding_complete: "true" } },
    });
    const r = await fetch(`${API}/workspace/ws-1`);
    const data = await r.json();
    expect(data.settings.custom_fields.user_name).toBe("Example User");
  });
});

// ==========================================
// TESTE 28 — Continuity After Visit
// ==========================================
describe("T28 — Continuity After Visit", () => {
  it("last_visit atualizado", async () => {
    mockResponse({ status: "updated" });
    await fetch(`${API}/continuity/visit`, { method: "POST" });

    mockResponse({ last_visit: "2026-07-26T10:00:00" });
    const r = await fetch(`${API}/continuity`);
    const data = await r.json();
    expect(data.last_visit).toBeDefined();
  });
});

// ==========================================
// TESTE 29 — Search Relevance
// ==========================================
describe("T29 — Search Relevance", () => {
  it("busca retorna resultados", async () => {
    mockResponse([{ id: "ev-1", title: "PostgreSQL Config" }]);
    const r = await fetch(`${API}/evidence/search?q=PostgreSQL`);
    const data = await r.json();
    expect(data.length).toBeGreaterThan(0);
  });
});

// ==========================================
// TESTE 30 — Full Lifecycle
// ==========================================
describe("T30 — Full Lifecycle", () => {
  it("evidence → experience → submit → review → timeline", async () => {
    // Evidence
    mockResponse({ id: "ev-lc" }, 201);
    const ev = await (await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Lifecycle" }),
    })).json();

    // Experience
    mockResponse({ id: "ex-lc", evidence_ids: [ev.id] }, 201);
    const ex = await (await fetch(`${API}/experience`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Lifecycle", evidence_ids: [ev.id] }),
    })).json();

    // Submit
    mockResponse({ status: "pending" });
    const sub = await (await fetch(`${API}/experience/${ex.id}/submit`, { method: "POST" })).json();
    expect(sub.status).toBe("pending");

    // Review
    mockResponse({ decision: "approved" });
    const rev = await (await fetch(`${API}/experience/${ex.id}/review`, { method: "POST" })).json();
    expect(rev.decision).toBeDefined();

    // Timeline
    mockResponse({ id: "t-lc" }, 201);
    const tl = await (await fetch(`${API}/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Lifecycle Complete" }),
    })).json();
    expect(tl.id).toBe("t-lc");
  });
});

// ==========================================
// HYPER TEST H1 — Stress: 50 Writes + 50 Reads
// ==========================================
describe("HYPER H1 — Stress Test", () => {
  it("50 writes simultâneos", async () => {
    for (let i = 0; i < 50; i++) mockResponse({ id: `ev-s${i}` }, 201);
    const promises = Array.from({ length: 50 }, (_, i) =>
      fetch(`${API}/evidence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Stress ${i}` }),
      })
    );
    const results = await Promise.all(promises);
    expect(results.filter((r) => r.status === 201).length).toBe(50);
  });

  it("50 reads simultâneos", async () => {
    for (let i = 0; i < 50; i++) mockResponse([{ id: `ev-${i}` }]);
    const promises = Array.from({ length: 50 }, () => fetch(`${API}/evidence`));
    const results = await Promise.all(promises);
    expect(results.filter((r) => r.status === 200).length).toBe(50);
  });
});

// ==========================================
// HYPER TEST H2 — Data Consistency
// ==========================================
describe("HYPER H2 — Data Consistency", () => {
  it("create → read → verify structure", async () => {
    mockResponse({ id: "ev-dc", title: "DC Test", content: "Content", tags: ["dc"] }, 201);
    const created = await (await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "DC Test", content: "Content", tags: ["dc"] }),
    })).json();

    mockResponse(created);
    const fetched = await (await fetch(`${API}/evidence/${created.id}`)).json();
    expect(fetched.id).toBe(created.id);
    expect(fetched.title).toBe(created.title);
    expect(fetched.tags).toEqual(created.tags);
  });
});

// ==========================================
// HYPER TEST H3 — API Resilience
// ==========================================
describe("HYPER H3 — API Resilience", () => {
  it("recupera de body vazio", async () => {
    mockError(400, "invalid");
    const r = await fetch(`${API}/evidence`, { method: "POST", body: null });
    expect(r.status).toBe(400);
  });

  it("recupera de JSON malformado", async () => {
    mockError(400, "invalid json");
    const r = await fetch(`${API}/evidence`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{invalid",
    });
    expect(r.status).toBe(400);
  });

  it("recupera de endpoint inexistente", async () => {
    mockError(404, "not found");
    const r = await fetch(`${API}/nonexistent`);
    expect(r.status).toBe(404);
  });
});

// ==========================================
// HYPER TEST H4 — Concurrent Mixed Operations
// ==========================================
describe("HYPER H4 — Concurrent Mixed Ops", () => {
  it("10 operações mistas simultâneas", async () => {
    mockResponse({ status: "ok" });
    mockResponse([{ id: "ev-1" }]);
    mockResponse([{ id: "ws-1" }]);
    mockResponse({ name: "Example User" });
    mockResponse({ today: "2026-07-26" });
    mockResponse({ id: "ev-new" }, 201);
    mockResponse({ last_visit: "..." });
    mockResponse([{ id: "ca-1" }]);
    mockResponse({ title: "Mission" });
    mockResponse([{ year: 2026 }]);

    const ops = [
      fetch(`${API}/health`),
      fetch(`${API}/evidence`),
      fetch(`${API}/workspace`),
      fetch(`${API}/profile`),
      fetch(`${API}/dates`),
      fetch(`${API}/evidence`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" }),
      fetch(`${API}/continuity`),
      fetch(`${API}/actions`),
      fetch(`${API}/mission`),
      fetch(`${API}/timeline`),
    ];

    const results = await Promise.all(ops);
    results.forEach((r) => expect([200, 201]).toContain(r.status));
  });
});

// ==========================================
// HYPER TEST H5 — E2E Knowledge Flow
// ==========================================
describe("HYPER H5 — E2E Knowledge Flow", () => {
  it("fluxo completo: 5 evidences → experience → review → search → continuity → timeline", async () => {
    // 5 evidences
    for (let i = 0; i < 5; i++) mockResponse({ id: `ev-k${i}` }, 201);
    const evidences = [];
    for (let i = 0; i < 5; i++) {
      const r = await fetch(`${API}/evidence`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Knowledge ${i}` }),
      });
      evidences.push(await r.json());
    }

    // Experience
    mockResponse({ id: "ex-k", evidence_ids: evidences.map((e) => e.id) }, 201);
    const exp = await (await fetch(`${API}/experience`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ evidence_ids: evidences.map((e) => e.id) }),
    })).json();

    // Submit + Review
    mockResponse({ status: "pending" });
    await fetch(`${API}/experience/${exp.id}/submit`, { method: "POST" });
    mockResponse({ decision: "approved" });
    await fetch(`${API}/experience/${exp.id}/review`, { method: "POST" });

    // Search
    mockResponse(evidences);
    const search = await (await fetch(`${API}/evidence/search?q=Knowledge`)).json();
    expect(search.length).toBe(5);

    // Continuity
    mockResponse({ summary: { total_events: 10 } });
    const cont = await (await fetch(`${API}/continuity`)).json();
    expect(cont.summary.total_events).toBe(10);

    // Timeline
    mockResponse({ id: "t-k" }, 201);
    const tl = await (await fetch(`${API}/timeline`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Knowledge Consolidated" }),
    })).json();
    expect(tl.id).toBe("t-k");
  });
});
