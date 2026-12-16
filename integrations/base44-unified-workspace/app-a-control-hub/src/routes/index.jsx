import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowUpRight, Bot, CheckCircle2, CircleAlert, GitBranch, Layers3, Loader2, RefreshCw, ShieldCheck, Workflow } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { buildWorkspaceTaskRecords } from "@/lib/workspace-plan";

const lanes = [
  { key: "SEO", title: "Search Engine Optimization", items: ["Keyword and search-intent research", "Technical SEO and crawl health", "Content quality and internal links"] },
  { key: "AEO", title: "Answer Engine Optimization", items: ["Question and answer mapping", "FAQ and concise answer content", "Structured data validation"] },
  { key: "GEO", title: "Generative Engine Optimization", items: ["Entity and brand consistency", "Source quality and authority signals", "AI-platform visibility monitoring"] },
];
const systemStates = [
  { name: "Base44 A", role: "Control & Integration Hub", state: "Persistent data enabled", tone: "bg-emerald-500" },
  { name: "Base44 B", role: "Development Workspace", state: "Separate store · bridge pending", tone: "bg-amber-500" },
  { name: "GitHub", role: "Repository · PR · CI", state: "Draft PR #10 · Base44 connector disconnected", tone: "bg-amber-500" },
  { name: "Other systems", role: "Notion · Dropbox · CRM", state: "Not connected", tone: "bg-slate-400" },
];

export const Route = createFileRoute("/")({
  ssr: false,
  head: () => ({ meta: [{ title: "UCS Unified Workspace · Control Hub" }, { name: "description", content: "Persistent orchestration for governed multi-system work." }] }),
  component: ControlWorkspace,
});

