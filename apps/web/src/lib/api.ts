const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8090/api/v1";

export interface Evidence {
  id: string;
  title: string;
  content: string;
  source: string;
  source_type: string;
  confidence: number;
  status: string;
  tags: string[];
  metadata: Record<string, string>;
  created_at: string;
  updated_at: string;
}

export interface Experience {
  id: string;
  title: string;
  problem: string;
  hypothesis: string;
  execution: string;
  result: string;
  lessons: string;
  evidence_ids: string[];
  status: string;
  confidence: number;
  author: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface Knowledge {
  id: string;
  title: string;
  content: string;
  type: string;
  confidence: number;
  source_experience_ids: string[];
  source_evidence_ids: string[];
  reuse_count: number;
  last_reused_at: string | null;
  expires_at: string | null;
  status: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface AuditEvent {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  actor: string;
  details: string;
  created_at: string;
}

export interface PolicyRule {
  id: string;
  name: string;
  description: string;
  type: string;
  condition: string;
  action: string;
  priority: number;
  enabled: boolean;
  created_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  description: string;
  created_at: string;
  updated_at: string;
  settings: {
    theme: string;
    language: string;
    custom_fields: Record<string, string>;
  };
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start_date: string;
  end_date?: string;
  all_day: boolean;
  type: string;
  priority: string;
  recurring?: string;
  created_at: string;
}

export interface UserProfile {
  email: string;
  name: string;
  avatar?: string;
  birthday?: string;
  timezone: string;
  language: string;
  devices: Device[];
  settings: Record<string, string>;
  reminders: Reminder[];
  created_at: string;
  updated_at: string;
}

export interface Device {
  id: string;
  name: string;
  type: string;
  os: string;
  last_seen: string;
  created_at: string;
}

export interface Reminder {
  id: string;
  title: string;
  date: string;
  type: string;
  recurring: boolean;
  enabled: boolean;
}

export interface DatesContext {
  today: string;
  day_of_week: string;
  month: string;
  year: number;
  upcoming: string[];
  birthdays: string[];
  anniversaries: string[];
}

export interface ContinuityContext {
  last_visit: string;
  days_since: number;
  summary: {
    total_events: number;
    problems: ContinuityItem[];
    decisions: ContinuityItem[];
    discoveries: ContinuityItem[];
    notes: ContinuityItem[];
    unresolved: ContinuityItem[];
  };
  continuation?: {
    last_conversation: string;
    last_topic: string;
    suggestion: string;
  };
}

export interface ContinuityItem {
  id: string;
  title: string;
  content: string;
  date: string;
  type: string;
}

export interface CortexAction {
  id: string;
  title: string;
  description: string;
  type: string;
  impact: string;
  created_at: string;
  resolved: boolean;
}

export interface Mission {
  id: string;
  title: string;
  reason: string;
  unlocks: string[];
  priority: number;
  created_at: string;
  completed: boolean;
  completed_at?: string;
}

export interface TimelineEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  month: string;
  year: number;
  type: string;
  impact: string;
  tags: string[];
}

export interface HealthResponse {
  status: string;
  version: string;
  product: string;
}

export interface CognitiveStatus {
  status: string;
  updated_at: string;
  sources: string[];
  documents: number;
  clusters: number;
  variants: number;
  exact_duplicate_groups: number;
  high_quality_canonicals: number;
  promotion_mode: "review_required";
  raw_data_preserved: boolean;
}

async function apiFetch<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    cache: "no-store",
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`API error ${res.status}: ${body}`);
  }
  return res.json();
}

