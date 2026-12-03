"use client";

import { useState } from "react";
import { api, type Evidence } from "@/lib/api";

export function EvidenceList({ initialEvidence }: { initialEvidence: Evidence[] }) {
  const [evidences, setEvidences] = useState(initialEvidence);
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    content: "",
    source: "",
    source_type: "observation",
    tags: "",
  });
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!search.trim()) {
      setEvidences(initialEvidence);
      return;
    }
    setLoading(true);
    try {
      const results = await api.evidence.search(search);
      setEvidences(results);
    } catch {
      setEvidences([]);
    }
    setLoading(false);
  };

  const handleCreate = async () => {
    setLoading(true);
    try {
      const newEv = await api.evidence.create({
        title: form.title,
        content: form.content,
        source: form.source,
        source_type: form.source_type,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      });
      setEvidences([newEv, ...evidences]);
      setForm({ title: "", content: "", source: "", source_type: "observation", tags: "" });
      setShowForm(false);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      {/* Search */}
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Buscar descobertas..."
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
        />
        <button
          onClick={handleSearch}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-zinc-300 transition-colors"
        >
          Buscar
        </button>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm text-white transition-colors"
        >
          + Nova
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-6 space-y-4">
          <h3 className="text-sm font-medium text-zinc-400">Nova Descoberta</h3>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Título"
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
          />
          <textarea
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder="O que foi observado..."
            rows={3}
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600 resize-none"
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
              placeholder="Fonte (ex: terminal)"
              className="bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
            />
            <select
              value={form.source_type}
              onChange={(e) => setForm({ ...form, source_type: e.target.value })}
              className="bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 focus:outline-none focus:border-zinc-600"
            >
              <option value="observation">Observação</option>
              <option value="test">Teste</option>
              <option value="document">Documento</option>
              <option value="benchmark">Benchmark</option>
            </select>
            <input
              type="text"
              value={form.tags}
              onChange={(e) => setForm({ ...form, tags: e.target.value })}
              placeholder="Tags (vírgula separada)"
              className="bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
            />
          </div>
          <div className="flex gap-3 justify-end">
            <button
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-sm text-zinc-400 hover:text-zinc-200"
            >
              Cancelar
            </button>
            <button
              onClick={handleCreate}
              disabled={loading || !form.title || !form.content}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
            >
              Criar
            </button>
          </div>
        </div>
      )}

      {/* List */}
      <div className="space-y-2">
        {evidences.map((ev) => (
          <div
            key={ev.id}
            className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-medium text-zinc-100">{ev.title}</h3>
                  <span className="px-2 py-0.5 rounded text-xs bg-blue-900/50 text-blue-300">
                    {ev.source_type}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{ev.content}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-xs text-zinc-600">
                    {new Date(ev.created_at).toLocaleDateString("pt-BR")}
                  </span>
                  <span className="text-xs text-zinc-600">•</span>
                  <span className="text-xs text-zinc-600">confiança: {ev.confidence}</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {ev.tags.map((tag) => (
                  <span
                    key={tag}
                    className="px-2 py-0.5 rounded text-xs bg-zinc-800 text-zinc-400"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
        {evidences.length === 0 && !loading && (
          <p className="text-center text-zinc-600 py-12">Nenhuma descoberta encontrada</p>
        )}
      </div>
    </div>
  );
}
