# UCS v0.2.1 Fault Injection & Recovery Audit

## Scope

This audit exercises process-crash recovery at durable transaction boundaries and runs the same regression suite on Linux, Windows, and macOS with Node.js 20, 22, and 24.

The test harness terminates a child Node.js process with `process.exit(86)` at an injected checkpoint. This deliberately bypasses JavaScript `catch`/`finally` handlers and leaves the filesystem as a process crash would. It does not simulate a kernel panic, power loss, storage-controller cache loss, or hardware failure.

## Transaction crash points

| Checkpoint | Crash position | Required recovery invariant |
|---|---|---|
| `journal-initial:temp-synced` | Initial journal temp file synced, before journal rename | Destination unchanged; orphan temp removed on next run |
| `journal-initial:renamed` / `journal-prepared` | Initial journal persisted, before stage creation | Destination unchanged; journal and absent stage cleaned |
| `stage-created` | Empty stage created | Destination unchanged; stage and journal cleaned |
| `staging-file-copied:a.txt` | A destination file copied into stage | Destination unchanged; partial stage cleaned |
| `stage-created` | Empty stage created | Destination unchanged; stage and journal cleaned |
| `staging-file-copied:a.txt` | Existing destination file copied into stage | Destination unchanged; partial stage cleaned |
| `staging-ready` | Stage manifest verified | Destination unchanged; stage cleaned |
| `journal-destination-backed-up:temp-synced` | Destination renamed to backup; next journal temp synced | Backup restored; old destination recovered |
| `journal-destination-backed-up:temp-synced` | Destination renamed to backup; next journal temp synced but not renamed | Backup restored; old destination recovered |
| `destination-backed-up` | Backup rename and journal update complete | Backup restored; old destination recovered |
| `journal-stage-installed:temp-synced` | Stage installed; journal update temp synced | Backup restored; uncommitted new destination discarded |
| `journal-stage-installed:temp-synced` | New stage installed; next journal temp synced but not renamed | Backup restored; old destination recovered |
| `stage-installed` | Stage install and journal update complete | Backup restored; old destination recovered |
| `destination-verified` | Installed destination verified, state not committed | Backup restored; transaction treated as uncommitted |
| `state:temp-synced` | New state temp file synced, before state rename | Old state remains authoritative; backup restored |
| `state:renamed` | New state file atomically renamed into place | New state is commit record; destination retained and verified |
| `state-committed` | Commit point crossed | Destination retained; journal cleanup may be retried |
| `journal-cleaned` | Commit complete and journal removed | New version remains authoritative |

The 14 checkpoints are executed as independent child-process crashes. The test also checks that recovery removes orphaned stage directories, abandoned atomic-write temporary files, and the crashed process's stale lock.

## Atomic update model

- File-level state and journal writes use a same-directory temporary file, file-handle `sync()`, then rename.
- The persisted state file is the transaction commit point.
- Before that commit point, recovery restores the backup.
- At and after that commit point, recovery verifies the destination against the committed result manifest and does not roll it back.
- Stale lock reclamation is permitted only when the recorded process ID is no longer alive and the lock file identity remains unchanged during inspection.

## Cross-platform regression coverage

The CI workflow matrix is:

- OS: `ubuntu-latest`, `windows-latest`, `macos-latest`
- Node.js: `20`, `22`, `24`
- Total: 9 independent jobs

Additional filesystem cases include symlink exclusion, traversal-path rejection, atomic snapshot path replacement, Windows case-aliased journal parent paths, journal recovery, committed-state verification, and process-crash fault injection.

Symlink tests skip only when the runner explicitly denies symlink creation. The Windows case-alias test runs only on Windows.

## Acceptance criteria

Do not mark PR #5 Ready for Review until all 9 UCS CI matrix jobs on the latest PR head pass, including syntax checks, the complete regression suite, and project validation. A skipped platform-specific test must be visible in the job output and must not be represented as a pass of that specific behavior.

## Explicit limitations

- The directory replacement sequence uses multiple renames; it is recoverable but does not guarantee uninterrupted directory visibility to concurrent readers.
- File and state-handle syncing is implemented, but parent-directory fsync and power-loss durability are not certified on every filesystem.
- Process-crash injection validates application-level recovery, not abrupt machine or storage failure.


## Post-merge recovery hardening follow-up

A follow-up regression set covers missing-backup ambiguity:

- If both backup and destination are missing, recovery fails closed and preserves the journal and stage for manual inspection.
- If the journal indicates stage installation but the backup is missing, recovery does not discard the uncommitted destination or journal.
- Before the backup move, recovery may clean staging only when the destination matches the persisted pre-transaction manifest.
- The previous destination manifest and file-size limit are persisted in every journal phase so recovery can validate the pre-backup state.
- If restoration of a backup fails after the destination was displaced, recovery attempts to put the displaced destination back before returning an error.

These checks improve application-level recovery safety. They do not provide power-loss durability or eliminate the documented concurrent-reader visibility gap.


## Backup integrity follow-up

The post-merge recovery path now verifies the contents of a retained backup against the journaled `previousManifest` before moving the current destination. Committed recovery verifies the retained backup against the history record as well as checking the installed destination against `resultManifest`. Explicit rollback verifies the backup before displacing the current destination. A missing, symlinked, non-directory, or content-mismatched backup fails closed without intentionally replacing the current destination.

Regression tests cover a corrupted backup during interrupted recovery and a corrupted retained backup during explicit rollback. These are application-level checks; they do not certify power-loss durability, parent-directory fsync behavior, or crash recovery during the rollback operation itself.
