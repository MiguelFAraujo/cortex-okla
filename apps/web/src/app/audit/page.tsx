import { api } from "@/lib/api";

export default async function AuditPage() {
  const audit = await api.audit.list().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Auditoria</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Histórico completo de decisões e ações do sistema.
        </p>
      </div>

      <div className="bg-zinc-900 rounded-xl border border-zinc-800">
        <div className="p-4 border-b border-zinc-800">
          <span className="text-sm text-zinc-400">{audit.length} eventos</span>
        </div>
        <div className="divide-y divide-zinc-800">
          {audit.map((event) => (
            <div key={event.id} className="p-4 hover:bg-zinc-800/30 transition-colors">
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <span className="text-xs text-zinc-600 font-mono w-20 shrink-0">
                  {new Date(event.created_at).toLocaleString("pt-BR", {
                    month: "2-digit",
                    day: "2-digit",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-medium self-start ${
                    event.action === "curator_review"
                      ? "bg-violet-900/50 text-violet-300"
                      : event.action === "promotion"
                      ? "bg-emerald-900/50 text-emerald-300"
                      : "bg-zinc-800 text-zinc-400"
                  }`}
                >
                  {event.action}
                </span>
                <span className="text-xs text-zinc-400 flex-1 truncate">{event.details}</span>
              </div>
            </div>
          ))}
          {audit.length === 0 && (
            <p className="text-center text-zinc-600 py-12">Nenhum evento registrado</p>
          )}
        </div>
      </div>
    </div>
  );
}
