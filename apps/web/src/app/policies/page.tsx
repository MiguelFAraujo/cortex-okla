import { api } from "@/lib/api";

export default async function PoliciesPage() {
  const policies = await api.policy.list().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Políticas</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Regras que definem como o sistema aprova e organiza o conhecimento.
        </p>
      </div>

      <div className="space-y-3">
        {policies.map((policy) => (
          <div
            key={policy.id}
            className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
          >
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <h3 className="text-sm font-medium text-zinc-100">{policy.name}</h3>
                  <span className="px-2 py-0.5 rounded text-xs bg-zinc-800 text-zinc-400">
                    {policy.type}
                  </span>
                  <span className="text-xs text-zinc-600">prioridade: {policy.priority}</span>
                </div>
                <p className="text-xs text-zinc-500 mt-1">{policy.description}</p>
                <div className="flex flex-wrap items-center gap-2 sm:gap-4 mt-2">
                  <code className="text-xs text-emerald-400/70 font-mono">
                    SE {policy.condition}
                  </code>
                  <span className="text-xs text-zinc-600">→</span>
                  <code className="text-xs text-cyan-400/70 font-mono">
                    ENTÃO {policy.action}
                  </code>
                </div>
              </div>
              <span
                className={`px-2 py-0.5 rounded text-xs self-start ${
                  policy.enabled
                    ? "bg-emerald-900/50 text-emerald-300"
                    : "bg-zinc-800 text-zinc-500"
                }`}
              >
                {policy.enabled ? "ativa" : "desativada"}
              </span>
            </div>
          </div>
        ))}
        {policies.length === 0 && (
          <p className="text-center text-zinc-600 py-12">Nenhuma política configurada</p>
        )}
      </div>
    </div>
  );
}
