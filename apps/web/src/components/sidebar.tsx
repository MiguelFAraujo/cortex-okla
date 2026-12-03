"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useEffect } from "react";
import { api, type Workspace } from "@/lib/api";

const userNav = [
  { href: "/", label: "Hoje", icon: "◈", shortcut: "1" },
  { href: "/conversas", label: "Conversas", icon: "◇", shortcut: "2" },
  { href: "/projetos", label: "Projetos", icon: "◎", shortcut: "3" },
  { href: "/pesquisar", label: "Pesquisar", icon: "◉", shortcut: "4" },
  { href: "/historico", label: "Histórico", icon: "◆", shortcut: "5" },
  { href: "/config", label: "Configurações", icon: "⬡", shortcut: "6" },
];

const devNav = [
  { href: "/evidence", label: "Evidence", icon: "◇" },
  { href: "/experience", label: "Experience", icon: "◆" },
  { href: "/corpus", label: "Corpus", icon: "◉" },
  { href: "/policies", label: "Policies", icon: "◎" },
  { href: "/audit", label: "Audit", icon: "⬡" },
];

export function Sidebar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [devMode, setDevMode] = useState(false);

  useEffect(() => {
    api.workspace.list().then((workspaces) => {
      if (workspaces.length > 0) {
        setWorkspace(workspaces[0]);
        setDevMode(workspaces[0].settings?.custom_fields?.dev_mode === "true");
      }
    }).catch(console.error);
  }, []);

  const toggleDevMode = async () => {
    const newMode = !devMode;
    setDevMode(newMode);
    if (workspace) {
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
      } catch {
        setDevMode(!newMode);
      }
    }
  };

  const userName = workspace?.settings?.custom_fields?.user_name;

  return (
    <>
      {/* Mobile header */}
      <div className="lg:hidden fixed top-0 left-0 right-0 h-14 glass border-b border-zinc-800/50 flex items-center px-4 z-50">
        <button
          onClick={() => setOpen(!open)}
          className="p-2 rounded-xl hover:bg-zinc-800/50 text-zinc-400 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            {open ? (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M6 18L18 6M6 6l12 12" />
            ) : (
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 6h16M4 12h16M4 18h16" />
            )}
          </svg>
        </button>
        <div className="ml-3">
          <h1 className="text-lg font-bold tracking-tight">
            <span className="text-gradient">Cortex</span>
          </h1>
        </div>
      </div>

      {/* Mobile overlay */}
      {open && (
        <div className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40" onClick={() => setOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-[#08080d]/95 backdrop-blur-xl border-r border-zinc-800/30 flex flex-col z-50 transition-all duration-300 ease-out ${open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        {/* Header */}
        <div className="p-6 border-b border-zinc-800/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-emerald-600/10 flex items-center justify-center border border-emerald-500/20">
              <span className="text-gradient text-lg font-bold">C</span>
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">
                <span className="text-gradient">Cortex</span>
              </h1>
              {userName ? (
                <p className="text-xs text-zinc-500">{userName}</p>
              ) : (
                <p className="text-xs text-zinc-600">Seu segundo cérebro</p>
              )}
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="flex-1 p-4 space-y-1">
          {userNav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`group flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all duration-200 ${
                  active
                    ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30"
                }`}
              >
                <span className={`text-base transition-transform duration-200 ${active ? "scale-110" : "group-hover:scale-105"}`}>
                  {item.icon}
                </span>
                {item.label}
                <span className="ml-auto text-[10px] text-zinc-600 font-mono opacity-0 group-hover:opacity-100 transition-opacity">
                  {item.shortcut}
                </span>
              </Link>
            );
          })}

          {/* Dev mode */}
          {devMode && (
            <div className="pt-6 mt-4 border-t border-zinc-800/30 animate-fade-in">
              <p className="px-3 mb-2 text-[10px] text-zinc-600 uppercase tracking-widest font-mono">OKLA</p>
              {devNav.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2 rounded-xl text-sm transition-all duration-200 ${
                      active ? "bg-emerald-500/10 text-emerald-400" : "text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/30"
                    }`}
                  >
                    <span className="text-base">{item.icon}</span>
                    {item.label}
                  </Link>
                );
              })}
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800/30">
          <button
            onClick={toggleDevMode}
            className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/30 transition-all duration-200"
          >
            <span>{devMode ? "Sair do modo dev" : "Modo Desenvolvedor"}</span>
            <span className={`w-8 h-4 rounded-full transition-colors duration-200 relative ${devMode ? "bg-emerald-600" : "bg-zinc-700"}`}>
              <span className={`absolute top-0.5 w-3 h-3 rounded-full bg-white transition-transform duration-200 ${devMode ? "left-4.5" : "left-0.5"}`} />
            </span>
          </button>
        </div>
      </aside>
    </>
  );
}
