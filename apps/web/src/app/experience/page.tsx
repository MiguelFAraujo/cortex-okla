import { api } from "@/lib/api";
import { ExperienceList } from "@/components/experience-list";

export default async function ExperiencePage() {
  const [experiences, evidences] = await Promise.all([
    api.experience.list().catch(() => []),
    api.evidence.list().catch(() => []),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Experiências</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Transforme descobertas em lições aprendidas validadas.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          { label: "Total", count: experiences.length, color: "text-zinc-200" },
          { label: "Rascunho", count: experiences.filter((e) => e.status === "draft").length, color: "text-zinc-400" },
          { label: "Pendente", count: experiences.filter((e) => e.status === "pending").length, color: "text-amber-400" },
          { label: "Aprovada", count: experiences.filter((e) => e.status === "approved").length, color: "text-emerald-400" },
          { label: "Consolidada", count: experiences.filter((e) => e.status === "merged").length, color: "text-cyan-400" },
        ].map((s) => (
          <div key={s.label} className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
            <div className={`text-2xl font-bold ${s.color}`}>{s.count}</div>
            <div className="text-xs text-zinc-500">{s.label}</div>
          </div>
        ))}
      </div>

      <ExperienceList initialExperiences={experiences} availableEvidence={evidences} />
    </div>
  );
}
