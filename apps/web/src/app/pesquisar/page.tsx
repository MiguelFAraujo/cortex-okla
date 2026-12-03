"use client";

import { useState } from "react";
import { api, type Evidence, type Knowledge } from "@/lib/api";

export default function PesquisarPage() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ evidence: Evidence[]; knowledge: Knowledge[] }>({ evidence: [], knowledge: [] });
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const handleSearch = async () => {
    if (!query.trim()) return;

    setLoading(true);
    setSearched(true);

    try {
      const [evidenceResults, knowledgeResults] = await Promise.all([
        api.evidence.search(query).catch(() => []),
        api.corpus.search(query).catch(() => []),
      ]);

      setResults({
        evidence: evidenceResults,
        knowledge: knowledgeResults,
      });
    } catch (err) {
      console.error("Search failed:", err);
    }

    setLoading(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Pesquisar</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Encontre qualquer coisa no seu conhecimento.
        </p>
      </div>

      {/* Search Input */}
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleSearch()}
          placeholder="O que voce esta procurando?"
          className="flex-1 bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
        />
        <button
          onClick={handleSearch}
          disabled={loading || !query.trim()}
          className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl text-white transition-colors"
        >
          {loading ? "Buscando..." : "Buscar"}
        </button>
      </div>

      {/* Results */}
      {searched && (
        <div className="space-y-4">
          {/* Evidence Results */}
          {results.evidence.length > 0 && (
            <div>
              <h2 className="text-sm font-medium text-zinc-400 mb-3">Descobertas</h2>
              <div className="space-y-2">
                {results.evidence.map((e) => (
                  <div
                    key={e.id}
                    className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
                  >
                    <h3 className="text-sm font-medium text-zinc-100">{e.title}</h3>
                    <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{e.content}</p>
                    <div className="flex gap-2 mt-2">
                      {e.tags.map((tag) => (
                        <span key={tag} className="px-2 py-0.5 rounded text-xs bg-zinc-800 text-zinc-400">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Knowledge Results */}
          {results.knowledge.length > 0 && (
            <div>
              <h2 className="text-sm font-medium text-zinc-400 mb-3">Conhecimento Validado</h2>
              <div className="space-y-2">
                {results.knowledge.map((k) => (
                  <div
                    key={k.id}
                    className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
                  >
                    <h3 className="text-sm font-medium text-zinc-100">{k.title}</h3>
                    <p className="text-xs text-zinc-500 mt-1 line-clamp-2">{k.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* No Results */}
          {results.evidence.length === 0 && results.knowledge.length === 0 && !loading && (
            <p className="text-zinc-600 text-center py-8">
              Nada encontrado para &ldquo;{query}&rdquo;
            </p>
          )}
        </div>
      )}
    </div>
  );
}
