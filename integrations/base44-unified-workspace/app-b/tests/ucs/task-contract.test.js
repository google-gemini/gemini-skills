import test from "node:test";
import assert from "node:assert/strict";
import { buildDevelopmentTaskRecord, nextDevelopmentTaskStatus } from "../../src/lib/task-contract.js";

test("task payload trims title and creates stable contract fields", () => {
  const ids = ["task-1", "corr-1", "event-1"];
  const record = buildDevelopmentTaskRecord({ title: "  Audit SEO  ", lane: "SEO", priority: "high", idFactory: () => ids.shift() });
  assert.equal(record.title, "Audit SEO");
  assert.equal(record.task_id, "task-1");
  assert.equal(record.correlation_id, "corr-1");
  assert.equal(record.source_event_id, "event-1");
  assert.equal(record.contract_version, "1.0");
  assert.equal(record.status, "queued");
});

test("task payload rejects empty and oversized titles", () => {
  const idFactory = () => "id";
  assert.throws(() => buildDevelopmentTaskRecord({ title: "  ", lane: "SEO", priority: "low", idFactory }));
  assert.throws(() => buildDevelopmentTaskRecord({ title: "x".repeat(181), lane: "SEO", priority: "low", idFactory }));
});

test("task payload rejects unsupported lane and priority", () => {
  const idFactory = () => "id";
  assert.throws(() => buildDevelopmentTaskRecord({ title: "Task", lane: "OPS", priority: "low", idFactory }));
  assert.throws(() => buildDevelopmentTaskRecord({ title: "Task", lane: "SEO", priority: "urgent", idFactory }));
});

test("task lifecycle permits queued → running → succeeded only", () => {
  assert.equal(nextDevelopmentTaskStatus("queued"), "running");
  assert.equal(nextDevelopmentTaskStatus("received"), "running");
  assert.equal(nextDevelopmentTaskStatus("running"), "succeeded");
  assert.equal(nextDevelopmentTaskStatus("blocked"), null);
  assert.equal(nextDevelopmentTaskStatus("succeeded"), null);
});