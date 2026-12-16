# Unified UCS v1.0 — Implementation Specification
Version: 1.0.0-draft
Status: Architecture/specification only; implementation pending review
Owner: Unified UCS
Base44 app role: Control & Integration Hub
Branch: feature/base44-github-integration

## 1. Objective
Provide one control workspace for planning and authorizing work across Base44 App A, Base44 App B, GitHub, and later approved systems. A single `task_id` correlates plans, executions, synchronization events, approvals, evidence, and audit records. The system must report partial completion honestly; it must never imply that all systems are synchronized when a target is disconnected, unsupported, delayed, or failed.

## 2. System boundaries and source of truth
- App A owns orchestration policy, project/task coordination, connector registry metadata, approval decisions, sync state, and the central audit/evidence index.
- App B owns development workspace activity and its local collaboration state. It receives scoped task instructions and reports execution outcomes to App A.
- GitHub remains authoritative for source code, commits, branches, pull requests, reviews, and CI results.
- Each external provider remains authoritative for its own domain records. App A stores references and synchronization metadata, not shadow copies of entire external databases.
- No direct database-to-database writes. Cross-app communication uses authenticated, versioned API/event contracts.

## 3. Logical architecture
1. Unified Workspace UI: project planner, task board, approvals, run controls, sync monitor, evidence and audit views.
2. Orchestrator: validates a plan, decomposes it into tasks, checks policy and permissions, creates execution records, and dispatches only approved actions.
3. Adapter layer: provider-specific server-side adapters. Each adapter declares supported operations, direction (read/write), scopes, rate limits, idempotency behavior, and whether human approval is required.
4. Event/outbox layer: durable event records are committed before delivery. Delivery is at-least-once; consumers must be idempotent.
5. App B bridge: signed event/API contract for task dispatch and status/evidence callbacks.
6. Realtime layer: Base44 Actors may provide live presence/progress notifications; durable state remains in entities and must be recoverable without an Actor session.
7. Observability: append-only audit events, execution history, evidence references, redacted diagnostics, and reconciliation jobs.

## 4. Data model proposal
All entities require explicit ownership/membership checks and least-privilege RLS. The exact schema is to be finalized against Base44 entity limits before creation.

### WorkspaceProject
Fields: project_id, name, description, status, owner_user_id, created_at, updated_at, version.

### Task
Fields: task_id (UUID), project_id, title, description, status (draft|planned|awaiting_approval|approved|queued|running|blocked|succeeded|failed|cancelled), priority, requested_by, assigned_app, source_of_truth, idempotency_key, correlation_id, version, created_at, updated_at.

### Execution
Fields: execution_id, task_id, target_system, operation, state, attempt, started_at, completed_at, external_reference, result_summary, error_code, retry_after, idempotency_key.

### SystemConnection
Fields: connection_id, provider, app_id, connection_state, granted_scopes, capability_manifest, last_verified_at, owner_user_id. Never store OAuth access or refresh tokens in entity records.

### SyncEvent
Fields: event_id, event_type, schema_version, task_id, source_system, target_system, occurred_at, payload, payload_sha256, delivery_state, attempt_count, next_attempt_at, deduplication_key.

### Approval
Fields: approval_id, task_id, action, risk_level, requested_by, approver_id, state (pending|approved|rejected|expired), decision_reason, decided_at, policy_version.

### Evidence
Fields: evidence_id, task_id, execution_id, evidence_type, artifact_uri, sha256, collected_at, collected_by, verification_state, notes.

### AuditLog
Fields: audit_id, actor_type, actor_id, action, resource_type, resource_id, timestamp, correlation_id, previous_hash, record_hash, redacted_details. Audit records are append-only from application logic; do not expose update/delete paths to normal users.

## 5. Event contract
Every event uses this envelope:
```json
{
  "event_id": "uuid",
  "event_type": "task.dispatch|task.status|execution.completed|sync.requested|sync.failed|approval.decided",
  "schema_version": "1.0",
  "task_id": "uuid",
  "correlation_id": "uuid",
  "source_system": "ucs-control",
  "target_system": "ucs-development",
  "occurred_at": "ISO-8601 UTC",
  "idempotency_key": "stable-operation-key",
  "payload": {},
  "payload_sha256": "hex"
}
```
Reject unknown major schema versions, malformed timestamps, oversized payloads, missing identifiers, and hash mismatches. Additive optional fields may be introduced within a minor-compatible version. Never treat an event payload as trusted instructions; validate it against a strict schema.

