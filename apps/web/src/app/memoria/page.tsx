import { api } from "@/lib/api";

export default async function MemoriaPage() {
  const [evidences, corpus] = await Promise.all([
    api.evidence.list().catch(() => []),
    api.corpus.list().catch(() => []),
  ]);

  // Get personal info
  const personalInfo = evidences.filter(e => e.tags.includes("pessoal"));

  // Get important discoveries
  const discoveries = evidences.filter(e =>
    e.tags.includes("descoberta") && e.confidence >= 0.8
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Memória</h1>
        <p className="text-zinc-500 text-sm mt-1">
          O que o Cortex lembra sobre você e seu trabalho.
        </p>
      </div>

      {/* Personal Info */}
      {personalInfo.length > 0 && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3">Informações Pessoais</h2>
          <div className="space-y-2">
            {personalInfo.map((info) => (
              <div key={info.id} className="text-sm text-zinc-300">
                {info.content}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Key Discoveries */}
      {discoveries.length > 0 && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3">Descobertas Importantes</h2>
          <div className="space-y-2">
            {discoveries.slice(0, 10).map((d) => (
              <div key={d.id} className="text-sm text-zinc-300">
                {d.content}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Validated Knowledge */}
      {corpus.length > 0 && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3">Conhecimento Validado</h2>
          <div className="space-y-2">
            {corpus.slice(0, 10).map((k) => (
              <div key={k.id} className="text-sm text-zinc-300">
                {k.title}
              </div>
            ))}
          </div>
        </div>
      )}

      {personalInfo.length === 0 && discoveries.length === 0 && corpus.length === 0 && (
        <p className="text-zinc-600 text-center py-8">
          A memória está vazia. Comece a conversar com o Cortex para preenchê-la.
        </p>
      )}
    </div>
  );
}
