/**
 * Cortex API Client — Unit Tests
 * Tests all API functions for correct behavior
 */

const API_BASE = "http://localhost:8090/api/v1";

// Mock fetch globally
global.fetch = jest.fn();

function mockFetch(data: unknown, status = 200) {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: status >= 200 && status < 300,
    status,
    json: async () => data,
    text: async () => JSON.stringify(data),
  });
}

function mockFetchError(status: number, message: string) {
  (global.fetch as jest.Mock).mockResolvedValueOnce({
    ok: false,
    status,
    json: async () => ({ error: message }),
    text: async () => message,
  });
}

// Import after mocking
import { api } from "../lib/api";

beforeEach(() => {
  jest.clearAllMocks();
});

// ========== HEALTH ==========

describe("api.health", () => {
  it("returns health status", async () => {
    mockFetch({ status: "ok", version: "0.1.0" });
    const result = await api.health();
    expect(result.status).toBe("ok");
    expect(fetch).toHaveBeenCalledWith(
      `${API_BASE}/health`,
      expect.objectContaining({})
    );
  });
});

// ========== EVIDENCE ==========

describe("api.evidence", () => {
  it("list returns array", async () => {
    mockFetch([{ id: "ev-1", title: "Test" }]);
    const result = await api.evidence.list();
    expect(Array.isArray(result)).toBe(true);
    expect(result[0].id).toBe("ev-1");
  });

  it("get returns single item", async () => {
    mockFetch({ id: "ev-1", title: "Test" });
    const result = await api.evidence.get("ev-1");
    expect(result.id).toBe("ev-1");
  });

  it("search returns matching items", async () => {
    mockFetch([{ id: "ev-1", title: "Match" }]);
    const result = await api.evidence.search("test");
    expect(Array.isArray(result)).toBe(true);
  });

  it("create returns new item with id", async () => {
    mockFetch({ id: "ev-new", title: "New" }, 201);
    const result = await api.evidence.create({
      title: "New",
      content: "Content",
      source: "user",
      source_type: "observation",
      tags: ["test"],
    });
    expect(result.id).toBe("ev-new");
  });

  it("handles errors gracefully", async () => {
    mockFetchError(500, "internal error");
    await expect(api.evidence.list()).rejects.toThrow();
  });
});

// ========== EXPERIENCE ==========

