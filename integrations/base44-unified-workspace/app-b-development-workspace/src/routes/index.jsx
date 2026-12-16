import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, CheckCircle2, FileCheck2, GitBranch, ListTodo, Loader2, Plus, RefreshCw, Search, Sparkles } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { buildDevelopmentTaskRecord, nextDevelopmentTaskStatus } from "@/lib/task-contract";

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [{ title: "UCS Unified Workspace · Development" }, { name: "description", content: "Persistent SEO, AEO and GEO execution workspace." }] }),
  component: DevelopmentWorkspace,
});

function DevelopmentWorkspace() {
  const { user, isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [filter, setFilter] = useState("all");
  const [draft, setDraft] = useState("");
  const [lane, setLane] = useState("SEO");
  const [priority, setPriority] = useState("medium");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadTasks = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError("");
    try {
      const result = await base44.entities.DevelopmentTask.list({ sort: "-created_date", limit: 100 });
      setTasks(Array.isArray(result) ? result : (result?.items ?? []));
    } catch (err) {
      setError(err?.message || "Unable to load saved tasks. Check your access and try again.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isLoadingAuth && isAuthenticated) loadTasks();
    if (!isLoadingAuth && !isAuthenticated) setLoading(false);
  }, [isLoadingAuth, isAuthenticated, loadTasks]);

  const visible = useMemo(() => tasks.filter((task) => filter === "all" || task.lane === filter), [tasks, filter]);
  const inProgress = tasks.filter((task) => task.status === "running").length;
  const succeeded = tasks.filter((task) => task.status === "succeeded").length;

  async function addTask(event) {
    event.preventDefault();
    const title = draft.trim();
    if (!title || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    const taskRecord = buildDevelopmentTaskRecord({ title, lane, priority, idFactory: () => crypto.randomUUID() });
    try {
      const created = await base44.entities.DevelopmentTask.create(taskRecord);
      setTasks((current) => [created, ...current]);
      setDraft("");
      setNotice("Task saved to the persistent DevelopmentTask store.");
    } catch (err) {
      setError(err?.message || "Task could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function advance(task) {
    const next = nextDevelopmentTaskStatus(task.status);
    if (!next || busyId) return;
    setBusyId(task.id);
    setError("");
    setNotice("");
    try {
      const updated = await base44.entities.DevelopmentTask.update(task.id, { status: next });
      setTasks((current) => current.map((item) => item.id === task.id ? { ...item, ...updated, status: next } : item));
      setNotice(`Task ${task.task_id?.slice(0, 8) || task.id} updated to ${next}.`);
    } catch (err) {
      setError(err?.message || "Task status update failed.");
    } finally {
      setBusyId("");
    }
  }

  if (isLoadingAuth) return <main className="min-h-screen bg-slate-950 text-slate-100 grid place-items-center"><Loader2 className="animate-spin" /> <span className="sr-only">Checking sign-in…</span></main>;
  if (!isAuthenticated) return <main className="min-h-screen bg-slate-950 text-slate-100 grid place-items-center p-6"><section className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center"><h1 className="text-2xl font-bold">Sign in to Development Workspace</h1><p className="mt-3 text-sm text-slate-400">Tasks are stored in a private, owner-scoped workspace. Sign in to view or create them.</p><button onClick={navigateToLogin} className="mt-6 rounded-xl bg-violet-300 px-5 py-3 font-semibold text-slate-950">Sign in</button></section></main>;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-violet-300">UCS · Execution Plane</p><h1 className="mt-2 text-3xl font-bold sm:text-4xl">Development Workspace</h1><p className="mt-2 text-sm text-slate-400">Persistent task records for {user?.full_name || user?.email || "your workspace"}.</p></div>
          <div className="flex items-center gap-2"><span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200">Persistent storage · owner scoped</span><button onClick={loadTasks} disabled={loading} className="rounded-lg border border-slate-700 p-2 text-slate-300 disabled:opacity-50" aria-label="Refresh tasks"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button></div>
        </header>
        <section className="grid gap-3 sm:grid-cols-3"><Summary icon={<ListTodo size={18}/>} label="Saved tasks" value={String(tasks.length)}/><Summary icon={<Activity size={18}/>} label="In progress" value={String(inProgress)}/><Summary icon={<CheckCircle2 size={18}/>} label="Succeeded" value={String(succeeded)}/></section>
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Execution board</h2><p className="mt-1 text-xs text-slate-400">Changes are saved to Base44. Cross-app dispatch from App A is not enabled yet.</p></div><div className="flex flex-wrap gap-2">{["all","SEO","AEO","GEO"].map((item) => <button key={item} onClick={() => setFilter(item)} className={`rounded-lg border px-3 py-2 text-xs font-semibold ${filter === item ? "border-violet-300 bg-violet-300 text-slate-950" : "border-slate-700 text-slate-300"}`}>{item.toUpperCase()}</button>)}</div></div>
          <form onSubmit={addTask} className="mt-4 grid gap-2 sm:grid-cols-[1fr_110px_130px_auto]"><input value={draft} onChange={(event) => setDraft(event.target.value)} maxLength={180} required placeholder="Describe a task…" className="min-w-0 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-violet-300"/><select value={lane} onChange={(event) => setLane(event.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="SEO">SEO</option><option value="AEO">AEO</option><option value="GEO">GEO</option></select><select value={priority} onChange={(event) => setPriority(event.target.value)} className="rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select><button disabled={saving || !draft.trim()} className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50"><Plus size={16}/>{saving ? "Saving…" : "Add task"}</button></form>
          {error && <p role="alert" className="mt-4 rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</p>}
          {notice && <p role="status" className="mt-4 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">{notice}</p>}
          {loading ? <div className="flex items-center gap-2 py-10 text-sm text-slate-400"><Loader2 className="animate-spin" size={16}/> Loading saved tasks…</div> : visible.length === 0 ? <div className="py-12 text-center"><Search className="mx-auto text-slate-600" size={26}/><p className="mt-3 font-medium">No saved tasks in this view</p><p className="mt-1 text-sm text-slate-500">Create a task above. It will be saved to the workspace database.</p></div> : <div className="mt-5 space-y-3">{visible.map((task) => <article key={task.id} className="rounded-xl border border-slate-800 bg-slate-950 p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="text-xs font-bold text-violet-300">{task.task_id?.slice(0, 8) || task.id}</span><span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] font-semibold">{task.lane}</span><span className="text-xs text-slate-500">{task.priority} priority</span></div><h3 className="mt-2 font-semibold">{task.title}</h3><p className="mt-1 text-xs text-slate-500">Owner: {task.assigned_to || "Unassigned"} · Created {task.created_date ? new Date(task.created_date).toLocaleString("en-GB", { timeZone: "Asia/Bangkok" }) : "just now"}</p></div><div className="flex items-center gap-2"><span className="rounded-full border border-slate-700 px-2.5 py-1 text-xs text-slate-300">{task.status?.replace("_"," ")}</span>{["queued","received","running"].includes(task.status) && <button disabled={busyId === task.id || !!busyId} onClick={() => advance(task)} className="rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold hover:bg-slate-700 disabled:opacity-50">{busyId === task.id ? "Saving…" : task.status === "running" ? "Complete" : "Start"}</button>}</div></div></article>)}</div>}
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