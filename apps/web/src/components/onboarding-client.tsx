"use client";

import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

const TOTAL_STEPS = 7;

export function OnboardingClient() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [birthday, setBirthday] = useState("");
  const [memory, setMemory] = useState("");
  const [projects, setProjects] = useState("");
  const [loading, setLoading] = useState(false);

  const go = useCallback((s: number) => {
    setStep(s);
  }, []);

  const handleComplete = () => {
    if (loading) return;
    setLoading(true);

    // Save flag to localStorage FIRST (instant, no network)
    localStorage.setItem("cortex_onboarding_complete", "true");
    localStorage.setItem("cortex_user_name", name);

    // Navigate without forcing a full page reload.
    router.push("/");

    // Fire workspace save in background (best-effort)
    api.workspace.list()
      .then((ws) => {
        if (ws.length > 0) {
          api.workspace.update(ws[0].id, {
            settings: {
              ...ws[0].settings,
              custom_fields: {
                ...ws[0].settings.custom_fields,
                user_name: name,
                user_email: email,
                user_birthday: birthday,
                user_projects: projects,
                onboarding_complete: "true",
              },
            },
          }).catch(() => {});
        }
      })
      .catch(() => {});
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center gap-2 mb-12">
          {Array.from({ length: TOTAL_STEPS }, (_, i) => i + 1).map((s) => (
            <div
              key={s}
              className={`h-1 rounded-full transition-all duration-500 ${
                s === step ? "w-8 bg-emerald-500" : s < step ? "w-4 bg-emerald-500/50" : "w-4 bg-zinc-800"
              }`}
            />
          ))}
        </div>

        {step === 1 && (
          <div className="space-y-8 animate-fade-in" key="s1">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/5 flex items-center justify-center border border-emerald-500/10 mx-auto mb-6">
                <span className="text-gradient text-2xl font-bold">C</span>
              </div>
              <h1 className="text-3xl font-bold tracking-tight mb-3">Olá.</h1>
              <p className="text-zinc-500 leading-relaxed">
                Eu sou o Cortex.<br />
                Ainda não o conheço.
              </p>
              <p className="text-zinc-400 mt-4">Como gostaria que eu te chamasse?</p>
            </div>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Seu nome"
              className="w-full bg-zinc-900/50 border border-zinc-800/50 rounded-2xl px-5 py-4 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700/50 text-center text-lg transition-colors"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && name.trim() && go(2)}
            />
            <button
              onClick={() => name.trim() && go(2)}
              disabled={!name.trim()}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 rounded-2xl text-white font-medium transition-all duration-200"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-8 animate-fade-in" key="s2">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/5 flex items-center justify-center border border-emerald-500/10 mx-auto mb-6">
                <span className="text-gradient text-2xl font-bold">C</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight mb-3">
                Posso te chamar de <span className="text-gradient">{name}</span>?
              </h1>
              <p className="text-zinc-500 leading-relaxed">
                Quero ter certeza que vou te chamar certo.
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => go(3)}
                className="flex-1 py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-medium transition-all duration-200"
              >
                Sim, pode ser
              </button>
              <button
                onClick={() => { setName(""); go(1); }}
                className="flex-1 py-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-2xl text-zinc-300 font-medium transition-all duration-200 border border-zinc-700/30"
              >
                Mudar nome
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-8 animate-fade-in" key="s3">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-3">
                Prazer, <span className="text-gradient">{name}</span>.
              </h1>
              <p className="text-zinc-400">Qual seu email?</p>
              <p className="text-zinc-600 text-xs mt-2">Para sincronizar seus dispositivos.</p>
            </div>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="seu@email.com"
              className="w-full bg-zinc-900/50 border border-zinc-800/50 rounded-2xl px-5 py-4 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700/50 text-center transition-colors"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && go(4)}
            />
            <button
              onClick={() => go(4)}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-medium transition-all duration-200"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-8 animate-fade-in" key="s4">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-3">
                Certo, <span className="text-gradient">{name}</span>.
              </h1>
              <p className="text-zinc-400">Quando é seu aniversário?</p>
              <p className="text-zinc-600 text-xs mt-2">Para eu nunca esquecer.</p>
            </div>
            <input
              type="date"
              value={birthday}
              onChange={(e) => setBirthday(e.target.value)}
              className="w-full bg-zinc-900/50 border border-zinc-800/50 rounded-2xl px-5 py-4 text-zinc-100 focus:outline-none focus:border-zinc-700/50 text-center transition-colors [color-scheme:dark]"
              autoFocus
            />
            <button
              onClick={() => go(5)}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-medium transition-all duration-200"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-8 animate-fade-in" key="s5">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-3">
                Quase pronto, <span className="text-gradient">{name}</span>.
              </h1>
              <p className="text-zinc-400">O que você nunca mais quer esquecer?</p>
            </div>
            <input
              type="text"
              value={memory}
              onChange={(e) => setMemory(e.target.value)}
              placeholder="Ex: Como configurei o OmniRoute..."
              className="w-full bg-zinc-900/50 border border-zinc-800/50 rounded-2xl px-5 py-4 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700/50 text-center transition-colors"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && go(6)}
            />
            <button
              onClick={() => go(6)}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-medium transition-all duration-200"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-8 animate-fade-in" key="s6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-3">
                Certo, <span className="text-gradient">{name}</span>.
              </h1>
              <p className="text-zinc-400">Em quais projetos você trabalha?</p>
            </div>
            <input
              type="text"
              value={projects}
              onChange={(e) => setProjects(e.target.value)}
              placeholder="Ex: Cortex, GoBot, OmniRoute..."
              className="w-full bg-zinc-900/50 border border-zinc-800/50 rounded-2xl px-5 py-4 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700/50 text-center transition-colors"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && go(7)}
            />
            <button
              onClick={() => go(7)}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-medium transition-all duration-200"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 7 && (
          <div className="space-y-8 animate-fade-in" key="s7">
            <div className="text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/5 flex items-center justify-center border border-emerald-500/10 mx-auto mb-6">
                <span className="text-gradient text-2xl font-bold">✓</span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight mb-3">
                Pronto, <span className="text-gradient">{name}</span>.
              </h1>
              <p className="text-zinc-400 leading-relaxed">
                Eu sou o Cortex.<br />
                Vou ajudar você a não perder o que é importante.<br />
                Nunca vou esquecer seu aniversário.<br />
                E vou sincronizar entre todos os seus dispositivos.
              </p>
            </div>
            <button
              onClick={handleComplete}
              disabled={loading}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 rounded-2xl text-white font-medium transition-all duration-200"
            >
              {loading ? "Preparando..." : "Começar"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
