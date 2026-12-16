import { createHash } from "node:crypto";

const FORBIDDEN_REASONING_KEYS = new Set([
  "chain_of_thought",
  "hidden_chain_of_thought",
  "scratchpad",
  "internal_reasoning",
  "model_internal_reasoning"
]);

const HEX_256 = /^[a-f0-9]{64}$/;

export function canonicalJson(value) {
  const seen = new Set();
  function normalize(input) {
    if (input === null || typeof input === "string" || typeof input === "boolean") return input;
    if (typeof input === "number" && Number.isFinite(input)) return input;
    if (Array.isArray(input)) {
      if (seen.has(input)) throw new TypeError("Circular evidence data is not supported");
      seen.add(input);
      const result = input.map(normalize);
      seen.delete(input);
      return result;
    }
    if (typeof input === "object") {
      if (seen.has(input)) throw new TypeError("Circular evidence data is not supported");
      const prototype = Object.getPrototypeOf(input);
      if (prototype !== Object.prototype && prototype !== null) {
        throw new TypeError("Evidence data must contain plain JSON objects");
      }
      seen.add(input);
      const result = Object.create(null);
      const ownKeys = Reflect.ownKeys(input);
      if (ownKeys.some((key) => typeof key !== "string")) throw new TypeError("Evidence objects cannot contain symbol keys");
      for (const key of ownKeys.sort()) {
        const descriptor = Object.getOwnPropertyDescriptor(input, key);
        if (!descriptor.enumerable || !("value" in descriptor)) throw new TypeError("Evidence objects must use enumerable data properties");
        if (descriptor.value === undefined) throw new TypeError("Undefined evidence values are not supported");
        result[key] = normalize(descriptor.value);
      }
      seen.delete(input);
      return result;
    }
    throw new TypeError("Evidence data must be JSON-compatible");
  }
  return JSON.stringify(normalize(value));
}

