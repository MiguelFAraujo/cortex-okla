"use client";

import { useState } from "react";
import { api } from "@/lib/api";

interface UserProfile {
  name: string;
  role: string;
  expectation: string;
}

export function Onboarding({ onComplete }: { onComplete: (profile: UserProfile) => void }) {
  const [step, setStep] = useState(1);
  const [profile, setProfile] = useState<UserProfile>({
    name: "",
    role: "",
    expectation: "",
  });
  const [loading, setLoading] = useState(false);

  const handleComplete = async () => {
    setLoading(true);
    try {
      // Save profile to workspace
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
            },
          },
        });
      }
      onComplete(profile);
    } catch (err) {
      console.error("Failed to save profile:", err);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full">
        {/* Step 1: Name */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-3xl font-bold tracking-tight mb-2">Ola.</h1>
              <p className="text-zinc-500">
                Antes de comecarmos...
              </p>
              <p className="text-zinc-500 mt-1">
                Como voce gostaria que eu chamasse voce?
              </p>
            </div>

            <input
              type="text"
              value={profile.name}
              onChange={(e) => setProfile({ ...profile, name: e.target.value })}
              placeholder="Seu nome"
              className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700 text-center text-lg"
              autoFocus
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

        {/* Step 2: Role */}
        {step === 2 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-2">
                Ola, {profile.name}.
              </h1>
              <p className="text-zinc-500">
                Em que voce trabalha?
              </p>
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

        {/* Step 3: Expectation */}
        {step === 3 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-2">
                Entendido, {profile.name}.
              </h1>
              <p className="text-zinc-500">
                O que voce espera que eu faca por voce?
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

        {/* Step 4: First memory */}
        {step === 4 && (
          <div className="space-y-6">
            <div className="text-center">
              <h1 className="text-2xl font-bold tracking-tight mb-2">
                Pronto, {profile.name}.
              </h1>
              <p className="text-zinc-500">
                Ainda nao conheco sua forma de trabalhar.
              </p>
              <p className="text-zinc-500 mt-1">
                Vou aprender observando o que voce considera importante.
              </p>
            </div>

            <div className="mt-8">
              <p className="text-zinc-400 text-sm mb-3">
                Para comecar... O que voce nunca mais quer esquecer?
              </p>

              <input
                type="text"
                value={profile.expectation}
                onChange={(e) => setProfile({ ...profile, expectation: e.target.value })}
                placeholder="Ex: Como configurei o OmniRoute..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-4 py-3 text-zinc-100 placeholder:text-zinc-600 focus:outline-none focus:border-zinc-700"
              />
            </div>

            <button
              onClick={handleComplete}
              disabled={loading}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl text-white transition-colors"
            >
              {loading ? "Salvando..." : "Comecar"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