function ControlWorkspace() {
  const { user, isAuthenticated, isLoadingAuth, navigateToLogin } = useAuth();
  const [goal, setGoal] = useState("Increase qualified brand visibility across Google and AI answer platforms in 90 days.");
  const [activeLane, setActiveLane] = useState("SEO");
  const [projects, setProjects] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [filter, setFilter] = useState("all");
  const selected = lanes.find((lane) => lane.key === activeLane);
  const visibleTasks = useMemo(() => tasks.filter((task) => filter === "all" || task.assigned_app === filter), [tasks, filter]);

  const loadWorkspace = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError("");
    try {
      const [projectResult, taskResult] = await Promise.all([
        base44.entities.WorkspaceProject.list({ sort: "-created_date", limit: 50 }),
        base44.entities.WorkspaceTask.list({ sort: "-created_date", limit: 100 }),
      ]);
      setProjects(Array.isArray(projectResult) ? projectResult : (projectResult?.items ?? []));
      setTasks(Array.isArray(taskResult) ? taskResult : (taskResult?.items ?? []));
    } catch (err) {
      setError(err?.message || "Unable to load persistent workspace records.");
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isLoadingAuth && isAuthenticated) loadWorkspace();
    if (!isLoadingAuth && !isAuthenticated) setLoading(false);
  }, [isLoadingAuth, isAuthenticated, loadWorkspace]);

  async function createGovernedPlan(event) {
    event.preventDefault();
    const objective = goal.trim();
    if (!objective || creating) return;
    setCreating(true);
    setError("");
    setNotice("");
    const correlationId = crypto.randomUUID();
    try {
      const project = await base44.entities.WorkspaceProject.create({
        name: objective.slice(0, 120),
        description: objective,
        status: "active",
        owner_user_id: user.id,
        version: 1,
      });
      const taskRecords = buildWorkspaceTaskRecords({ projectId: project.id, objective, requesterId: user.id, correlationId, idFactory: () => crypto.randomUUID() });
      const createdTasks = await base44.entities.WorkspaceTask.bulkCreate(taskRecords);
      setProjects((current) => [project, ...current]);
      const newTasks = Array.isArray(createdTasks) ? createdTasks : (createdTasks?.items ?? []);
      setTasks((current) => [...newTasks, ...current]);
      setNotice(`Project saved. ${taskRecords.length} governed tasks created in App A. App B dispatch is still pending the secure bridge.`);
    } catch (err) {
      setError(err?.message || "Project or task creation failed. Check the saved records before retrying.");
      await loadWorkspace();
    } finally {
      setCreating(false);
    }
  }

  if (isLoadingAuth) return <main className="min-h-screen bg-slate-950 text-slate-100 grid place-items-center"><Loader2 className="animate-spin"/> <span className="sr-only">Checking sign-in…</span></main>;
  if (!isAuthenticated) return <main className="min-h-screen bg-slate-950 text-slate-100 grid place-items-center p-6"><section className="max-w-md rounded-2xl border border-slate-800 bg-slate-900 p-8 text-center"><h1 className="text-2xl font-bold">Sign in to Unified Workspace</h1><p className="mt-3 text-sm text-slate-400">Projects, tasks and evidence are stored in a private owner-scoped workspace.</p><button onClick={navigateToLogin} className="mt-6 rounded-xl bg-cyan-300 px-5 py-3 font-semibold text-slate-950">Sign in</button></section></main>;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
        <header className="flex flex-wrap items-center justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.25em] text-cyan-300">UCS · Control Plane</p><h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">Unified Workspace</h1><p className="mt-2 max-w-2xl text-sm text-slate-400">Plan, coordinate, approve and verify multi-system work. Signed in as {user?.full_name || user?.email}.</p></div><div className="flex items-center gap-2"><span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-3 py-1.5 text-xs font-semibold text-emerald-200">Persistent App A store</span><button onClick={loadWorkspace} disabled={loading} className="rounded-lg border border-slate-700 p-2 text-slate-300 disabled:opacity-50" aria-label="Refresh workspace"><RefreshCw size={16} className={loading ? "animate-spin" : ""}/></button></div></header>
        <section className="grid gap-4 lg:grid-cols-[1.3fr_0.7fr]">
          <form onSubmit={createGovernedPlan} className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Workflow size={17}/> Central Orchestrator</div>
            <h2 className="mt-3 text-xl font-semibold">Turn one objective into governed work</h2>
            <textarea value={goal} onChange={(event) => setGoal(event.target.value)} rows={3} maxLength={1000} required className="mt-4 w-full rounded-xl border border-slate-700 bg-slate-950 p-3 text-sm outline-none focus:border-cyan-400" aria-label="Project objective"/>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><p className="text-xs text-slate-500">Creates one project and nine SEO/AEO/GEO tasks in App A's persistent database.</p><button disabled={creating || !goal.trim()} className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50">{creating ? "Saving…" : "Create governed plan"}</button></div>
            {error && <p role="alert" className="mt-3 rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</p>}
            {notice && <p role="status" className="mt-3 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-sm text-emerald-200">{notice}</p>}
          </form>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-violet-200"><ShieldCheck size={17}/> Governance</div><ul className="mt-4 space-y-3 text-sm text-slate-300">{["Human approval before external writes","Least-privilege connector scopes","Idempotent event delivery","Evidence hash + traceability"].map((item) => <li className="flex gap-2" key={item}><CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-300"/>{item}</li>)}</ul><p className="mt-4 text-xs text-slate-500">Creating internal project records does not dispatch external actions.</p></div>
        </section>
        <section><div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-semibold">Connected systems</h2><span className="text-xs text-slate-500">Live connector status from latest inspection</span></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{systemStates.map((system) => <article key={system.name} className="rounded-xl border border-slate-800 bg-slate-900 p-4"><div className="flex items-center justify-between"><p className="font-semibold">{system.name}</p><span className={`h-2.5 w-2.5 rounded-full ${system.tone}`}/></div><p className="mt-1 text-xs text-slate-400">{system.role}</p><p className="mt-4 text-xs font-medium text-slate-300">{system.state}</p></article>)}</div></section>
        <section className="grid gap-4 lg:grid-cols-[0.75fr_1.25fr]">
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Layers3 size={17}/> Visibility strategy</div><div className="mt-4 grid grid-cols-3 gap-2">{lanes.map((lane) => <button type="button" key={lane.key} onClick={() => setActiveLane(lane.key)} className={`rounded-lg border px-3 py-2 text-sm font-bold ${activeLane === lane.key ? "border-cyan-300 bg-cyan-300 text-slate-950" : "border-slate-700 text-slate-300"}`}>{lane.key}</button>)}</div><h3 className="mt-4 font-semibold">{selected.title}</h3><ul className="mt-3 space-y-2 text-sm text-slate-300">{selected.items.map((item) => <li className="flex gap-2" key={item}><ArrowUpRight size={15} className="mt-0.5 text-cyan-300"/>{item}</li>)}</ul></div>
          <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex items-center gap-2 text-sm font-semibold text-cyan-200"><Activity size={17}/> Shared status & evidence</div><div className="mt-4 grid gap-3 sm:grid-cols-3"><Metric label="Projects saved" value={String(projects.length)} detail="App A persistent records"/><Metric label="Tasks saved" value={String(tasks.length)} detail="Owner-scoped task ledger"/><Metric label="Cross-app sync" value="Pending" detail="Signed bridge not activated"/></div><div className="mt-4 rounded-xl border border-amber-400/20 bg-amber-400/5 p-3 text-sm text-amber-100"><CircleAlert size={16} className="mr-2 inline"/>App A persistence is active. App B has its own store; secure cross-app delivery remains a separate milestone.</div></div>
        </section>
        <section className="rounded-2xl border border-slate-800 bg-slate-900 p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Recent governed tasks</h2><p className="mt-1 text-xs text-slate-400">Records currently visible to this signed-in user.</p></div><span className="text-xs text-slate-500">{loading ? "Loading…" : `${visibleTasks.length} records`}</span></div><div className="mt-3 flex flex-wrap gap-2">{["all","app_b","github","external"].map((value) => <button type="button" key={value} onClick={() => setFilter(value)} className={`rounded-lg border px-3 py-1.5 text-xs ${filter === value ? "border-cyan-300 bg-cyan-300 text-slate-950" : "border-slate-700 text-slate-300"}`}>{value === "all" ? "All" : value}</button>)}</div>{visibleTasks.length === 0 ? <p className="py-8 text-center text-sm text-slate-500">{loading ? "Loading saved tasks…" : "No task records yet. Create a governed plan above."}</p> : <div className="mt-4 space-y-2">{visibleTasks.slice(0,20).map((task) => <article key={task.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3"><div><p className="text-xs text-cyan-300">{task.task_id?.slice(0,8)} · {task.assigned_app}</p><p className="mt-1 text-sm font-medium">{task.title}</p><p className="mt-1 text-xs text-slate-500">{task.status} · {task.priority}</p></div><span className="rounded-full border border-slate-700 px-2 py-1 text-xs text-slate-400">{task.source_of_truth}</span></article>)}</div>}</section>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4 text-xs text-slate-500"><span className="flex items-center gap-2"><GitBranch size={14}/> feature/base44-github-integration</span><span><Bot size={13} className="mr-1 inline"/> Control Hub · persistent data model v1.0</span></footer>
      </div>
    </main>
  );
}
function Metric({ label, value, detail }) {
  return <div className="rounded-xl bg-slate-950 p-3"><p className="text-xs text-slate-500">{label}</p><p className="mt-2 text-lg font-bold">{value}</p><p className="mt-1 text-xs text-slate-500">{detail}</p></div>;
}