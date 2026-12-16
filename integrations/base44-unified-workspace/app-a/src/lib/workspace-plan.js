export const WORKSPACE_LANES = [
  { key: "SEO", title: "Search Engine Optimization", items: ["Keyword and search-intent research", "Technical SEO and crawl health", "Content quality and internal links"] },
  { key: "AEO", title: "Answer Engine Optimization", items: ["Question and answer mapping", "FAQ and concise answer content", "Structured data validation"] },
  { key: "GEO", title: "Generative Engine Optimization", items: ["Entity and brand consistency", "Source quality and authority signals", "AI-platform visibility monitoring"] },
];

export function buildWorkspaceTaskRecords({ projectId, objective, requesterId, correlationId, idFactory }) {
  if (!projectId || !requesterId || !correlationId || typeof idFactory !== "function") {
    throw new Error("Project, requester, correlation ID and ID factory are required.");
  }
  const cleanObjective = typeof objective === "string" ? objective.trim() : "";
  if (!cleanObjective || cleanObjective.length > 1000) throw new Error("Objective must contain 1–1000 characters.");

  return WORKSPACE_LANES.flatMap((lane) => lane.items.map((title) => ({
    task_id: idFactory(),
    project_id: projectId,
    title,
    description: `Workstream: ${lane.title}. Objective: ${cleanObjective}`,
    status: "planned",
    priority: lane.key === "GEO" ? "medium" : "high",
    requested_by: requesterId,
    assigned_app: "app_b",
    source_of_truth: "UCS App A WorkspaceTask",
    idempotency_key: idFactory(),
    correlation_id: correlationId,
    acceptance_criteria: ["Requirement ID assigned", "Expected and actual result recorded", "Evidence SHA-256 attached", "Reviewer approval recorded before external writes"],
    version: 1,
  })));
}