export const api = {
  health: () => apiFetch<HealthResponse>("/health"),
  cognitive: {
    status: () => apiFetch<CognitiveStatus>("/cognitive/status"),
  },

  workspace: {
    list: () => apiFetch<Workspace[]>("/workspace"),
    get: (id: string) => apiFetch<Workspace>(`/workspace/${id}`),
    create: (data: Partial<Workspace>) =>
      apiFetch<Workspace>("/workspace", { method: "POST", body: JSON.stringify(data) }),
    update: (id: string, data: Partial<Workspace>) =>
      apiFetch<Workspace>(`/workspace/${id}`, { method: "PUT", body: JSON.stringify(data) }),
    delete: (id: string) =>
      apiFetch<void>(`/workspace/${id}`, { method: "DELETE" }),
  },

  evidence: {
    list: () => apiFetch<Evidence[]>("/evidence"),
    get: (id: string) => apiFetch<Evidence>(`/evidence/${id}`),
    search: (q: string) => apiFetch<Evidence[]>(`/evidence/search?q=${encodeURIComponent(q)}`),
    create: (data: Partial<Evidence>) =>
      apiFetch<Evidence>("/evidence", { method: "POST", body: JSON.stringify(data) }),
  },

  experience: {
    list: () => apiFetch<Experience[]>("/experience"),
    get: (id: string) => apiFetch<Experience>(`/experience/${id}`),
    create: (data: Partial<Experience>) =>
      apiFetch<Experience>("/experience", { method: "POST", body: JSON.stringify(data) }),
    submit: (id: string) =>
      apiFetch<Experience>(`/experience/${id}/submit`, { method: "POST" }),
    review: (id: string) =>
      apiFetch<{ decision: string; reasoning: string; next_step: string }>(
        `/experience/${id}/review`,
        { method: "POST" }
      ),
  },

  corpus: {
    list: () => apiFetch<Knowledge[]>("/corpus"),
    get: (id: string) => apiFetch<Knowledge>(`/corpus/${id}`),
    search: (q: string) => apiFetch<Knowledge[]>(`/corpus/search?q=${encodeURIComponent(q)}`),
    promote: (data: { experience_id: string; type: string; title: string; content: string; confidence: number; tags: string[] }) =>
      apiFetch<Knowledge>("/corpus/promote", { method: "POST", body: JSON.stringify(data) }),
  },

  policy: {
    list: () => apiFetch<PolicyRule[]>("/policy"),
  },

  audit: {
    list: (entityType?: string, entityId?: string) => {
      const params = new URLSearchParams();
      if (entityType) params.set("entity_type", entityType);
      if (entityId) params.set("entity_id", entityId);
      const qs = params.toString();
      return apiFetch<AuditEvent[]>(`/audit${qs ? `?${qs}` : ""}`);
    },
  },

  query: (q: string) =>
    apiFetch<{ answer: string; sources: Array<{ id: string; title: string; content: string; type: string; confidence: number }> }>("/query", {
      method: "POST",
      body: JSON.stringify({ question: q }),
    }),

  calendar: {
    list: () => apiFetch<CalendarEvent[]>("/calendar"),
    create: (data: Partial<CalendarEvent>) =>
      apiFetch<CalendarEvent>("/calendar", { method: "POST", body: JSON.stringify(data) }),
    delete: (id: string) =>
      apiFetch<void>(`/calendar/${id}`, { method: "DELETE" }),
  },

  profile: {
    get: () => apiFetch<UserProfile>("/profile"),
    update: (data: Partial<UserProfile>) =>
      apiFetch<UserProfile>("/profile", { method: "PUT", body: JSON.stringify(data) }),
    addDevice: (device: Partial<Device>) =>
      apiFetch<Device>("/profile/device", { method: "POST", body: JSON.stringify(device) }),
    addReminder: (reminder: Partial<Reminder>) =>
      apiFetch<Reminder>("/profile/reminder", { method: "POST", body: JSON.stringify(reminder) }),
    deleteReminder: (id: string) =>
      apiFetch<void>(`/profile/reminder/${id}`, { method: "DELETE" }),
  },

  dates: {
    context: () => apiFetch<DatesContext>("/dates"),
  },

  continuity: {
    context: () => apiFetch<ContinuityContext>("/continuity"),
    updateVisit: () => apiFetch<{ status: string }>("/continuity/visit", { method: "POST" }),
  },

  actions: {
    list: () => apiFetch<CortexAction[]>("/actions"),
    resolve: (id: string) => apiFetch<CortexAction>(`/actions/${id}/resolve`, { method: "POST" }),
  },

  mission: {
    get: () => apiFetch<Mission>("/mission"),
    complete: () => apiFetch<Mission>("/mission/complete", { method: "POST" }),
  },

  timeline: {
    list: () => apiFetch<TimelineEvent[]>("/timeline"),
    add: (event: Partial<TimelineEvent>) =>
      apiFetch<TimelineEvent>("/timeline", { method: "POST", body: JSON.stringify(event) }),
  },
};
