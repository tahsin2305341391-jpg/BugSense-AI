import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  Boxes, Database, GitCompareArrows, History, Info, LayoutDashboard, Menu, PanelLeftClose, PanelLeftOpen, Sparkles, X,
} from "lucide-react";
import { Logo, GithubIcon } from "../brand";
import { ThemeToggle } from "../theme";
import { Tip } from "../ui/tooltip";
import { Button } from "../ui/button";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/api";
import type { Health } from "@/lib/types";
import type { ApiState } from "@/hooks/useApi";
import { PROJECT } from "@/lib/project";
import { cn } from "@/lib/utils";

const NAV = [
  { group: "Workspace", items: [
    { to: "/app", label: "Overview", icon: LayoutDashboard, end: true },
    { to: "/app/predict", label: "Prediction Studio", icon: Sparkles },
    { to: "/app/history", label: "History", icon: History },
  ]},
  { group: "Research", items: [
    { to: "/app/models", label: "Model comparison", icon: GitCompareArrows },
    { to: "/app/dataset", label: "Dataset analytics", icon: Database },
    { to: "/app/architecture", label: "System architecture", icon: Boxes },
    { to: "/app/about", label: "About the project", icon: Info },
  ]},
];

function ApiStatus({ collapsed, health }: {
  collapsed: boolean;
  health: ApiState<Health>;
}) {
  const { data, error } = health;
  const state = error ? "offline" : !data ? "checking" : data.status;
  const color = state === "ok" ? "bg-good" : state === "degraded" ? "bg-warn" : state === "checking" ? "bg-text-3" : "bg-bad";
  const label = state === "ok" ? `API online · ${data?.models_loaded.length} models loaded`
    : state === "degraded" ? "API degraded — some models unavailable"
    : state === "checking" ? "Checking API…" : state === "unavailable" ? "Models not loaded" : "API offline";
  const dot = <span className={cn("size-2 shrink-0 rounded-full", color, state === "checking" && "animate-pulse")} />;
  return collapsed ? (
    <Tip content={label} side="right"><span className="grid h-8 place-items-center" role="status" aria-label={label}>{dot}</span></Tip>
  ) : (
    <div role="status" className="flex items-center gap-2 rounded-md px-2.5 py-2 text-xs text-text-2">{dot}<span className="truncate">{label}</span></div>
  );
}

