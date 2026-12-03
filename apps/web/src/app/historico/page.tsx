import { api } from "@/lib/api";

export default async function HistoricoPage() {
  const audit = await api.audit.list().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Histórico</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Tudo o que aconteceu no Cortex.
        </p>
      </div>

      <div className="space-y-2">
        {audit.map((event) => (
          <div
            key={event.id}
            className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
          >
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-zinc-600 font-mono">
                    {new Date(event.created_at).toLocaleString("pt-BR", {
                      day: "2-digit",
                      month: "2-digit",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                  <span className={`px-2 py-0.5 rounded text-xs ${
                    event.action === "curator_review"
                      ? "bg-violet-900/50 text-violet-300"
                      : event.action === "promotion"
                      ? "bg-emerald-900/50 text-emerald-300"
                      : "bg-zinc-800 text-zinc-400"
                  }`}>
                    {event.action}
                  </span>
                </div>
                <p className="text-sm text-zinc-400 mt-1">{event.details}</p>
              </div>
            </div>
          </div>
        ))}

        {audit.length === 0 && (
          <p className="text-zinc-600 text-center py-8">
            Nenhum evento registrado.
          </p>
        )}
      </div>
    </div>
  );
}
