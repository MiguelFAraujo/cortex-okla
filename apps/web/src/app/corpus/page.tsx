import { api } from "@/lib/api";
import { CorpusList } from "@/components/corpus-list";

export default async function CorpusPage() {
  const corpus = await api.corpus.list().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Conhecimento Validado</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Procedimentos, decisões e fatos aprovados e prontos para uso.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-cyan-400">{corpus.length}</div>
          <div className="text-xs text-zinc-500">Total</div>
        </div>
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-emerald-400">
            {corpus.filter((k) => k.type === "procedure").length}
          </div>
          <div className="text-xs text-zinc-500">Procedimentos</div>
        </div>
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-violet-400">
            {corpus.filter((k) => k.type === "decision").length}
          </div>
          <div className="text-xs text-zinc-500">Decisões</div>
        </div>
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-amber-400">
            {corpus.filter((k) => k.reuse_count > 0).length}
          </div>
          <div className="text-xs text-zinc-500">Reutilizados</div>
        </div>
      </div>

      <CorpusList initialCorpus={corpus} />
    </div>
  );
}
