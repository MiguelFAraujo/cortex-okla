"use client";

import { useState } from "react";
import { api, type Knowledge } from "@/lib/api";

const TYPE_COLORS: Record<string, string> = {
  procedure: "bg-emerald-900/50 text-emerald-300",
  decision: "bg-violet-900/50 text-violet-300",
  fact: "bg-blue-900/50 text-blue-300",
  experience: "bg-amber-900/50 text-amber-300",
  model: "bg-cyan-900/50 text-cyan-300",
};

const TYPE_LABELS: Record<string, string> = {
  procedure: "Procedimento",
  decision: "Decisão",
  fact: "Fato",
  experience: "Experiência",
  model: "Modelo",
};

export function CorpusList({ initialCorpus }: { initialCorpus: Knowledge[] }) {
  const [corpus, setCorpus] = useState(initialCorpus);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSearch = async () => {
    if (!search.trim()) {
      setCorpus(initialCorpus);
      return;
    }
    setLoading(true);
    try {
      const results = await api.corpus.search(search);
      setCorpus(results);
    } catch {
      setCorpus([]);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="Buscar conhecimento..."
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
        />
        <button
          onClick={handleSearch}
          className="px-4 py-2 bg-zinc-800 hover:bg-zinc-700 rounded-lg text-sm text-zinc-300 transition-colors"
        >
          Buscar
        </button>
      </div>

      <div className="space-y-2">
        {corpus.map((k) => (
          <div
            key={k.id}
            className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-medium text-zinc-100">{k.title}</h3>
                  <span className={`px-2 py-0.5 rounded text-xs ${TYPE_COLORS[k.type] || "bg-zinc-800 text-zinc-400"}`}>
                    {TYPE_LABELS[k.type] || k.type}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1 line-clamp-3 whitespace-pre-wrap">{k.content}</p>
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <span className="text-xs text-zinc-600">confiança: {k.confidence}</span>
                  <span className="text-xs text-zinc-600">•</span>
                  <span className="text-xs text-zinc-600">reutilizado: {k.reuse_count}x</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-1">
                {k.tags.map((tag) => (
                  <span key={tag} className="px-2 py-0.5 rounded text-xs bg-zinc-800 text-zinc-400">
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
        {corpus.length === 0 && !loading && (
          <p className="text-center text-zinc-600 py-12">Nenhum conhecimento registrado</p>
        )}
      </div>
    </div>
  );
}
