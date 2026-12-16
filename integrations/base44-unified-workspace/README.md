# UCS Unified Workspace v1.0 — Base44 integration snapshot

This directory mirrors the reviewed Base44 UI prototype and its draft contracts into the UCS GitHub repository. GitHub remains the source of truth for source code and review history; Base44 remains the hosted app workspace. This is a source snapshot, not an automated bidirectional sync connector.

## Components
- `app-a-control-hub/src/routes/index.jsx`: Central Orchestrator UI, system status, SEO/AEO/GEO strategy selection, governance and evidence status.
- `app-b-development-workspace/src/routes/index.jsx`: development task board and evidence checklist.
- `docs/IMPLEMENTATION-SPEC-APP-A.md`: App A control-plane specification.
- `docs/IMPLEMENTATION-SPEC-APP-B.md`: App B execution-plane specification.
- `docs/SEO-AEO-GEO-STRATEGY.md`: visibility strategy and measurement model.
- `SYNC-MANIFEST.json`: source branch/checkpoint references and SHA-256 values.

## Important implementation boundary
The two UI routes are prototypes. Task state is local React state; no persistent task store, signed App A/App B bridge, durable outbox, cross-app event delivery, or live provider synchronization is implemented. Connector labels are status disclosures, not proof of live connectivity.

## Safety
- All changes are isolated to the feature branch and proposed through a draft PR to `main`.
- Do not merge, deploy, publish, or activate external write scopes without explicit approval.
- GitHub repository data remains authoritative for code, branches, PRs and CI.
- Each provider remains authoritative for its own records.
