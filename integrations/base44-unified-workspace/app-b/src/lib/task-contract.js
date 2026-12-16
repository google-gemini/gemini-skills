export const DEVELOPMENT_TASK_LANES = ["SEO", "AEO", "GEO"];
export const DEVELOPMENT_TASK_PRIORITIES = ["low", "medium", "high", "critical"];

export function nextDevelopmentTaskStatus(status) {
  if (status === "queued" || status === "received") return "running";
  if (status === "running") return "succeeded";
  return null;
}

export function buildDevelopmentTaskRecord({ title, lane, priority, idFactory }) {
  const cleanTitle = typeof title === "string" ? title.trim() : "";
  if (!cleanTitle || cleanTitle.length > 180) throw new Error("Task title must contain 1–180 characters.");
  if (!DEVELOPMENT_TASK_LANES.includes(lane)) throw new Error("Unsupported task lane.");
  if (!DEVELOPMENT_TASK_PRIORITIES.includes(priority)) throw new Error("Unsupported task priority.");
  if (typeof idFactory !== "function") throw new Error("An ID factory is required.");

  return {
    task_id: idFactory(),
    correlation_id: idFactory(),
    title: cleanTitle,
    lane,
    priority,
    assigned_to: "Unassigned",
    acceptance_criteria: [],
    allowed_operations: [],
    status: "queued",
    source_event_id: idFactory(),
    contract_version: "1.0",
  };
}