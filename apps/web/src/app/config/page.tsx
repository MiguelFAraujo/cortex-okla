"use client";

import { useState, useEffect } from "react";
import { api, type Workspace, type PolicyRule } from "@/lib/api";

export default function ConfigPage() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [policies, setPolicies] = useState<PolicyRule[]>([]);
  const [devMode, setDevMode] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.workspace.list().then((ws) => {
      if (ws.length > 0) {
        setWorkspace(ws[0]);
        setDevMode(ws[0].settings?.custom_fields?.dev_mode === "true");
      }
    }).catch(console.error);
    api.policy.list().then(setPolicies).catch(console.error);
  }, []);

  const toggleDevMode = async () => {
    if (!workspace) return;
    setSaving(true);
    const newMode = !devMode;
    try {
      await api.workspace.update(workspace.id, {
        settings: {
          ...workspace.settings,
          custom_fields: {
            ...workspace.settings.custom_fields,
            dev_mode: String(newMode),
          },
        },
      });
      setDevMode(newMode);
    } catch (err) {
      console.error("Erro ao salvar:", err);
    }
    setSaving(false);
  };

  const userName = workspace?.settings?.custom_fields?.user_name;

  return (
    <div className="space-y-6 p-4 max-w-lg mx-auto">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Configurações</h1>
        <p className="text-zinc-500 text-sm mt-1">Personalize seu Cortex.</p>
      </div>

      {/* Perfil */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
        <h2 className="text-sm font-medium text-zinc-400 mb-3">Seu Perfil</h2>
        <div className="text-sm text-zinc-300">
          <p><span className="text-zinc-500">Nome:</span> {userName || "Não definido"}</p>
          <p><span className="text-zinc-500">Expectativa:</span> {workspace?.settings?.custom_fields?.user_expectation || "Não definida"}</p>
        </div>
      </div>

      {/* Modo Desenvolvedor */}
      <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-medium text-zinc-300">Modo Desenvolvedor</h2>
            <p className="text-xs text-zinc-500 mt-1">
              Mostra funcionalidades técnicas: Experiências, Conhecimento, Políticas, Auditoria.
            </p>
          </div>
          <button
            onClick={toggleDevMode}
            disabled={saving}
            className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
              devMode ? "bg-emerald-600" : "bg-zinc-700"
            }`}
          >
            <span
              className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                devMode ? "translate-x-6" : "translate-x-1"
              }`}
            />
          </button>
        </div>
      </div>

      {/* Políticas (só no modo dev) */}
      {devMode && policies.length > 0 && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3">Políticas Ativas</h2>
          <div className="space-y-2">
            {policies.map((p) => (
              <div key={p.id} className="flex items-center justify-between text-sm">
                <span className="text-zinc-300">{p.name}</span>
                <span className={`px-2 py-0.5 rounded text-xs ${
                  p.enabled ? "bg-emerald-900/50 text-emerald-300" : "bg-zinc-800 text-zinc-500"
                }`}>
                  {p.enabled ? "Ativa" : "Inativa"}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* API Info (só no modo dev) */}
      {devMode && (
        <div className="bg-zinc-900 rounded-xl border border-zinc-800 p-4">
          <h2 className="text-sm font-medium text-zinc-400 mb-3">API</h2>
          <div className="text-sm text-zinc-500">
            <p>Endpoint: http://localhost:8090/api/v1</p>
            <p className="mt-1">Versão: 0.1.0</p>
          </div>
        </div>
      )}
    </div>
  );
}
