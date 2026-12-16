import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Activity, CheckCircle2, FileCheck2, GitBranch, ListTodo, Search, Sparkles } from "lucide-react";

const initialTasks = [
  { id: "SEO-001", lane: "SEO", title: "Audit technical SEO baseline", owner: "Research Agent", status: "planned", priority: "High" },
  { id: "AEO-001", lane: "AEO", title: "Map target questions and answer intent", owner: "Content Agent", status: "planned", priority: "Medium" },
  { id: "GEO-001", lane: "GEO", title: "Review brand entities and authoritative sources", owner: "Research Agent", status: "blocked", priority: "High" },
];
export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "UCS Unified Workspace · Development" }, { name: "description", content: "SEO, AEO and GEO execution workspace." }] }),
  component: DevelopmentWorkspace,
});
function DevelopmentWorkspace() {
  const [tasks, setTasks] = useState(initialTasks);
  const [filter, setFilter] = useState("all");
  const [draft, setDraft] = useState("");
  const visible = tasks.filter((task) => filter === "all" || task.lane === filter);
  function advance(id) {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, status: task.status === "planned" ? "in_progress" : task.status === "in_progress" ? "succeeded" : task.status } : task));
  }
  function addTask(event) {
    event.preventDefault();
    const title = draft.trim();
    if (!title) return;
    setTasks((current) => [...current, { id: `LOCAL-${current.length + 1}`, lane: filter === "all" ? "SEO" : filter, title, owner: "Unassigned", status: "planned", priority: "Medium" }]);
    setDraft("");
  }
  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-violet-300">UCS · Execution Plane</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Development Workspace</h1><p className="mt-2 text-sm text-slate-400">Coordinate scoped work, capture results and prepare evidence for the Control Hub.</p></div><span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-200">Prototype · local state only</span></header>
        <section className="grid gap-3 sm:grid-cols-3"><Summary icon={<ListTodo size={18}/>} label="Visible tasks" value={String(visible.length)}/><Summary icon={<Activity size={18}/>} label="In progress" value={String(tasks.filter((task) => task.status === "in_progress").length)}/><Summary icon={<CheckCircle2 size={18}/>} label="Succeeded" value={String(tasks.filter((task) => task.status === "succeeded").length)}/></section>
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Execution board</h2><p className="mt-1 text-xs text-slate-400">Demo tasks only — no dispatch from App A has been received.</p></div><div className="flex flex-wrap gap-2">{["all","SEO","AEO","GEO"].map((item) => <button key={item} onClick={() => setFilter(item)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${filter === item ? "border-violet-300 bg-violet-300 text-slate-950" : "border-slate-700 text-slate-300"}`}>{item.toUpperCase()}</button>)}</div></div>
          <form onSubmit={addTask} className="mt-4 flex flex-col gap-2 sm:flex-row"><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={180} placeholder="Add a local prototype task…" className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-violet-300"/><button className="rounded-xl bg-violet-300 px-4 py-2 text-sm font-bold text-slate-950">Add task</button></form>
          <div className="mt-5 space-y-3">{visible.map((task) => <article key={task.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-violet-300">{task.id}</span><span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold">{task.lane}</span><span className="text-xs text-slate-500">{task.priority} priority</span></div><h3 className="mt-2 font-semibold">{task.title}</h3><p className="mt-1 text-xs text-slate-500">Owner: {task.owner}</p></div><div className="flex items-center gap-2"><span className="rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-300">{task.status.replace("_"," ")}</span>{task.status !== "succeeded" && task.status !== "blocked" && <button onClick={() => advance(task.id)} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700">Advance</button>}</div></div></article>)}</div>
        </section>
        <section className="grid gap-3 md:grid-cols-2"><div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 font-semibold"><Sparkles size={17} className="text-violet-300"/> Strategy lanes</div><p className="mt-2 text-sm text-slate-400">SEO builds search foundations. AEO structures direct answers. GEO strengthens entity clarity, authority and AI discoverability.</p></div><div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 font-semibold"><FileCheck2 size={17} className="text-emerald-300"/> Evidence checklist</div><ul className="mt-3 space-y-2 text-sm text-slate-300"><li>• Requirement and Test IDs linked to each task</li><li>• Expected vs actual result and reviewer</li><li>• Artifact reference and SHA-256 digest</li><li>• External action and approval state</li></ul></div></section>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4 text-xs text-slate-500"><span className="flex items-center gap-2"><GitBranch size={14}/> feature/ucs-unified-workspace-v1</span><span className="flex items-center gap-2"><Search size={14}/> Shared task contract · v1.0 draft</span></footer>
      </div>
    </main>
  );
}
function Summary({ icon, label, value }) {
  return <div className="rounded-xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center gap-2 text-sm text-slate-400">{icon}{label}</div><p className="mt-3 text-2xl font-bold">{value}</p></div>;
}