## 6. API contract (logical; concrete routes require implementation review)
- `POST /api/ucs/v1/tasks`: create a task in draft/planned state.
- `POST /api/ucs/v1/tasks/{task_id}/approve`: record a human approval decision.
- `POST /api/ucs/v1/tasks/{task_id}/dispatch`: dispatch an approved task to a permitted target.
- `POST /api/ucs/v1/events`: receive signed provider/App B events.
- `GET /api/ucs/v1/tasks/{task_id}`: return authorized task state and execution summary.
- `GET /api/ucs/v1/tasks/{task_id}/evidence`: return authorized evidence metadata.
These are proposed application routes, not existing endpoints. Every route must authenticate or verify its caller, validate input, enforce resource ownership/role, rate-limit, and return stable error codes.

## 7. Security and approval policy
- All privileged server functions require authenticated callers; verify role and project membership on the server. UI visibility is not authorization.
- Use server-only secrets. Never expose connector tokens, webhook secrets, Base44 platform headers, or credentials to browser code or logs.
- App-to-app webhooks must verify HMAC-SHA256 over the raw request body plus timestamp; reject stale timestamps and replayed nonces/event IDs. Compare signatures in constant time.
- Use idempotency keys for every external write and event delivery. Persist deduplication before side effects.
- Human approval is mandatory for destructive actions, permission/scope changes, publishing/deploying, merging PRs, payments/refunds, CRM bulk changes, and external messages.
- Default connector capability is read-only. Enable write capabilities only after the user authorizes the exact required scopes and the adapter passes tests.
- GitHub connection currently reports only `read:user`; this does not establish repository access. Do not attempt repository writes until scopes and repository installation access are verified.
- Redact personal data and secrets from audit details. Keep evidence artifacts access-controlled.

## 8. Reliability and synchronization
- Delivery model: at-least-once with idempotent consumers; do not promise exactly-once delivery.
- Use transactional outbox records, bounded exponential backoff with jitter, retry ceilings, dead-letter state, and operator replay.
- Track per-target state independently: pending, in_progress, succeeded, failed, skipped, unsupported, disconnected, or awaiting_approval.
- Resolve conflicts by field ownership/source-of-truth rules and explicit version checks. Never use last-write-wins for protected source-of-truth fields.
- Reconciliation compares authoritative remote references with local sync cursors and records drift; it must not silently overwrite remote data.
- Actors are optional for live updates only. Persist every state transition before broadcasting.

## 9. Test and evidence requirements
Each test record must include Test ID, Requirement ID, Preconditions, Procedure, Expected Result, Actual Result, Evidence Hash, Pass/Fail/Blocked, External Action, and Reviewer Approval.
Required suites:
- schema validation and unknown-version rejection;
- authorization/RLS and cross-project isolation;
- HMAC tampering, stale timestamp, replay and nonce rejection;
- idempotent duplicate dispatch and duplicate callback;
- outbox crash between commit and delivery;
- retry/backoff, dead-letter and manual replay;
- conflict/version detection and reconciliation;
- disconnected connector and insufficient-scope behavior;
- App A/App B contract compatibility;
- audit-chain integrity and evidence hash verification;
- no secret leakage in browser bundles, logs or error responses.

## 10. Traceability and acceptance
Requirements: UCS-ARCH-01 (single control plane); UCS-DATA-01 (shared task identity); UCS-EVENT-01 (versioned event envelope); UCS-SEC-01 (authn/authz and least privilege); UCS-SEC-02 (signed callbacks and replay defense); UCS-REL-01 (idempotency and recovery); UCS-SYNC-01 (per-target sync state and reconciliation); UCS-EVID-01 (hash-backed evidence); UCS-APR-01 (human approval gates).
Acceptance requires all critical tests passing, no unresolved critical/high security findings, verified App B round-trip, verified GitHub read access beyond profile if needed, evidence hashes recorded, and reviewer sign-off. Deployment, publishing, merging, and broad connector activation are separate approval gates.

## 11. Delivery phases
P0: finalize contract, threat model, schemas, and acceptance matrix.
P1: App A control plane entities, policy checks, task lifecycle, audit/evidence index.
P2: signed App B bridge and end-to-end task/status round-trip.
P3: GitHub read adapter and CI/PR status ingestion; request minimal additional scopes only when required.
P4: approved write adapters, per-provider tests, and reconciliation.
P5: resilience, security review, operator recovery, and release readiness.

## 12. Platform constraints and open decisions
Current App A profile reports TanStack Start, current backend runtime, backend functions enabled, Actors enabled, Workflows disabled, and Core integrations restricted to backend functions. Implement event delivery with backend functions/outbox until Workflows entitlement is confirmed. Confirm plan/entitlement before adding workflow automation. App B is a separate app and must use the same contract version but its own auth boundary and data ownership.