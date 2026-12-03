import { api } from "@/lib/api";

export default async function ConversasPage() {
  const evidences = await api.evidence.list().catch(() => []);

  const conversations = evidences
    .filter(e => e.source === "user")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 20);

  return (
    <div className="space-y-6 p-4 max-w-lg mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Conversas</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Tudo o que você me contou.
        </p>
      </div>

      <div className="space-y-2">
        {conversations.map((conv) => (
          <div
            key={conv.id}
            className="bg-zinc-900 rounded-xl border border-zinc-800 p-4 hover:border-zinc-700 transition-colors"
          >
            <p className="text-sm text-zinc-300">{conv.title}</p>
            <p className="text-xs text-zinc-600 mt-1">
              {new Date(conv.created_at).toLocaleString("pt-BR", {
                day: "2-digit",
                month: "2-digit",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
          </div>
        ))}

        {conversations.length === 0 && (
          <p className="text-zinc-600 text-center py-8">
            Nenhuma conversa ainda. Comece me contando algo.
          </p>
        )}
      </div>
    </div>
  );
}
