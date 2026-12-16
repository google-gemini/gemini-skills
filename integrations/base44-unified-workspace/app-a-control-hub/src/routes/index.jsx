import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Activity, ArrowUpRight, Bot, CheckCircle2, CircleAlert, GitBranch, Layers3, ShieldCheck, Workflow } from "lucide-react";

const systems = [
  { name: "Base44 A", role: "Control & Integration Hub", state: "This workspace", tone: "bg-emerald-500" },
  { name: "Base44 B", role: "Development Workspace", state: "Feature branch ready", tone: "bg-emerald-500" },
  { name: "GitHub", role: "Repositories · PR · CI", state: "Profile scope only", tone: "bg-amber-500" },
  { name: "Notion / Dropbox / CRM", role: "External knowledge & operations", state: "Not connected", tone: "bg-slate-400" },
];
const lanes = [
  { key: "SEO", title: "Search Engine Optimization", items: ["Keyword & search-intent research", "Technical SEO and crawl health", "Content quality and internal links"] },
  { key: "AEO", title: "Answer Engine Optimization", items: ["Question and answer mapping", "FAQ and concise answer content", "Structured data validation"] },
  { key: "GEO", title: "Generative Engine Optimization", items: ["Entity and brand consistency", "Source quality and authority signals", "AI-platform visibility monitoring"] },
];

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "UCS Unified Workspace · Control Hub" }, { name: "description", content: "Unified orchestration for SEO, AEO and GEO work." }] }),
  component: ControlWorkspace,
});
function ControlWorkspace() {
  const [goal, setGoal] = useState("Increase qualified brand visibility across Google and AI answer platforms in 90 days.");
  const [created, setCreated] = useState(false);
  const [activeLane, setActiveLane] = useState("SEO");
  const [notice, setNotice] = useState("");
  const selected = lanes.find((lane) => lane.key === activeLane);
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">UCS · Control Plane</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Unified Workspace</h1><p className="mt-2 max-w-2xl text-sm text-slate-400">One place to plan, coordinate, approve and verify multi-system work.</p></div>
          <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200">Prototype · local state only</span>
        </header>
        <section className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Workflow size={17}/> Central Orchestrator</div>
            <h2 className="mt-3 text-xl font-semibold">Turn one objective into governed work</h2>
            <textarea value={goal} onChange={(event) => { setGoal(event.target.value); setCreated(false); }} rows={3} maxLength={1000} className="mt-4 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm outline-none focus:border-cyan-400" aria-label="Project objective"/>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Plan preview covers SEO + AEO + GEO. No external action is triggered.</p><button onClick={() => { setCreated(Boolean(goal.trim())); setNotice(goal.trim() ? "Local plan preview created. No tasks were dispatched." : "Enter an objective first."); }} className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-cyan-200">Generate plan preview</button></div>
            {created && <p className="mt-3 rounded-lg bg-emerald-400/10 p-3 text-sm text-emerald-200">Plan preview ready for review — approval and dispatch are not connected yet.</p>}
            {notice && <p role="status" className="mt-2 text-xs text-slate-400">{notice}</p>}
          </div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-violet-200"><ShieldCheck size={17}/> Governance</div>
            <ul className="mt-4 space-y-3 text-sm text-slate-300">{["Human approval before external writes", "Least-privilege connector scopes", "Idempotent event delivery", "Evidence hash + traceability"].map((item) => <li className="flex gap-2" key={item}><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-300"/>{item}</li>)}</ul>
          </div>
        </section>
        <section>
          <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Connected systems</h2><span className="text-xs text-slate-500">Last verified: current inspection</span></div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{systems.map((system) => <article key={system.name} className="rounded-xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center justify-between"><p className="font-semibold">{system.name}</p><span className={`h-2.5 w-2.5 rounded-full ${system.tone}`}/></div><p className="mt-1 text-xs text-slate-400">{system.role}</p><p className="mt-4 text-xs font-medium text-slate-300">{system.state}</p></article>)}</div>
        </section>
        <section className="grid gap-4 lg:grid-cols-[0.75fr_1.25fr]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Layers3 size={17}/> Visibility strategy</div><div className="mt-4 grid grid-cols-3 gap-2">{lanes.map((lane) => <button key={lane.key} onClick={() => setActiveLane(lane.key)} className={`rounded-lg border px-3 py-2 text-sm font-bold ${activeLane === lane.key ? "border-cyan-300 bg-cyan-300 text-slate-950" : "border-slate-700 text-slate-300 hover:border-slate-500"}`}>{lane.key}</button>)}</div><h3 className="mt-4 font-semibold">{selected.title}</h3><ul className="mt-3 space-y-2 text-sm text-slate-300">{selected.items.map((item) => <li className="flex gap-2" key={item}><ArrowUpRight size={15} className="mt-0.5 text-cyan-300"/>{item}</li>)}</ul></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Activity size={17}/> Shared status & evidence</div><div className="mt-4 grid gap-3 sm:grid-cols-3"><Metric label="Task lifecycle" value="Designed" detail="Persistence pending"/><Metric label="Evidence ledger" value="Specified" detail="SHA-256 required"/><Metric label="Cross-app sync" value="Not active" detail="Bridge not implemented"/></div><div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-sm text-amber-100"><CircleAlert size={16} className="mr-2 inline"/>No live sync, task persistence, approvals or provider writes are enabled in this prototype.</div></div>
        </section>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4 text-xs text-slate-500"><span className="flex items-center gap-2"><GitBranch size={14}/> feature/base44-github-integration</span><span>Control Hub · contract v1.0 draft</span></footer>
      </div>
    </main>
  );
}
function Metric({ label, value, detail }) {
  return <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-lg font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>;
}