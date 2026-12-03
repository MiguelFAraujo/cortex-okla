"use client";

import { useState } from "react";
import { api, type Experience, type Evidence } from "@/lib/api";

const STATUS_COLORS: Record<string, string> = {
  draft: "bg-zinc-800 text-zinc-400",
  pending: "bg-amber-900/50 text-amber-300",
  approved: "bg-emerald-900/50 text-emerald-300",
  rejected: "bg-red-900/50 text-red-300",
  merged: "bg-cyan-900/50 text-cyan-300",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Rascunho",
  pending: "Pendente",
  approved: "Aprovada",
  rejected: "Rejeitada",
  merged: "Consolidada",
};

export function ExperienceList({
  initialExperiences,
  availableEvidence,
}: {
  initialExperiences: Experience[];
  availableEvidence: Evidence[];
}) {
  const [experiences, setExperiences] = useState(initialExperiences);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    problem: "",
    hypothesis: "",
    execution: "",
    result: "",
    lessons: "",
    evidence_ids: [] as string[],
    tags: "",
  });
  const [loading, setLoading] = useState(false);
  const [reviewResult, setReviewResult] = useState<string | null>(null);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const newExp = await api.experience.create({
        ...form,
        tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
      });
      setExperiences([newExp, ...experiences]);
      setForm({ title: "", problem: "", hypothesis: "", execution: "", result: "", lessons: "", evidence_ids: [], tags: "" });
      setShowForm(false);
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleSubmit = async (id: string) => {
    setLoading(true);
    try {
      const updated = await api.experience.submit(id);
      setExperiences(experiences.map((e) => (e.id === id ? updated : e)));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  const handleReview = async (id: string) => {
    setLoading(true);
    try {
      const result = await api.experience.review(id);
      setReviewResult(`${id}: ${result.decision} — ${result.reasoning}`);
      const exp = await api.experience.get(id);
      setExperiences(experiences.map((e) => (e.id === id ? exp : e)));
    } catch (e) {
      console.error(e);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm text-white transition-colors"
        >
          + Nova Experiência
        </button>
      </div>

      {reviewResult && (
        <div className="bg-violet-900/30 border border-violet-800 rounded-xl p-4 text-sm text-violet-300">
          {reviewResult}
          <button onClick={() => setReviewResult(null)} className="ml-3 text-violet-500 hover:text-violet-300">fechar</button>
        </div>
      )}

      {showForm && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-6 space-y-4">
          <h3 className="text-sm font-medium text-zinc-400">Nova Experiência</h3>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Título"
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
          />
          {(["problem", "hypothesis", "execution", "result", "lessons"] as const).map((field) => (
            <div key={field}>
              <label className="text-xs text-zinc-500 mb-1 block">
                {field === "problem" ? "Problema" :
                 field === "hypothesis" ? "Hipótese" :
                 field === "execution" ? "Execução" :
                 field === "result" ? "Resultado" : "Lições"}
              </label>
              <textarea
                value={form[field]}
                onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                placeholder={field === "problem" ? "Qual foi o problema..." :
                           field === "hypothesis" ? "O que você acha que causou..." :
                           field === "execution" ? "O que foi feito..." :
                           field === "result" ? "Qual foi o resultado..." : "O que aprendemos..."}
                rows={2}
                className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600 resize-none"
              />
            </div>
          ))}
          <div>
            <label className="text-xs text-zinc-500 mb-1 block">Vincular Evidências</label>
            <div className="flex flex-wrap gap-2">
              {availableEvidence.map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => {
                    const ids = form.evidence_ids.includes(ev.id)
                      ? form.evidence_ids.filter((id) => id !== ev.id)
                      : [...form.evidence_ids, ev.id];
                    setForm({ ...form, evidence_ids: ids });
                  }}
                  className={`px-3 py-1 rounded-lg text-xs transition-colors ${
                    form.evidence_ids.includes(ev.id)
                      ? "bg-blue-600 text-white"
                      : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
                  }`}
                >
                  {ev.title.slice(0, 30)}
                </button>
              ))}
            </div>
          </div>
          <input
            type="text"
            value={form.tags}
            onChange={(e) => setForm({ ...form, tags: e.target.value })}
            placeholder="Tags (vírgula separada)"
            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-600"
          />
          <div className="flex gap-3 justify-end">
            <button onClick={() => setShowForm(false)} className="px-4 py-2 text-sm text-zinc-400">Cancelar</button>
            <button
              onClick={handleCreate}
              disabled={loading || !form.title}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-lg text-sm text-white transition-colors"
            >
              Criar
            </button>
          </div>
        </div>
      )}

      <div className="space-y-2">
        {experiences.map((exp) => (
          <div key={exp.id} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-medium text-zinc-100">{exp.title}</h3>
                  <span className={`px-2 py-0.5 rounded text-xs ${STATUS_COLORS[exp.status] || STATUS_COLORS.draft}`}>
                    {STATUS_LABELS[exp.status] || exp.status}
                  </span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">Problema: {exp.problem}</p>
                <p className="text-xs text-zinc-500">Resultado: {exp.result}</p>
                {exp.lessons && <p className="text-xs text-emerald-500/70 mt-1">Lições: {exp.lessons}</p>}
                {exp.evidence_ids.length > 0 && (
                  <span className="text-xs text-blue-400">{exp.evidence_ids.length} evidências vinculadas</span>
                )}
              </div>
              <div className="flex gap-2">
                {exp.status === "draft" && (
                  <button
                    onClick={() => handleSubmit(exp.id)}
                    disabled={loading}
                    className="px-3 py-1 bg-amber-600 hover:bg-amber-500 rounded text-xs text-white transition-colors"
                  >
                    Enviar para aprovação
                  </button>
                )}
                {exp.status === "pending" && (
                  <button
                    onClick={() => handleReview(exp.id)}
                    disabled={loading}
                    className="px-3 py-1 bg-violet-600 hover:bg-violet-500 rounded text-xs text-white transition-colors"
                  >
                    Revisar
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
        {experiences.length === 0 && (
          <p className="text-center text-zinc-600 py-12">Nenhuma experiência registrada</p>
        )}
      </div>
    </div>
  );
}