function SidebarNav({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  return (
    <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
      {NAV.map((g) => (
        <div key={g.group}>
          {!collapsed && <p className="mb-1.5 px-2.5 text-xs font-medium text-text-3">{g.group}</p>}
          <ul className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon, end }) => {
              const link = (
                <NavLink to={to} end={end} aria-label={label} onClick={onNavigate}
                  className={({ isActive }) => cn(
                    "relative flex h-9 items-center gap-3 rounded-md px-2.5 text-sm transition-colors",
                    collapsed && "justify-center px-0",
                    isActive ? "bg-indigo-soft font-medium text-text" : "text-text-2 hover:bg-surface-2 hover:text-text",
                  )}>
                  {({ isActive }) => (<>
                    {isActive && <span className="absolute inset-y-2 left-0 w-0.5 rounded-full bg-indigo" />}
                    <Icon className={cn("size-[17px] shrink-0", isActive && "text-indigo")} />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </>)}
                </NavLink>
              );
              return <li key={to}>{collapsed ? <Tip content={label} side="right">{link}</Tip> : link}</li>;
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function AppShell() {
  const health = useApi("health", api.health);
  const [slowLoading, setSlowLoading] = useState(false);

  useEffect(() => {
    setSlowLoading(false);
    if (!health.loading) return;
    const timer = window.setTimeout(
      () => setSlowLoading(true), 5000
    );
    return () => window.clearTimeout(timer);
  }, [health.loading]);
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem("bugsense-sidebar") === "1"; } catch { return false; } });
  const [mobileOpen, setMobileOpen] = useState(false);
  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileOpen]);
  const location = useLocation();
  useEffect(() => { try { localStorage.setItem("bugsense-sidebar", collapsed ? "1" : "0"); } catch { /* ignore */ } }, [collapsed]);
  useEffect(() => { window.scrollTo(0, 0); }, [location.pathname]);

  return (
    <div className="min-h-dvh bg-bg">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>

      {/* Desktop sidebar */}
      <aside className={cn("fixed inset-y-0 left-0 z-30 hidden flex-col border-r border-line bg-surface transition-[width] duration-200 lg:flex", collapsed ? "w-[68px]" : "w-60")}>
        <div className={cn("flex h-14 items-center border-b border-line px-4", collapsed && "justify-center px-0")}>
          <Link to="/" aria-label="BugSense AI home"><Logo collapsed={collapsed} /></Link>
        </div>
        <SidebarNav collapsed={collapsed} />
        <div className="space-y-1 border-t border-line p-3">
          <ApiStatus collapsed={collapsed} health={health} />
          <Button variant="ghost" size="sm" onClick={() => setCollapsed((c) => !c)} className={cn("w-full", collapsed ? "justify-center px-0" : "justify-start")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"} aria-expanded={!collapsed}>
            {collapsed ? <PanelLeftOpen /> : <><PanelLeftClose /> Collapse</>}
          </Button>
        </div>
      </aside>

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div className="fixed inset-0 z-40 bg-[#050a14]/60 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setMobileOpen(false)} />
            <motion.aside role="dialog" aria-label="Navigation" className="fixed inset-y-0 left-0 z-50 flex w-72 max-w-full flex-col border-r border-line bg-surface lg:hidden"
              initial={{ x: -288 }} animate={{ x: 0 }} exit={{ x: -288 }} transition={{ type: "tween", duration: 0.2 }}>
              <div className="flex h-14 items-center justify-between border-b border-line px-4">
                <Logo />
                <Button variant="ghost" size="icon" onClick={() => setMobileOpen(false)} aria-label="Close navigation"><X /></Button>
              </div>
              <SidebarNav collapsed={false} onNavigate={() => setMobileOpen(false)} />
              <div className="border-t border-line p-3"><ApiStatus collapsed={false} health={health} /></div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className={cn("transition-[padding] duration-200", collapsed ? "lg:pl-[68px]" : "lg:pl-60")}>
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-bg/85 px-4 backdrop-blur-md sm:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open navigation" aria-expanded={mobileOpen}><Menu /></Button>
          <Link to="/" className="lg:hidden"><Logo /></Link>
          <div className="ml-auto flex items-center gap-1">
            <Button variant="ghost" size="sm" asChild className="hidden sm:inline-flex">
              <Link to="/app/predict"><Sparkles /> New prediction</Link>
            </Button>
            <Button variant="ghost" size="icon" asChild>
              <a href={PROJECT.repo} target="_blank" rel="noreferrer" aria-label="GitHub repository"><GithubIcon /></a>
            </Button>
            <ThemeToggle />
          </div>
        </header>
        <main id="main" className="mx-auto w-full max-w-[1240px] px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
          {health.loading && slowLoading && (
      <div role="status" className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm text-text">
        <p className="font-semibold">Connecting to AI server...</p>
        <p className="mt-1 text-text-2">
          The free hosting server may be waking up.
          The first request can take about a minute.
        </p>
      </div>
    )}

    {!health.loading && (
      health.error || health.data?.status !== "ok"
    ) && (
      <div role="alert" className="mb-4 rounded-lg border border-line bg-surface p-4 text-sm text-text">
        <p className="font-semibold">AI server is not fully available</p>
        <p className="mt-1 text-text-2">
          Check the connection or try again.
        </p>
        <Button className="mt-3" variant="outline"
          size="sm" onClick={health.reload}>
          Retry connection
        </Button>
      </div>
    )}

    <AnimatePresence mode="wait">
            <motion.div key={location.pathname} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
              <Outlet />
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

