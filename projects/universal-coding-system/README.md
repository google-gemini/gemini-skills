# Universal Coding System (UCS) v0.2.1

UCS is a secure, adapter-oriented toolkit for multi-language source discovery, structural validation, heuristic security scanning, and SHA-256 synchronization planning.

> Scope: this release is not a universal compiler or semantic translator. It never executes discovered source code. The opt-in GitHub sync module can create Git commits and update an unprotected branch using non-force updates, or create a draft PR for protected branches; it never merges PRs or force-pushes.

## Requirements
- Node.js 20+
- No runtime dependencies for the UCS core

## Quick start
```bash
cd projects/universal-coding-system
npm test
npm run check
node src/cli.js detect .
node src/cli.js validate .
node src/cli.js security .
node src/cli.js manifest .
```

## Modules
- Language registry: extension and special-file identification.
- Secure walker: deterministic traversal, symlink rejection, depth/file limits.
- Validator: validates UCS configuration and project metadata.
- Security scanner: heuristic checks for likely credentials and risky dynamic execution.
- Sync engine: three-way SHA-256 reconciliation, versioned base snapshots, fail-closed conflict detection, staged directory replacement, retained rollback history, and post-sync verification.
- Sync manifest: SHA-256 content inventory and add/modify/remove comparison.
- CLI: detect, validate, security, and manifest.

## Optional InvoiceParser integration
The provider-neutral Python InvoiceParser module lives in `../invoice-parser/` and is registered at `integrations/invoice-parser.json`. UCS treats it as source data for inventory, security scanning and manifests only. Discovery and synchronization do not import or execute Python code. PDF/OCR providers, production storage, tenant authorization, tax policy, crash recovery, posting and payment remain separately approved capabilities; see the InvoiceParser implementation-status and UCS-integration documents.

## Security boundaries
- Discovered files are treated as data; no eval, shell, compiler, or plugin execution.
- Symlinks are skipped. Traversal is bounded.
- Manifest output contains metadata and hashes, not source contents.
- Scanner output is heuristic and requires human review; it is not a replacement for dedicated SAST or secret scanning.
- The local filesystem sync engine is implemented for explicit source-to-destination synchronization. A trusted common base snapshot is mandatory. Divergent concurrent edits block the whole transaction; destination-only edits are preserved. Writes are staged and verified before a directory swap, prior destination versions are retained for explicit rollback, and a per-destination lock prevents concurrent UCS transactions. This is not a distributed atomic transaction. Review filesystem and crash-recovery limitations in the sync API documentation.

## GitHub automation
Repository-level workflows live in `.github/workflows/ucs-*.yml`. They run only when UCS paths change (plus manual/scheduled manifest runs), use read-only permissions for CI, and do not expose secrets to pull-request code. The opt-in repository sync API is documented in [GITHUB-SYNC.md](./GITHUB-SYNC.md). It requires a trusted common-ancestor snapshot and a least-privilege token supplied at runtime; it does not merge pull requests.

## License
MIT for UCS files in this directory. The repository's existing root license and Gemini Skills remain unchanged.

## Local synchronization API

```js
import { createSnapshot, syncDirectories, rollbackSync } from './src/sync.js';

// Capture the common ancestor before either side changes.
const baseSnapshot = await createSnapshot('./baseline');
const result = await syncDirectories({
  sourceRoot: './source',
  destinationRoot: './destination',
  baseSnapshot
});
if (result.status === 'conflict') {
  // Review result.conflicts; UCS has not modified the destination.
}

// Explicitly roll back the latest retained successful sync when required.
const rollback = await rollbackSync({ destinationRoot: './destination' });
```

The first sync requires a trusted baseSnapshot. Subsequent syncs use the persisted base snapshot and version state. See [SYNC-ENGINE.md](./SYNC-ENGINE.md) for merge rules, transaction details, recovery behavior and limitations. The state file and retained history are stored beside the destination directory. Keep these files protected and backed up with the destination. The engine handles local directories only; remote providers and distributed transactions are not implemented.