describe("api.experience", () => {
  it("list returns array", async () => {
    mockFetch([{ id: "ex-1", title: "Exp" }]);
    const result = await api.experience.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("create returns new experience", async () => {
    mockFetch({ id: "ex-new", title: "New Exp" }, 201);
    const result = await api.experience.create({
      title: "New Exp",
      problem: "Problem",
      hypothesis: "Hypothesis",
      execution: "Execution",
      result: "Result",
      lessons: "Lessons",
      evidence_ids: [],
      tags: ["test"],
    });
    expect(result.id).toBe("ex-new");
  });

  it("submit changes status to pending", async () => {
    mockFetch({ id: "ex-1", status: "pending" });
    const result = await api.experience.submit("ex-1");
    expect(result.status).toBe("pending");
  });

  it("review returns decision", async () => {
    mockFetch({ decision: "approved", reasoning: "Complete" });
    const result = await api.experience.review("ex-1");
    expect(result.decision).toBe("approved");
  });
});

// ========== CORPUS ==========

describe("api.corpus", () => {
  it("list returns array", async () => {
    mockFetch([{ id: "k-1", title: "Knowledge" }]);
    const result = await api.corpus.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("search returns matching items", async () => {
    mockFetch([{ id: "k-1", title: "Match" }]);
    const result = await api.corpus.search("test");
    expect(Array.isArray(result)).toBe(true);
  });

  it("promote returns new knowledge", async () => {
    mockFetch({ id: "k-new", title: "Promoted" }, 201);
    const result = await api.corpus.promote({
      experience_id: "ex-1",
      type: "procedimento",
      title: "Promoted",
      content: "Content",
      confidence: 0.9,
      tags: ["test"],
    });
    expect(result.id).toBe("k-new");
  });
});

// ========== WORKSPACE ==========

describe("api.workspace", () => {
  it("list returns array", async () => {
    mockFetch([{ id: "ws-1", name: "Main" }]);
    const result = await api.workspace.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("create returns new workspace", async () => {
    mockFetch({ id: "ws-new", name: "New" }, 201);
    const result = await api.workspace.create({
      name: "New",
      slug: "new",
    });
    expect(result.id).toBe("ws-new");
  });

  it("update returns updated workspace", async () => {
    mockFetch({ id: "ws-1", name: "Updated" });
    const result = await api.workspace.update("ws-1", { name: "Updated" });
    expect(result.name).toBe("Updated");
  });

  it("delete returns void", async () => {
    mockFetch(null, 204);
    await expect(api.workspace.delete("ws-1")).resolves.not.toThrow();
  });
});

// ========== PROFILE ==========

describe("api.profile", () => {
  it("get returns profile", async () => {
    mockFetch({ name: "Example User", email: "user@example.invalid" });
    const result = await api.profile.get();
    expect(result.name).toBe("Example User");
  });

  it("update returns updated profile", async () => {
    mockFetch({ name: "Example User Updated" });
    const result = await api.profile.update({ name: "Example User Updated" });
    expect(result.name).toBe("Example User Updated");
  });

  it("addDevice returns device", async () => {
    mockFetch({ name: "Linux desktop" }, 201);
    const result = await api.profile.addDevice({
      name: "Linux desktop",
      type: "desktop",
      os: "Linux",
    });
    expect(result.name).toBe("Linux desktop");
  });

  it("addReminder returns reminder", async () => {
    mockFetch({ title: "Birthday" }, 201);
    const result = await api.profile.addReminder({
      title: "Birthday",
      date: "1992-07-07",
      type: "birthday",
      recurring: true,
    });
    expect(result.title).toBe("Birthday");
  });
});

// ========== CALENDAR ==========

describe("api.calendar", () => {
  it("list returns array", async () => {
    mockFetch([{ id: "cal-1", title: "Event" }]);
    const result = await api.calendar.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("create returns new event", async () => {
    mockFetch({ id: "cal-new", title: "New Event" }, 201);
    const result = await api.calendar.create({
      title: "New Event",
      start_date: "2026-07-26T10:00:00",
      end_date: "2026-07-26T11:00:00",
    });
    expect(result.id).toBe("cal-new");
  });
});

// ========== CONTINUITY ==========

describe("api.continuity", () => {
  it("context returns continuity data", async () => {
    mockFetch({ last_visit: "2026-07-25", days_since: 1 });
    const result = await api.continuity.context();
    expect(result.last_visit).toBe("2026-07-25");
  });

  it("updateVisit returns status", async () => {
    mockFetch({ status: "updated" });
    const result = await api.continuity.updateVisit();
    expect(result.status).toBe("updated");
  });
});

// ========== ACTIONS ==========

describe("api.actions", () => {
  it("list returns array", async () => {
    mockFetch([{ id: "ca-1", title: "Action" }]);
    const result = await api.actions.list();
    expect(Array.isArray(result)).toBe(true);
  });
});

// ========== MISSION ==========

describe("api.mission", () => {
  it("get returns mission", async () => {
    mockFetch({ title: "Mission", completed: false });
    const result = await api.mission.get();
    expect(result.title).toBe("Mission");
  });
});

// ========== TIMELINE ==========

describe("api.timeline", () => {
  it("list returns array", async () => {
    mockFetch([{ year: 2026, months: [] }]);
    const result = await api.timeline.list();
    expect(Array.isArray(result)).toBe(true);
  });

  it("add returns new event", async () => {
    mockFetch({ id: "t-new", title: "Event" }, 201);
    const result = await api.timeline.add({
      title: "Event",
      date: "2026-07-26",
    });
    expect(result.id).toBe("t-new");
  });
});

// ========== DATES ==========

describe("api.dates", () => {
  it("context returns dates data", async () => {
    mockFetch({ today: "2026-07-26", year: 2026 });
    const result = await api.dates.context();
    expect(result.today).toBe("2026-07-26");
  });
});

// ========== QUERY ==========

describe("api.query", () => {
  it("sends question and returns answer", async () => {
    mockFetch({ answer: "Test answer", sources: [] });
    const result = await api.query("What is Cortex?");
    expect(result.answer).toBe("Test answer");
  });
});

// ========== ERROR HANDLING ==========

describe("API error handling", () => {
  it("throws on non-ok response", async () => {
    mockFetchError(404, "not found");
    await expect(api.evidence.get("nonexistent")).rejects.toThrow();
  });

  it("throws on network error", async () => {
    (global.fetch as jest.Mock).mockRejectedValueOnce(new Error("network"));
    await expect(api.health()).rejects.toThrow("network");
  });
});
