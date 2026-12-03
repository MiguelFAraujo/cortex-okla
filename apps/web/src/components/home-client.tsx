"use client";

import { useState, useEffect } from "react";
import { api, type CognitiveStatus } from "@/lib/api";
import { CortexChat } from "@/components/cortex-chat";
import { OnboardingClient } from "@/components/onboarding-client";

export function HomeClient() {
  const [ready, setReady] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(true);
  const [userName, setUserName] = useState("");
  const [cognitive, setCognitive] = useState<CognitiveStatus | null>(null);

  useEffect(() => {
    api.cognitive.status().then(setCognitive).catch(() => {});
  }, []);

  useEffect(() => {
    // Check localStorage first (instant)
    const localComplete = localStorage.getItem("cortex_onboarding_complete");
    const localName = localStorage.getItem("cortex_user_name");

    if (localComplete === "true" && localName) {
      queueMicrotask(() => {
        setShowOnboarding(false);
        setUserName(localName);
        setReady(true);
      });
      return;
    }

    // Fallback to API
    api.workspace.list()
      .then((workspaces) => {
        const ws = workspaces[0];
        const complete = ws?.settings?.custom_fields?.onboarding_complete === "true";
        const name = ws?.settings?.custom_fields?.user_name;
        if (complete && name) {
          setShowOnboarding(false);
          setUserName(name);
          // Sync localStorage
          localStorage.setItem("cortex_onboarding_complete", "true");
          localStorage.setItem("cortex_user_name", name);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (showOnboarding) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <div className="max-w-md w-full">
          <OnboardingClient />
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col h-full">
      {cognitive && (
        <section
          aria-label="Estado cognitivo"
          className="mx-4 mt-3 grid grid-cols-2 gap-2 rounded-2xl border border-zinc-800/70 bg-zinc-950/60 p-3 text-xs sm:grid-cols-4"
        >
          <Metric label="Coletados" value={cognitive.documents} />
          <Metric label="Conhecimentos distintos" value={cognitive.clusters} />
          <Metric label="Duplicatas correlacionadas" value={cognitive.variants} />
          <Metric label="Aguardando revisão" value={cognitive.high_quality_canonicals} accent />
          <p className="col-span-2 text-zinc-600 sm:col-span-4">
            Cortex-OKLA 0.3.1 · dados locais preservados · promoção somente após revisão
          </p>
        </section>
      )}
      <div className="flex-1 flex flex-col">
        <CortexChat userName={userName} />
      </div>
    </div>
  );
}

function Metric({
  label,
  value,
  accent = false,
}: {
  label: string;
  value: number;
  accent?: boolean;
}) {
  return (
    <div>
      <p className="text-zinc-500">{label}</p>
      <p className={accent ? "mt-1 text-lg font-semibold text-emerald-400" : "mt-1 text-lg font-semibold text-zinc-200"}>
        {value}
      </p>
    </div>
  );
}
