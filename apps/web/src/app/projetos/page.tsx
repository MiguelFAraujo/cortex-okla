import { api, type Evidence } from "@/lib/api";

export default async function ProjetosPage() {
  const evidences = await api.evidence.list().catch(() => []);

  // Group by tags to simulate projects
  const projects: Record<string, Evidence[]> = {};
  evidences.forEach((ev) => {
    const project = ev.tags.find(t => t !== "problema" && t !== "descoberta" && t !== "decisao" && t !== "nota") || "Geral";
    if (!projects[project]) projects[project] = [];
    projects[project].push(ev);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Projetos</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Organize seu conhecimento por projetos.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {Object.entries(projects).map(([name, items]) => (
          <div
            key={name}
            className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
          >
            <h3 className="font-medium text-zinc-100">{name}</h3>
            <p className="text-xs text-zinc-500 mt-1">
              {items.length} registro{items.length > 1 ? "s" : ""}
            </p>
          </div>
        ))}

        {Object.keys(projects).length === 0 && (
          <p className="text-zinc-600 text-center py-8 col-span-2">
            Nenhum projeto registrado. Comece registrando descobertas e decisões.
          </p>
        )}
      </div>
    </div>
  );
}
