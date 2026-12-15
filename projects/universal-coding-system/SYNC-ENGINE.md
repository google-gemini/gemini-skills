# UCS Universal Sync Engine

## Scope

This module implements explicit local-directory synchronization. It does not synchronize GitHub repository state, remote object stores, databases, or multiple machines. It does not run source code, compilers, hooks, or plugins.

## API

```js
import { createSnapshot, syncDirectories, rollbackSync } from './src/sync.js';

const baseSnapshot = await createSnapshot('./baseline');
const result = await syncDirectories({
  sourceRoot: './source',
  destinationRoot: './destination',
  baseSnapshot
});

if (result.status === 'conflict') {
  // Review result.conflicts. The destination was not modified.
}

const rollback = await rollbackSync({ destinationRoot: './destination' });
```

- `createSnapshot(root, { version?, maxFileBytes? })` creates a versioned SHA-256 manifest.
- `planThreeWaySync(base, source, destination)` computes a deterministic plan without writing.
- `syncDirectories(options)` applies source-only changes to the destination.
- `rollbackSync(options)` restores the most recent retained successful destination version.

The first sync requires a trusted common-ancestor `baseSnapshot`. Later calls can omit it; UCS uses the persisted base snapshot and version. Supplying an explicit base after state has advanced is rejected unless its version matches the persisted version.

## Three-way rules

For each relative path, UCS compares the base hash, source hash and destination hash:

| Source vs base | Destination vs base | Result |
|---|---|---|
| unchanged | unchanged | no operation |
| changed | unchanged | stage source addition, modification or deletion |
| unchanged | changed | preserve destination-only change |
| changed to same content | changed to same content | converged; no write |
| changed | changed differently | conflict; abort the entire sync |

A conflict means no destination files are changed. There is no automatic "last writer wins" behavior. Deletions are represented by absence from the snapshot.

## Transaction and verification

1. Validate roots, non-overlap, snapshot schema, limits and the persisted version.
2. Acquire an exclusive per-destination lock. Concurrent sync/rollback attempts fail closed.
3. Hash source and destination snapshots and compute the three-way plan.
4. Copy the destination into a private staging directory on the same filesystem.
5. Apply only conflict-free source-side changes to staging.
6. Re-hash staging and compare it with the expected result.
7. Write a transaction journal, rename the old destination into retained history, then rename staging into place.
8. Re-hash the installed destination. On verification failure or a caught error, restore the previous directory.
9. Persist the new version/base snapshot and retained history; remove the transaction journal.

The next sync can recover an interrupted directory swap from its journal. If a process crashes, its exclusive lock file may remain. An operator must verify that no UCS process is still running before manually removing the stale `.lock` file; UCS deliberately does not break locks automatically.

Directory replacement and history must remain on the same filesystem. This is a local-filesystem transaction with rollback and recovery, not a distributed atomic commit. Filesystem/power-loss durability depends on the host filesystem and is not guaranteed across all platforms. Rollback is verified and restores the prior directory on caught failures; a process crash during the rollback operation itself may require manual recovery.

## Version and history state

UCS writes a sibling state file named `.<destination-name>.ucs-state.json`, a sibling `.<destination-name>.ucs-history/` directory, and a short-lived sibling lock/journal. State and lock files are private (0600); newly created stage/history directories are private (0700) where supported. History retains the latest 10 successful destination versions by default (configurable up to 100). Backups contain the destination's actual source files, so protect the parent directory and include it in the backup/retention policy.

## Limits and security

- Default maximum file size is 10 MiB; oversized files abort before any destination write.
- Source and destination must be existing, distinct, non-overlapping directories and must not themselves be symlinks.
- Symlinks are excluded by the existing bounded walker; file reads verify regular-file identity and detect common read-time changes.
- Relative paths are validated; writes are confined to the staging root.
- A SHA-256 digest detects content changes but does not authenticate the source or establish provenance.
- Manifests contain paths, sizes and hashes, not file contents. The state/history directories do contain backups.
- Remote GitHub writes, cross-device synchronization, semantic merge, file-level permissions/ACL fidelity, and distributed locking are not implemented.


## Backup verification

Interrupted recovery verifies a retained backup against the journaled previous manifest before replacing the current destination. Committed recovery verifies both the installed result and the retained previous-version backup. Explicit rollback verifies the backup before moving the current destination and verifies the restored tree before committing the rollback state. A missing or mismatched backup fails closed and leaves the current destination untouched whenever verification occurs before the swap.
