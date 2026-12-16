import test from "node:test";
import assert from "node:assert/strict";
import {
  canonicalJson,
  sha256Json,
  sealAuditEvent,
  validateAuditEvent,
  verifyEvidenceChain
} from "../src/security/audit-evidence.js";

const digest = "a".repeat(64);
const event = () => ({
  schema_version: "1.0",
  event_id: "evt-001",
  occurred_at: "2026-12-17T00:00:00.000Z",
  session_id: "session-001",
  trace_id: "trace-001",
  actor: { principal_id: "human-001", agent_id: "agent-001", workload_id: "workload-001" },
  task: { task_id: "task-001", purpose: "Read repository security posture" },
  action: { type: "tool_call", tool: "github.read_file", arguments_sha256: digest },
  policy: { policy_id: "least-privilege", version: "1.0.0", decision: "allow", rule_id: "read-only-scope" },
  evidence: { content_sha256: digest, retention_class: "security-audit" }
});

test("canonical JSON is independent of object insertion order", () => {
  assert.equal(canonicalJson({ b: 2, a: 1 }), canonicalJson({ a: 1, b: 2 }));
  assert.equal(sha256Json({ b: 2, a: 1 }), sha256Json({ a: 1, b: 2 }));
});

test("audit event requires actor, task, action, policy and evidence traceability", () => {
  assert.deepEqual(validateAuditEvent(event()), { valid: true, errors: [] });
  const incomplete = event();
  delete incomplete.session_id;
  assert.equal(validateAuditEvent(incomplete).valid, false);
});

test("policy decisions are restricted to allow, deny, sanitize or approval_needed", () => {
  const invalid = event();
  invalid.policy.decision = "bypass";
  assert.equal(validateAuditEvent(invalid).valid, false);
});

test("raw hidden reasoning and scratchpad fields are rejected", () => {
  const unsafe = event();
  unsafe.task.model_internal_reasoning = "private reasoning text";
  const result = validateAuditEvent(unsafe);
  assert.equal(result.valid, false);
  assert.match(result.errors.join(" "), /forbidden raw reasoning field/);
});

test("sealed evidence records form a verifiable SHA-256 hash chain", () => {
  const first = sealAuditEvent(event());
  const secondEvent = event();
  secondEvent.event_id = "evt-002";
  const second = sealAuditEvent(secondEvent, first.record_hash);
  const result = verifyEvidenceChain([first, second]);
  assert.equal(result.valid, true);
  assert.equal(result.count, 2);
  assert.equal(result.head_hash, second.record_hash);
});

test("tampering with an event is detected", () => {
  const record = sealAuditEvent(event());
  record.event.policy.decision = "deny";
  assert.equal(verifyEvidenceChain([record]).valid, false);
});

test("reordering or omitting a chain predecessor is detected", () => {
  const first = sealAuditEvent(event());
  const secondEvent = event();
  secondEvent.event_id = "evt-002";
  const second = sealAuditEvent(secondEvent, first.record_hash);
  assert.equal(verifyEvidenceChain([second, first]).valid, false);
});

test("non-JSON evidence values fail closed", () => {
  assert.throws(() => canonicalJson({ invalid: undefined }), /Undefined evidence values/);
  const circular = {};
  circular.self = circular;
  assert.throws(() => canonicalJson(circular), /Circular evidence data/);
});

test("approval-needed events retain a separate human approval record", () => {
  const gated = event();
  gated.policy.decision = "approval_needed";
  gated.approval = { approver_id: "reviewer-001", status: "pending" };
  assert.equal(validateAuditEvent(gated).valid, true);
  gated.approval.status = "auto-approved";
  assert.equal(validateAuditEvent(gated).valid, false);
});

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

test("published JSON Schema declares the envelope and required security fields", () => {
  const schemaPath = new URL("../schemas/agentic-audit-event.schema.json", import.meta.url);
  const schema = JSON.parse(readFileSync(fileURLToPath(schemaPath), "utf8"));
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.deepEqual(schema.required, ["event", "previous_hash", "record_hash"]);
  assert.equal(schema.properties.event.additionalProperties, false);
  assert.deepEqual(schema.properties.event.properties.policy.properties.decision.enum,
    ["allow", "deny", "sanitize", "approval_needed"]);
  assert.ok(schema.properties.event.required.includes("actor"));
  assert.ok(schema.properties.event.required.includes("session_id"));
});

test("unknown event fields are rejected to keep the schema and validator aligned", () => {
  const unsafe = event();
  unsafe.unreviewed_extension = true;
  assert.equal(validateAuditEvent(unsafe).valid, false);
});

test("canonical JSON rejects accessors and safely preserves prototype-like keys", () => {
  const accessor = {};
  Object.defineProperty(accessor, "secret", { enumerable: true, get() { throw new Error("must not execute"); } });
  assert.throws(() => canonicalJson(accessor), /data properties/);
  const protoKey = JSON.parse('{"__proto__":{"polluted":true},"safe":1}');
  assert.match(canonicalJson(protoKey), /"__proto__"/);
  assert.equal({}.polluted, undefined);
});

test("evidence envelope rejects uncommitted extra fields", () => {
  const record = sealAuditEvent(event());
  record.unhashed_metadata = "not covered by record_hash";
  assert.equal(verifyEvidenceChain([record]).valid, false);
});

test("sanitize and approval-needed decisions require their evidence payloads", () => {
  const sanitized = event();
  sanitized.policy.decision = "sanitize";
  assert.equal(validateAuditEvent(sanitized).valid, false);
  sanitized.policy.sanitized_arguments_sha256 = digest;
  assert.equal(validateAuditEvent(sanitized).valid, true);

  const gated = event();
  gated.policy.decision = "approval_needed";
  assert.equal(validateAuditEvent(gated).valid, false);
  gated.approval = { approver_id: "reviewer-001", status: "pending" };
  assert.equal(validateAuditEvent(gated).valid, true);
});
