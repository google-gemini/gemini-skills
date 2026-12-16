import test from "node:test";
import assert from "node:assert/strict";
import { buildWorkspaceTaskRecords } from "../../src/lib/workspace-plan.js";

test("a governed objective creates nine tasks across SEO, AEO and GEO", () => {
  let next = 0;
  const records = buildWorkspaceTaskRecords({
    projectId: "project-1",
    objective: "Improve organic and AI visibility",
    requesterId: "user-1",
    correlationId: "corr-1",
    idFactory: () => `id-${++next}`,
  });
  assert.equal(records.length, 9);
  assert.deepEqual([...new Set(records.map((record) => record.description.match(/Workstream: ([^.]+)/)[1]))], [
    "Search Engine Optimization",
    "Answer Engine Optimization",
    "Generative Engine Optimization",
  ]);
  assert.ok(records.every((record) => record.project_id === "project-1" && record.requested_by === "user-1"));
  assert.ok(records.every((record) => record.assigned_app === "app_b" && record.version === 1));
});

test("governed plan builder rejects missing identity and invalid objectives", () => {
  const idFactory = () => "id";
  assert.throws(() => buildWorkspaceTaskRecords({ projectId: "p", objective: "goal", requesterId: "", correlationId: "c", idFactory }));
  assert.throws(() => buildWorkspaceTaskRecords({ projectId: "p", objective: "  ", requesterId: "u", correlationId: "c", idFactory }));
  assert.throws(() => buildWorkspaceTaskRecords({ projectId: "p", objective: "x".repeat(1001), requesterId: "u", correlationId: "c", idFactory }));
});