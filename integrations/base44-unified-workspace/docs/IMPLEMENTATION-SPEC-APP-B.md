# Unified UCS v1.0 — Development Workspace Specification
Version: 1.0.0-draft
Status: Architecture/specification only; implementation pending review
Owner: Unified UCS
Base44 app role: Development & Collaboration Workspace
Branch: feature/ucs-unified-workspace-v1

## 1. Purpose
App B is the execution and collaboration surface paired with Unified UCS Control Hub (App A). It receives scoped, approved work using a stable `task_id`, presents development tasks, records local execution progress, and returns status and evidence metadata. It is not a second source of truth for orchestration policy, approval decisions, or GitHub repository state.

## 2. Responsibilities and boundaries
App B owns:
- development task workspace presentation and collaboration notes;
- execution-specific progress and local task artifacts;
- developer/agent assignment within its permitted workspace;
- validation results and evidence references produced by App B.

App B does not own:
- global orchestration policy, global approvals, connector credentials, or central audit index;
- GitHub source code, branches, commits, pull requests, reviews, or CI truth;
- records belonging to Notion, Dropbox, HubSpot, or other external systems.

App B must not write directly to App A's database. All cross-app data exchange uses the signed, versioned contract in this document and the companion App A specification.

## 3. Interaction lifecycle
1. App A sends `task.dispatch` with task_id, correlation_id, contract version, allowed operations, acceptance criteria, and an expiry.
2. App B verifies the signature, timestamp, event ID, schema version, expiry, and target audience before accepting.
3. App B stores a deduplication record before processing. Duplicate event IDs return the original acknowledgement and do not create duplicate work.
4. App B displays the task as received/queued and records an Execution.
5. A user or authorized agent performs only the operations listed in the dispatch capability grant.
6. App B emits status callbacks: received, running, blocked, succeeded, failed, or cancelled.
7. App B attaches evidence metadata (artifact URI, SHA-256, test summary, timestamps) and returns the result to App A.
8. App A remains responsible for global aggregation, approval state, and final synchronization status.

## 4. Event/API contract
Use the common event envelope:
```json
{
  "event_id": "uuid",
  "event_type": "task.dispatch|task.acknowledged|task.status|execution.completed|execution.failed",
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
App B callback events reverse source/target and use the same task_id and correlation_id. The contract is versioned; reject unsupported major versions and validate payload size, required fields, enum values, and hashes.

Proposed routes (not existing routes):
- `POST /api/ucs/v1/dispatch`: accept signed task dispatches from App A.
- `POST /api/ucs/v1/tasks/{task_id}/status`: emit/record execution state.
- `POST /api/ucs/v1/tasks/{task_id}/evidence`: attach evidence metadata.
- `GET /api/ucs/v1/tasks/{task_id}`: retrieve an authorized local execution view.
All inbound public webhook routes must verify HMAC-SHA256 using the raw body, timestamp, and nonce/event ID. User-facing server functions must require an authenticated user and check workspace membership/role.

## 5. Proposed local data entities
- `DevelopmentTask`: task_id, correlation_id, project_id, title, description, acceptance_criteria, allowed_operations, status, expires_at, source_event_id, contract_version, created_at, updated_at.
- `DevelopmentExecution`: execution_id, task_id, actor_id, state, attempt, started_at, completed_at, result_summary, error_code, idempotency_key.
- `TaskArtifact`: artifact_id, task_id, execution_id, artifact_uri, artifact_type, sha256, created_at, verification_state.
- `InboundEventReceipt`: event_id, task_id, payload_sha256, received_at, processing_state, response_code. Retain enough data to prevent replay; avoid storing secrets or unnecessary personal data.
- `CollaborationNote`: note_id, task_id, author_id, body, visibility, created_at, updated_at.

All entities need least-privilege RLS. Verify ownership/membership in server code even when entity RLS is enabled. App B must not store OAuth tokens or App A secrets.

## 6. Security requirements
- App B has its own authentication boundary. Do not trust a task_id, project_id, user ID, or role supplied by the browser without server-side verification.
- Verify App A callbacks with HMAC-SHA256, timestamp tolerance, replay protection, constant-time signature comparison, and strict JSON schema validation.
- Store signing secrets only in Base44 server-side secrets; rotate keys with a key identifier and overlap window.
- Enforce an allowlist of operations per dispatch. Reject actions not present in the signed capability grant.
- Require explicit human approval before external side effects or any action that modifies GitHub, publishes/deploys, merges, changes access, sends messages, or touches financial/CRM data.
- Never log raw auth headers, secrets, full webhook signatures, or unnecessary user content.
- Maintain append-only execution and evidence events; hash evidence files and verify hashes before marking evidence valid.

## 7. Reliability
- Persist inbound receipt and deduplication key before acknowledging dispatch.
- Use at-least-once delivery and idempotent processing; a callback retry must not create a second execution.
- Use bounded retries, exponential backoff with jitter, and terminal dead-letter state.
- If App A is unavailable, retain callback events in an outbox and retry without losing execution state.
- If an Actor disconnects, reconnect from persisted execution state; Actors are not the durable database.
- On contract mismatch, stop processing and return a structured compatibility error rather than guessing.

## 8. Test matrix
- DEV-CONTRACT-001: valid dispatch accepted and acknowledged.
- DEV-CONTRACT-002: unsupported major version rejected.
- DEV-SEC-001: invalid HMAC rejected.
- DEV-SEC-002: stale timestamp rejected.
- DEV-SEC-003: duplicate event replay is idempotent.
- DEV-AUTH-001: anonymous user cannot read or mutate protected task.
- DEV-AUTH-002: cross-project user cannot access task or artifact.
- DEV-EXEC-001: only granted operations are executable.
- DEV-REC-001: callback survives App A outage and is retried.
- DEV-REC-002: process restart resumes from persisted execution state.
- DEV-EVID-001: correct artifact hash verifies; tampered artifact fails.
- DEV-TRACE-001: task_id and correlation_id persist across dispatch, execution, callback, and evidence.

Every test result must capture Requirement ID, Preconditions, Procedure, Expected/Actual, Evidence Hash, Pass/Fail/Blocked, External Action, and Reviewer Approval.

## 9. Traceability
- UCS-ARCH-01 → App B is execution/collaboration only.
- UCS-DATA-01 → task_id and correlation_id are preserved end-to-end.
- UCS-EVENT-01 → versioned envelope and strict schema validation.
- UCS-SEC-01 → authenticated user, project membership and RLS.
- UCS-SEC-02 → HMAC, timestamp, replay protection.
- UCS-REL-01 → idempotency, outbox, retry and restart recovery.
- UCS-EVID-01 → SHA-256 evidence verification.
- UCS-APR-01 → no unapproved external side effects.

## 10. Acceptance criteria
App B is accepted only when it can receive a signed dispatch from App A, reject invalid/replayed messages, persist and execute an allowed task, emit status/evidence callbacks, recover after restart/outage, and pass all critical tests. A full round-trip must be demonstrated using a non-destructive test task. No connector is activated and no external write is enabled by this specification alone.

## 11. Platform constraints
Current App B profile is TanStack Start with current backend runtime, backend functions enabled, Actors enabled, and Workflows disabled. Use server-side handlers and a durable entity/outbox pattern; use Actors only for live progress. App B currently has no connected third-party connectors. Connector setup and scope consent are separate user-approved steps.