"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { api, type ContinuityContext, type CortexAction, type Mission } from "@/lib/api";

interface Suggestion {
  id: string;
  text: string;
  context: string;
}

export function CortexChat({ userName }: { userName: string }) {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<{ role: "user" | "cortex"; content: string; saved?: boolean; type?: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [continuity, setContinuity] = useState<ContinuityContext | null>(null);
  const [actions, setActions] = useState<CortexAction[]>([]);
  const [mission, setMission] = useState<Mission | null>(null);
  const [showContinuity, setShowContinuity] = useState(true);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const loadAll = useCallback(async () => {
    try {
      const [ctx, acts, mis] = await Promise.all([
        api.continuity.context(),
        api.actions.list(),
        api.mission.get(),
      ]);
      setContinuity(ctx);
      setActions(acts);
      setMission(mis);

      // Build suggestions
      const newSuggestions: Suggestion[] = [];

      if (ctx.summary.unresolved.length > 0) {
        newSuggestions.push({
          id: "unresolved",
          text: `${ctx.summary.unresolved.length} problema${ctx.summary.unresolved.length > 1 ? "s" : ""} pendente${ctx.summary.unresolved.length > 1 ? "s" : ""}`,
          context: "pendente"
        });
      }

      if (ctx.summary.decisions.length > 0) {
        newSuggestions.push({
          id: "decisions",
          text: `${ctx.summary.decisions.length} decisão${ctx.summary.decisions.length > 1 ? "s" : ""} recente${ctx.summary.decisions.length > 1 ? "s" : ""}`,
          context: "decisão"
        });
      }

      setSuggestions(newSuggestions);
    } catch (err) {
      console.error("Erro ao carregar:", err);
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void loadAll());
  }, [loadAll]);

  const handleContinue = () => {
    setShowContinuity(false);
    if (continuity?.continuation?.last_topic) {
      setInput(`Continuando: ${continuity.continuation.last_topic}`);
      inputRef.current?.focus();
    }
  };

  const handleAskAnything = () => {
    setShowContinuity(false);
    inputRef.current?.focus();
  };

  const classifyAndSave = async (text: string): Promise<{ response: string; saved: boolean; type: string }> => {
    const lower = text.toLowerCase();
    const now = new Date();

    // Continuity questions
    if (lower.includes("onde paramos") || lower.includes("onde eu parei") || lower.includes("continuar")) {
      if (continuity?.continuation?.last_conversation) {
        return { response: `Última conversa: ${continuity.continuation.last_conversation}\n\n${continuity.continuation.suggestion || "O que você quer fazer agora?"}`, saved: false, type: "continuity" };
      }
      return { response: "Essa é nossa primeira conversa. O que você quer me contar?", saved: false, type: "continuity" };
    }

    if (lower.includes("o que mudou") || lower.includes("novidades") || lower.includes("aconteceu")) {
      if (continuity) {
        const total = continuity.summary.total_events;
        const parts = [];
        if (continuity.summary.problems.length > 0) parts.push(`${continuity.summary.problems.length} problema${continuity.summary.problems.length > 1 ? "s" : ""}`);
        if (continuity.summary.decisions.length > 0) parts.push(`${continuity.summary.decisions.length} decisão${continuity.summary.decisions.length > 1 ? "s" : ""}`);
        if (continuity.summary.discoveries.length > 0) parts.push(`${continuity.summary.discoveries.length} descoberta${continuity.summary.discoveries.length > 1 ? "s" : ""}`);

        if (parts.length > 0) {
          return { response: `Desde a última vez:\n\n${parts.join("\n")}\n\nTotal: ${total} eventos registrados.`, saved: false, type: "continuity" };
        }
      }
      return { response: "Não há novidades desde a última vez. O que você quer me contar?", saved: false, type: "continuity" };
    }

    if (lower.includes("missão") || lower.includes("missao") || lower.includes("prioridade") || lower.includes("fazer agora")) {
      if (mission && !mission.completed) {
        return { response: `Missão de hoje:\n\n${mission.title}\n\nMotivo: ${mission.reason}\n\nAo concluir, desbloqueia: ${mission.unlocks.join(", ")}`, saved: false, type: "mission" };
      }
      return { response: "Nenhuma missão ativa. O que você quer fazer hoje?", saved: false, type: "mission" };
    }

    if (lower.includes("feito") || lower.includes("feito sozinho") || lower.includes("automação") || lower.includes("autonomo")) {
      if (actions.length > 0) {
        const list = actions.map(a => `✓ ${a.title}`).join("\n");
        return { response: `Enquanto você esteve fora:\n\n${list}`, saved: false, type: "actions" };
      }
      return { response: "Nenhuma ação autônoma registrada ainda.", saved: false, type: "actions" };
    }

    if (lower.includes("hoje") || lower.includes("que dia") || lower.includes("data")) {
      const dayNames = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
      const monthNames = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
      return { response: `Hoje é ${dayNames[now.getDay()]}, ${now.getDate()} de ${monthNames[now.getMonth()]} de ${now.getFullYear()}.`, saved: false, type: "date" };
    }

    if (lower.includes("ontem")) {
      const evidence = await api.evidence.list();
      const yesterday = new Date(now);
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayItems = evidence.filter(e => {
        const d = new Date(e.created_at);
        return d.toDateString() === yesterday.toDateString();
      });
      if (yesterdayItems.length > 0) {
        const list = yesterdayItems.map(e => `✓ ${e.title.replace(/^(Problema|Decisão|Decisao|Descoberta|Nota|Lembrete): /, "")}`).join("\n");
        return { response: `Ontem você registrou:\n\n${list}`, saved: false, type: "history" };
      }
      return { response: "Ontem não há registros. O que aconteceu?", saved: false, type: "history" };
    }

    // Standard classifications
    if (lower.includes("erro") || lower.includes("bug") || lower.includes("problema") ||
        lower.includes("não funciona") || lower.includes("nao funciona") || lower.includes("caiu") ||
        lower.includes("quebrou") || lower.includes("falhou") || lower.includes("travou")) {
      await api.evidence.create({
        title: `Problema: ${text.slice(0, 80)}`,
        content: text, source: "user", source_type: "observation",
        tags: ["problema"], confidence: 0.9,
      });
      return { response: "Registrado. Vou acompanhar a solução.", saved: true, type: "problema" };
    }

    if (lower.includes("decidi") || lower.includes("escolhi") || lower.includes("optei") ||
        lower.includes("vamos usar") || lower.includes("decisão") || lower.includes("decisao")) {
      await api.evidence.create({
        title: `Decisão: ${text.slice(0, 80)}`,
        content: text, source: "user", source_type: "document",
        tags: ["decisao"], confidence: 0.9,
      });
      return { response: "Decisão salva. Vou lembrar disso.", saved: true, type: "decisao" };
    }

    if (lower.includes("descobri") || lower.includes("aprendi") || lower.includes("notei") ||
        lower.includes("percebi") || lower.includes("importante") || lower.includes("lembrar")) {
      await api.evidence.create({
        title: `Descoberta: ${text.slice(0, 80)}`,
        content: text, source: "user", source_type: "observation",
        tags: ["descoberta"], confidence: 0.85,
      });
      return { response: "Descoberta registrada.", saved: true, type: "descoberta" };
    }

    if (lower.includes("?") || lower.includes("como") || lower.includes("por que") ||
        lower.includes("o que") || lower.includes("onde")) {
      try {
        const result = await api.query(text);
        return { response: result.answer || "Não encontrei informações.", saved: false, type: "query" };
      } catch {
        return { response: "Não encontrei nada. Quer que eu salve como lembrete?", saved: false, type: "query" };
      }
    }

    await api.evidence.create({
      title: `Nota: ${text.slice(0, 80)}`,
      content: text, source: "user", source_type: "observation",
      tags: ["nota"], confidence: 0.7,
    });
    return { response: "Registrado.", saved: true, type: "nota" };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setShowContinuity(false);
    setMessages(prev => [...prev, { role: "user", content: userMessage }]);
    setLoading(true);

    try {
      const result = await classifyAndSave(userMessage);
      setMessages(prev => [...prev, { role: "cortex", content: result.response, saved: result.saved, type: result.type }]);
      loadAll();
    } catch (err) {
      console.error("Erro:", err);
      setMessages(prev => [...prev, { role: "cortex", content: "Erro ao processar. Tente novamente." }]);
    }

    setLoading(false);
    inputRef.current?.focus();
  };

  return (
    <div className="flex-1 flex flex-col h-full">
      {/* Messages area */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        {showContinuity && continuity ? (
          <ContinuityScreen
            userName={userName}
            continuity={continuity}
            actions={actions}
            mission={mission}
            onContinue={handleContinue}
            onAskAnything={handleAskAnything}
          />
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full max-w-md mx-auto text-center animate-fade-in">
            <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/5 flex items-center justify-center border border-emerald-500/10 mb-8 animate-pulse-glow">
              <span className="text-gradient text-3xl font-bold">C</span>
            </div>
            <h1 className="text-3xl font-bold tracking-tight mb-3">
              {getGreeting()}, <span className="text-gradient">{userName}</span>.
            </h1>
            <p className="text-zinc-500 text-sm leading-relaxed max-w-sm">
              O que aconteceu hoje? Conte para mim ou faça uma pergunta.
            </p>

            {/* Suggestions */}
            {suggestions.length > 0 && (
              <div className="mt-8 space-y-2 w-full">
                {suggestions.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => { setInput(s.text); setShowContinuity(false); inputRef.current?.focus(); }}
                    className="w-full p-3 bg-zinc-900/50 border border-zinc-800/50 rounded-2xl text-sm text-zinc-400 hover:text-zinc-200 hover:border-zinc-700/50 hover:bg-zinc-800/30 transition-all duration-200"
                  >
                    <span className="text-zinc-600 text-xs">{s.context}</span>
                    <p className="mt-1">{s.text}</p>
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-4">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"} animate-slide-up`}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div
                  className={`max-w-[85%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-line ${
                    msg.role === "user"
                      ? "bg-emerald-600 text-white rounded-br-md"
                      : "bg-zinc-900/80 border border-zinc-800/50 text-zinc-200 rounded-bl-md"
                  }`}
                >
                  {msg.content}
                  {msg.saved && (
                    <div className="mt-2 text-[10px] text-emerald-400/70 uppercase tracking-wider">
                      ✓ Salvo
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="flex justify-start animate-fade-in">
                <div className="bg-zinc-900/80 border border-zinc-800/50 px-4 py-3 rounded-2xl rounded-bl-md">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                      <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                      <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                    <span className="text-xs text-zinc-500 ml-1">pensando</span>
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input area */}
      <div className="px-4 pb-6 pt-2">
        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto">
          <div className="relative group">
            <div className="absolute -inset-0.5 bg-gradient-to-r from-emerald-500/20 to-emerald-600/10 rounded-2xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 blur-sm" />
            <div className="relative flex gap-2 bg-zinc-900/80 border border-zinc-800/50 rounded-2xl p-1.5 group-focus-within:border-zinc-700/50 transition-colors duration-200">
              <input
                ref={inputRef}
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Escreva qualquer coisa..."
                className="flex-1 bg-transparent px-4 py-2.5 text-sm text-zinc-100 placeholder:text-zinc-600 focus:outline-none"
                disabled={loading}
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 disabled:hover:bg-emerald-600 rounded-xl text-white text-sm font-medium transition-all duration-200 shrink-0"
              >
                Enviar
              </button>
            </div>
          </div>
          <p className="text-center text-[10px] text-zinc-600 mt-3">
            Pressione Enter para enviar
          </p>
        </form>
      </div>
    </div>
  );
}

function ContinuityScreen({
  userName,
  continuity,
  actions,
  mission,
  onContinue,
  onAskAnything
}: {
  userName: string;
  continuity: ContinuityContext;
  actions: CortexAction[];
  mission: Mission | null;
  onContinue: () => void;
  onAskAnything: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center h-full max-w-lg mx-auto animate-fade-in">
      <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/5 flex items-center justify-center border border-emerald-500/10 mb-8">
        <span className="text-gradient text-3xl font-bold">C</span>
      </div>

      <h1 className="text-2xl font-bold tracking-tight mb-2">
        Bem-vindo de volta, <span className="text-gradient">{userName}</span>.
      </h1>

      <p className="text-zinc-400 text-sm mb-8 text-center">
        Enquanto você esteve fora, estas foram as mudanças importantes.
      </p>

      {/* Actions - What Cortex did alone */}
      {actions.length > 0 && (
        <div className="w-full mb-6">
          <p className="text-xs text-zinc-600 uppercase tracking-wider mb-3 text-center">Enquanto você esteve fora...</p>
          <div className="space-y-2">
            {actions.slice(0, 4).map((action) => (
              <div key={action.id} className="flex items-center gap-3 p-3 bg-zinc-900/50 border border-zinc-800/50 rounded-xl">
                <span className="text-emerald-500 text-sm">✓</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-zinc-200">{action.title}</p>
                  <p className="text-xs text-zinc-500 truncate">{action.description}</p>
                </div>
                <span className={`text-[10px] px-2 py-0.5 rounded ${
                  action.impact === "high" ? "bg-amber-500/10 text-amber-500" :
                  action.impact === "medium" ? "bg-blue-500/10 text-blue-500" :
                  "bg-zinc-800 text-zinc-500"
                }`}>
                  {action.impact}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mission */}
      {mission && !mission.completed && (
        <div className="w-full mb-6 p-4 bg-gradient-to-r from-emerald-500/10 to-emerald-600/5 border border-emerald-500/20 rounded-2xl">
          <p className="text-xs text-emerald-400 uppercase tracking-wider mb-2">Missão de hoje</p>
          <p className="text-sm text-zinc-200 font-medium mb-1">{mission.title}</p>
          <p className="text-xs text-zinc-500 mb-2">{mission.reason}</p>
          <p className="text-[10px] text-emerald-400/70">
            Ao concluir, desbloqueia: {mission.unlocks.join(", ")}
          </p>
        </div>
      )}

      {/* Unresolved */}
      {continuity.summary.unresolved.length > 0 && (
        <p className="text-xs text-amber-500/70 text-center mb-6">
          {continuity.summary.unresolved.length} problema{continuity.summary.unresolved.length > 1 ? "s" : ""} pendente{continuity.summary.unresolved.length > 1 ? "s" : ""}
        </p>
      )}

      {/* Actions */}
      <div className="w-full space-y-3">
        <button
          onClick={onContinue}
          className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 rounded-2xl text-white font-medium transition-all duration-200 flex items-center justify-center gap-2"
        >
          <span>▶</span> Continuar
        </button>
        <button
          onClick={onAskAnything}
          className="w-full py-4 bg-zinc-800/50 hover:bg-zinc-800 rounded-2xl text-zinc-300 font-medium transition-all duration-200 border border-zinc-700/30 flex items-center justify-center gap-2"
        >
          <span>💬</span> Perguntar qualquer coisa
        </button>
      </div>
    </div>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}
