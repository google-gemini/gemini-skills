# UCS Unified Workspace v1.0 — Persistent Base44 integration

This directory contains source snapshots from two Base44 apps. GitHub is the source of truth for code review and history; the Base44 apps currently maintain separate data stores.

## Implemented in Base44 feature branches
- App A Control Hub: authenticated, owner-scoped persistent project and task creation.
- App A plan builder: one objective creates one project and nine SEO/AEO/GEO tasks in App A.
- App B Development Workspace: authenticated, owner-scoped persistent task listing, creation and status updates.
- App B lifecycle: queued/received → running → succeeded.
- Contract helpers and automated tests for both apps.
- Entity definitions and evidence manifest.

## Real integration boundaries
- App A and App B use separate Base44 applications and separate databases.
- App A writes project/task records to App A only; no App B dispatch occurs.
- App B manages records in App B only; it does not receive App A tasks yet.
- No signed inter-app bridge, durable outbox, atomic replay claim, retry/dead-letter processor, or reconciliation service is implemented.
- Initial live data queries returned zero records; no sample records were seeded.
- Base44's GitHub connector is disconnected. This PR is a source snapshot/review workflow, not continuous two-way app-to-repository sync.
- Other provider connectors remain disconnected.

## Security
- Workspace pages wait for authentication before reading private records.
- Entity read/update/delete are owner-scoped through Base44's built-in `created_by_id`.
- Current UI paths use the signed-in user context; they do not use service-role bypass.
- Internal project/task creation does not publish content or write to external providers.
- A future bridge must use HMAC, timestamp validation, strict schema validation, atomic replay claims, durable delivery and reconciliation. Check-then-insert in a regular entity is not sufficient for concurrent replay defense.

## Next integration gate
Base44's GitHub connector currently reports `connected: false`. Before connecting it, choose:
- **Shared:** one owner GitHub account serves all app users.
- **App-user:** each app user connects their own GitHub account.

No OAuth scopes or external write permissions have been changed.
