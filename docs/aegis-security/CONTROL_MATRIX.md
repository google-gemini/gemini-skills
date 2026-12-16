# Aegis Security — Agentic AI Control Matrix

**Implementation branch:** `security/aegis-agentic-ai-controls-2026-12-17`  
**Baseline:** `main` at `c106f9ee5939b11d967ad046f3f258228c26aa36`  
**Status:** Reference controls and evidence utility; runtime integration and independent review remain required.

## 1. Scope and interpretation

This work translates the Aegis Security article, *Passing the CISO Audit: Compliance for Agentic AI Deployment* (2026-07-23), into repository-level controls. It is a readiness and engineering baseline, not an Aegis product deployment, SOC 2/ISO certification, legal opinion, or claim of regulatory compliance.

The article's central distinction is between execution observability (what a tool did) and intent/context observability (the authorized task, context provenance, and policy basis for the action). This repository records structured task purpose, context references/digests, actor identity, tool-argument digests, policy decisions, and approval references. It does **not** collect model hidden chain-of-thought, private scratchpads, or internal reasoning traces.

## 2. Control matrix

| ID | Aegis area | Required control | Evidence / acceptance test | Current status |
|---|---|---|---|---|
| AEG-IDENT-01 | Agent Identity & Attestation | Bind each action to human principal, agent identity, workload identity, and task/session; use scoped, short-lived credentials in production integrations. | Actor fields present; credential reference/expiry where applicable; identity-scope tests. | Schema + validator reference implemented; token broker / cryptographic attestation not implemented here. |
| AEG-EXEC-01 | Execution Audit | Record event ID, UTC time, session ID, trace ID, tool/action, argument/result digests, and resource references. | Required-field tests; stable event envelope; trace continuity. | Schema + validator reference implemented; no production MCP proxy/log sink. |
| AEG-CTX-01 | Intent & Context | Record declared task purpose, context provenance references, and context digest; treat retrieved content as untrusted data. | Context references/digest and task purpose are reviewable; prompt-injection tests belong in consuming runtime. | Partial reference support; no prompt/context interception runtime. |
| AEG-POL-01 | Runtime Policy | Evaluate tool arguments against versioned policy before execution; support allow, deny, sanitize, and approval-needed decisions. | Policy decision enum tests; policy/rule version and sanitized-argument digest recorded. | Decision vocabulary and record validation implemented; no inline enforcement proxy / OPA engine. |
| AEG-HITL-01 | Human Oversight | Suspend high-risk actions pending authenticated human approval; bind approver, decision, and action digest. | Approval-needed record requires separate approver/status; negative tests reject invalid approval state. | Evidence contract only; no CIBA or live approval service. |
| AEG-EVID-01 | Immutable Evidence | Canonicalize records, chain SHA-256 hashes, detect mutation/reordering, and store signed evidence in append-only/WORM storage. | Hash-chain and tamper tests; signature and retention metadata references. | SHA-256 chain verifier implemented; WORM storage, signing-key custody, and trusted timestamps not implemented. |
| AEG-TRACE-01 | End-to-end Traceability | Link each finding/control to source, tests, commit, CI run, evidence digest, and reviewer decision. | Evidence index in PR and immutable GitHub references. | This branch records IDs and hashes; CI/reviewer evidence pending. |
| AEG-PRIV-01 | Data Minimization | Never place secrets or unnecessary personal data in audit events; do not store raw hidden reasoning. | Forbidden-field tests and schema allowlists. | Validator/schema enforce the documented event shape; integration-level redaction remains required. |

## 3. Minimum event contract

The machine-readable contract is `projects/universal-coding-system/schemas/agentic-audit-event.schema.json`. The reference implementation is `projects/universal-coding-system/src/security/audit-evidence.js`.

A valid event binds:
- human principal, agent, and workload identity;
- task ID, declared purpose, session ID, and trace ID;
- tool/action type and SHA-256 digest of arguments;
- policy ID/version, rule ID, and decision;
- optional human approval identity/status;
- evidence content digest and optional storage/signature references.

The envelope includes `previous_hash` and `record_hash`. Hash chaining makes changes detectable; it does not by itself provide non-repudiation. A production deployment must add digital signatures bound to protected institutional keys, trusted timestamps, access-controlled append-only/WORM storage, retention policy, and independent verification.

## 4. Security boundaries and non-goals

1. This repository utility does not intercept tools or enforce authorization in a running agent.
2. A recorded policy decision is not proof that the decision was enforced before the side effect. The execution gateway must enforce that invariant.
3. Hash-chain verification detects modification/reordering relative to a trusted chain head; it does not prevent deletion, truncation, or replacement of the entire chain without an independently retained checkpoint.
4. Credential references must be opaque identifiers, never credential values. Never log access tokens, API keys, signed URLs, or raw sensitive arguments.
5. Context evidence should use approved provenance identifiers and digests. Do not archive hidden chain-of-thought, private scratchpads, or secrets to imitate "intent observability."
6. A `sanitize` decision must reference the sanitized payload digest and the actual executed payload; a log-only rewrite is not enforcement.
7. A `approval_needed` decision must pause the operation. No execution is permitted until an authenticated, scoped approval is verified.

## 5. Test plan and traceability

| Test ID | Requirement ID | Test objective |
|---|---|---|
| AEG-T-001 | AEG-EXEC-01 | Canonical serialization is stable across object-key order. |
| AEG-T-002 | AEG-IDENT-01 / AEG-EXEC-01 | Reject incomplete actor/session/action/evidence records. |
| AEG-T-003 | AEG-POL-01 | Reject unknown policy decisions. |
| AEG-T-004 | AEG-PRIV-01 | Reject raw hidden-reasoning and scratchpad fields. |
| AEG-T-005 | AEG-EVID-01 | Verify a multi-record SHA-256 chain. |
| AEG-T-006 | AEG-EVID-01 | Detect mutation of a sealed record. |
| AEG-T-007 | AEG-EVID-01 | Detect reordering and missing predecessor links. |
| AEG-T-008 | AEG-EVID-01 | Reject non-JSON and circular evidence values. |
| AEG-T-009 | AEG-HITL-01 | Validate a pending human approval record and reject invalid states. |
| AEG-T-010 | AEG-EVID-01 | Assert the published JSON Schema envelope and required security fields. |
| AEG-T-011 | AEG-PRIV-01 | Reject unknown event fields to keep the validator aligned with the strict schema. |
| AEG-T-012 | AEG-EVID-01 / AEG-PRIV-01 | Reject accessors, preserve prototype-like keys safely, and reject unhashed envelope metadata. |
| AEG-T-013 | AEG-POL-01 / AEG-HITL-01 | Require sanitized-payload digest for sanitize decisions and a separate approval record for approval-needed decisions. |

Run from `projects/universal-coding-system`:

```sh
npm test
node --check src/security/audit-evidence.js
```

CI result, commit SHA, file SHA-256 values, and reviewer status must be appended to the evidence index before the PR is considered ready for merge.

## 6. Source

Aegis Security, [Passing the CISO Audit: Compliance for Agentic AI Deployment](https://medium.com/@blogs_76218/passing-the-ciso-audit-compliance-for-agentic-ai-deployment-cf54aca48bb9), published 2026-07-23. This repository adopts the article's engineering concepts as a design input; it does not assert that every product claim or legal interpretation in the article is independently verified.
