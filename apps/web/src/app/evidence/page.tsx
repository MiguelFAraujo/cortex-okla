import { api } from "@/lib/api";
import { EvidenceList } from "@/components/evidence-list";

export default async function EvidencePage() {
  const evidences = await api.evidence.list().catch(() => []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Descobertas</h1>
        <p className="text-zinc-500 text-sm mt-1">
          Registre observações, testes e documentos que fundamentam seu conhecimento.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-blue-400">{evidences.length}</div>
          <div className="text-xs text-zinc-500">Total</div>
        </div>
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-emerald-400">
            {evidences.filter((e) => e.status === "active").length}
          </div>
          <div className="text-xs text-zinc-500">Ativas</div>
        </div>
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-amber-400">
            {evidences.filter((e) => e.source_type === "observation").length}
          </div>
          <div className="text-xs text-zinc-500">Observações</div>
        </div>
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <div className="text-2xl font-bold text-violet-400">
            {evidences.filter((e) => e.source_type === "test").length}
          </div>
          <div className="text-xs text-zinc-500">Testes</div>
        </div>
      </div>

      <EvidenceList initialEvidence={evidences} />
    </div>
  );
}