export function sha256Json(value) {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

export function validateAuditEvent(event) {
  const errors = [];
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    return { valid: false, errors: ["event must be an object"] };
  }
  const required = ["schema_version", "event_id", "occurred_at", "session_id", "trace_id", "actor", "task", "action", "policy", "evidence"];
  for (const key of required) if (!(key in event)) errors.push(`missing required field: ${key}`);
  const allowed = ["schema_version", "event_id", "occurred_at", "session_id", "trace_id", "actor", "task", "action", "policy", "approval", "evidence"];
  for (const key of Object.keys(event)) if (!allowed.includes(key)) errors.push("unknown event field: " + key);
  const allowedNested = {
    actor: ["principal_id", "agent_id", "workload_id", "credential_ref", "credential_expires_at"],
    task: ["task_id", "purpose", "context_refs", "context_digest"],
    action: ["type", "tool", "arguments_sha256", "result_sha256", "resource_refs"],
    policy: ["policy_id", "version", "decision", "rule_id", "reason_code", "sanitized_arguments_sha256"],
    approval: ["approver_id", "status", "decision_at", "approval_ref"],
    evidence: ["content_sha256", "storage_ref", "signature_ref", "retention_class"]
  };
  for (const [section, keys] of Object.entries(allowedNested)) {
    if (event[section] && typeof event[section] === "object" && !Array.isArray(event[section])) {
      for (const key of Object.keys(event[section])) if (!keys.includes(key)) errors.push("unknown " + section + " field: " + key);
    }
  }

  function inspect(value, path = "$") {
    if (!value || typeof value !== "object") return;
    for (const [key, child] of Object.entries(value)) {
      if (FORBIDDEN_REASONING_KEYS.has(key.toLowerCase())) errors.push(`forbidden raw reasoning field: ${path}.${key}`);
      inspect(child, `${path}.${key}`);
    }
  }
  inspect(event);

  if (event.schema_version !== "1.0") errors.push("schema_version must be 1.0");
  if (typeof event.event_id !== "string" || !event.event_id) errors.push("event_id must be a non-empty string");
  if (typeof event.occurred_at !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(event.occurred_at) || Number.isNaN(Date.parse(event.occurred_at))) errors.push("occurred_at must be an ISO date-time");
  for (const key of ["session_id", "trace_id"]) if (typeof event[key] !== "string" || !event[key]) errors.push(`${key} must be a non-empty string`);

  const actor = event.actor;
  if (!actor || typeof actor !== "object") errors.push("actor must be an object");
  else for (const key of ["principal_id", "agent_id", "workload_id"]) {
    if (typeof actor[key] !== "string" || !actor[key]) errors.push(`actor.${key} must be a non-empty string`);
  }

  if (!event.task || typeof event.task.task_id !== "string" || !event.task.task_id) errors.push("task.task_id is required");
  if (!event.task || typeof event.task.purpose !== "string" || !event.task.purpose) errors.push("task.purpose is required");
  if (event.task?.context_refs !== undefined && (!Array.isArray(event.task.context_refs) || event.task.context_refs.some((x) => typeof x !== "string"))) errors.push("task.context_refs must be an array of strings");
  if (event.task?.context_digest !== undefined && !HEX_256.test(event.task.context_digest)) errors.push("task.context_digest must be a SHA-256 hex digest");

  const action = event.action;
  if (!action || typeof action.type !== "string" || !action.type) errors.push("action.type is required");
  if (!action || typeof action.tool !== "string" || !action.tool) errors.push("action.tool is required");
  if (!action || typeof action.arguments_sha256 !== "string" || !HEX_256.test(action.arguments_sha256)) errors.push("action.arguments_sha256 must be a SHA-256 hex digest");
  if (action?.result_sha256 !== undefined && !HEX_256.test(action.result_sha256)) errors.push("action.result_sha256 must be a SHA-256 hex digest");
  if (action?.resource_refs !== undefined && (!Array.isArray(action.resource_refs) || action.resource_refs.some((x) => typeof x !== "string"))) errors.push("action.resource_refs must be an array of strings");

  const policy = event.policy;
  if (!policy || typeof policy.policy_id !== "string" || !policy.policy_id) errors.push("policy.policy_id is required");
  if (!policy || typeof policy.version !== "string" || !policy.version) errors.push("policy.version is required");
  if (!policy || !["allow", "deny", "sanitize", "approval_needed"].includes(policy.decision)) errors.push("policy.decision is invalid");
  if (policy?.sanitized_arguments_sha256 !== undefined && !HEX_256.test(policy.sanitized_arguments_sha256)) errors.push("policy.sanitized_arguments_sha256 must be a SHA-256 hex digest");
  if (policy?.decision === "sanitize" && !HEX_256.test(policy.sanitized_arguments_sha256 ?? "")) errors.push("sanitize decisions require policy.sanitized_arguments_sha256");
  if (policy?.decision === "approval_needed" && !event.approval) errors.push("approval_needed decisions require a separate human approval record");

  if (!event.evidence || typeof event.evidence.content_sha256 !== "string" || !HEX_256.test(event.evidence.content_sha256)) {
    errors.push("evidence.content_sha256 must be a SHA-256 hex digest");
  }
  if (event.approval !== undefined) {
    const approval = event.approval;
    if (!approval || typeof approval !== "object" || typeof approval.approver_id !== "string" || !approval.approver_id ||
        !["approved", "rejected", "pending", "not_required"].includes(approval.status)) {
      errors.push("approval must include approver_id and a valid status");
    }
  }
  return { valid: errors.length === 0, errors };
}

export function sealAuditEvent(event, previousHash = null) {
  const validation = validateAuditEvent(event);
  if (!validation.valid) throw new TypeError(validation.errors.join("; "));
  if (previousHash !== null && (typeof previousHash !== "string" || !HEX_256.test(previousHash))) {
    throw new TypeError("previousHash must be null or a SHA-256 hex digest");
  }
  const payload = { event, previous_hash: previousHash };
  return { ...payload, record_hash: sha256Json(payload) };
}

export function verifyEvidenceChain(records) {
  if (!Array.isArray(records)) return { valid: false, index: 0, reason: "records must be an array" };
  let previousHash = null;
  for (let index = 0; index < records.length; index += 1) {
    const record = records[index];
    if (!record || Object.keys(record).some((key) => !["event", "previous_hash", "record_hash"].includes(key)) || !["event", "previous_hash", "record_hash"].every((key) => Object.hasOwn(record, key))) {
      return { valid: false, index, reason: "record envelope has missing or unknown fields" };
    }
    if (record.previous_hash !== previousHash) {
      return { valid: false, index, reason: "previous_hash does not match chain order" };
    }
    const validation = validateAuditEvent(record.event);
    if (!validation.valid) return { valid: false, index, reason: validation.errors.join("; ") };
    const expected = sha256Json({ event: record.event, previous_hash: record.previous_hash });
    if (record.record_hash !== expected) return { valid: false, index, reason: "record_hash mismatch" };
    previousHash = record.record_hash;
  }
  return { valid: true, count: records.length, head_hash: previousHash };
}
