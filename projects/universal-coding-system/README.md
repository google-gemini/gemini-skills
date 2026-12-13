# Universal Coding System (UCS) v0.2.0

UCS is a secure, adapter-oriented toolkit for multi-language source discovery, structural validation, heuristic security scanning, and SHA-256 synchronization planning.

> Scope: this release is not a universal compiler, semantic translator, or remote Git writer. It never executes discovered source code and never pushes, merges, deletes, or overwrites remote files.

## Requirements
- Node.js 20+
- No runtime dependencies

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
- CLI: `detect`, `validate`, `security`, and `manifest`.

## Security boundaries
- Discovered files are treated as data; no eval, shell, compiler, or plugin execution.
- Symlinks are skipped. Traversal is bounded.
- Manifest output contains metadata and hashes, not source contents.
- Scanner output is heuristic and requires human review; it is not a replacement for dedicated SAST or secret scanning.
- The local filesystem sync engine is implemented for explicit source-to-destination synchronization. A trusted common base snapshot is mandatory. Divergent concurrent edits block the whole transaction; destination-only edits are preserved. Writes are staged and verified before a directory swap, prior destination versions are retained for explicit rollback, and a per-destination lock prevents concurrent UCS transactions. This is not a distributed atomic transaction and does not perform remote GitHub writes. Review filesystem and crash-recovery limitations in the sync API documentation.

## GitHub automation
Repository-level workflows live in `.github/workflows/ucs-*.yml`. They run only when UCS paths change (plus manual/scheduled manifest runs), use read-only permissions for CI, and do not expose secrets to pull-request code.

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

The first sync requires a trusted `baseSnapshot`. Subsequent syncs use the persisted base snapshot and version state. See [SYNC-ENGINE.md](./SYNC-ENGINE.md) for merge rules, transaction details, recovery behavior and limitations. The state file and retained history are stored beside the destination directory. Keep these files protected and backed up with the destination. The engine handles local directories only; remote providers and distributed transactions are not implemented.
