"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

interface UserProfile {
  name: string;
  role: string;
  expectation: string;
  firstMemory: string;
}

export default function OnboardingPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>({
    name: "",
    role: "",
    expectation: "",
    firstMemory: "",
  });
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    setLoading(true);
    try {
      const workspaces = await api.workspace.list();
      if (workspaces.length > 0) {
        await api.workspace.update(workspaces[0].id, {
          settings: {
            ...workspaces[0].settings,
            custom_fields: {
              ...workspaces[0].settings.custom_fields,
              user_name: profile.name,
              user_role: profile.role,
              user_expectation: profile.expectation,
              onboarding_complete: "true",
            },
          },
        });
      }

      if (profile.firstMemory.trim()) {
        await api.evidence.create({
          title: `Primeira memória: ${profile.firstMemory.slice(0, 80)}`,
          content: profile.firstMemory,
          source: "user",
          source_type: "observation",
          tags: ["pessoal", "perfil", "lembranca"],
          confidence: 1.0,
        });
      }

      router.push("/");
    } catch (err) {
      console.error("Erro ao salvar perfil:", err);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {step === 1 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-3xl font-bold tracking-tight mb-2">Olá.</h1>
              <p className="text-zinc-500">Antes de começarmos...</p>
              <p className="text-zinc-500 mt-1">
                Como você gostaria que eu te chamasse?
              </p>
            </div>

            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              placeholder="Seu nome"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700 text-center text-lg"
              autoFocus
              onKeyDown={(e) => e.key === "Enter" && profile.name.trim() && setStep(2)}
            />

            <button
              onClick={() => profile.name.trim() && setStep(2)}
              disabled={!profile.name.trim()}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl text-white transition-colors"
            >
              Continuar
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-2">
                Olá, {profile.name}.
              </h1>
              <p className="text-zinc-500">Em que você trabalha?</p>
            </div>

            <div className="space-y-2">
              {[
                "Desenvolvimento",
                "Engenharia",
                "Pesquisa",
                "Empresa",
                "Outro",
              ].map((role) => (
                <button
                  key={role}
                  onClick={() => {
                    setProfile({ ...profile, role });
                    setStep(3);
                  }}
                  className="w-full p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-left hover:border-zinc-700 transition-colors"
                >
                  {role}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-2">
                Entendido, {profile.name}.
              </h1>
              <p className="text-zinc-500">
                O que você espera que eu faça por você?
              </p>
            </div>

            <div className="space-y-2">
              {[
                "Quero lembrar de tudo que aprendo.",
                "Quero organizar meus projetos.",
                "Quero treinar agentes.",
                "Outro...",
              ].map((exp) => (
                <button
                  key={exp}
                  onClick={() => {
                    setProfile({ ...profile, expectation: exp });
                    setStep(4);
                  }}
                  className="w-full p-3 bg-zinc-900 border border-zinc-800 rounded-xl text-left hover:border-zinc-700 transition-colors"
                >
                  {exp}
                </button>
              ))}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-2">
                Pronto, {profile.name}.
              </h1>
              <p className="text-zinc-500">
                Ainda não conheço sua forma de trabalhar.
              </p>
              <p className="text-zinc-500 mt-1">
                Vou aprender observando o que você considera importante.
              </p>
            </div>

            <div className="mt-8">
              <p className="text-zinc-400 text-sm mb-3">
                Para começar... O que você nunca mais quer esquecer?
              </p>

              <input
                type="text"
                value={profile.firstMemory}
                onChange={(e) => setProfile({ ...profile, firstMemory: e.target.value })}
                placeholder="Ex: Como configurei o OmniRoute..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
                onKeyDown={(e) => e.key === "Enter" && handleComplete()}
              />
            </div>

            <button
              onClick={handleComplete}
              disabled={loading}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl text-white transition-colors"
            >
              {loading ? "Salvando..." : "Começar"}
            </button>
          </div>
        )}

        {/* Progress dots */}
        <div className="flex justify-center gap-2 mt-8">
          {[1, 2, 3, 4].map((s) => (
            <div
              key={s}
              className={`w-2 h-2 rounded-full transition-colors ${
                s === step ? "bg-emerald-500" : s < step ? "bg-emerald-800" : "bg-zinc-700"
              }`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
