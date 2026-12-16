# UCS GitHub Repository Synchronization

## Scope and safety model

`src/github-sync.js` adds GitHub Git-object synchronization. It is separate from the local filesystem engine in `src/sync.js`. It does not clone repositories, execute workflows, run repository code, or store credentials.

The engine requires an injected GitHub client. Use `createGitHubRestClient({ token })` in a trusted Node.js process and supply the token through an environment secret (for example, `process.env.GITHUB_TOKEN`). Never commit tokens, print authorization headers, or put credentials in sync receipts.

## API

```js
import {
  createGitHubRestClient,
  getRepositorySnapshot,
  syncGitHubRepository,
  rollbackGitHubSync
} from './src/github-sync.js';

const client = createGitHubRestClient({ token: process.env.GITHUB_TOKEN });
const baseSnapshot = await getRepositorySnapshot(client, 'owner/repo', 'main');

const result = await syncGitHubRepository({
  client,
  repo: 'owner/repo',
  sourceBranch: 'feature/source',
  destinationBranch: 'integration',
  baseSnapshot,
  syncBranch: 'ucs-sync/run-001'
});

if (result.status === 'conflict') {
  // Review result.conflicts. No Git object or ref is written.
}
if (result.status === 'synchronized' && result.applied) {
  // Persist the receipt fields below in a protected audit store.
}
```

`getRepositorySnapshot(client, repo, branch)` reads the branch ref, commit, and recursive Git tree. It returns commit SHA, tree SHA, and sorted blob entries (path, blob SHA, mode, type, size). A truncated tree is rejected; partial repository state is never accepted.

The base snapshot must be a trusted common ancestor of both source and destination. UCS fetches the base commit's actual Git tree and verifies every path, blob SHA and mode against the supplied snapshot before proceeding. It then asks GitHub's compare endpoint to prove that the base commit is an ancestor of each branch. A fabricated, stale or mismatched manifest is rejected. Diverged, behind, unknown, or incomplete ancestry results abort the operation.

## State comparison and commit history

The planner compares base/source/destination blob SHA and Git mode per path, so executable-bit and symlink-mode changes are not silently ignored:

| Source changed | Destination changed | Action |
|---|---|---|
| no | no | unchanged |
| yes | no | apply source add/edit/delete |
| no | yes | preserve destination-only change |
| yes, same resulting blob | yes, same resulting blob | converged |
| yes, different result | yes, different result | conflict; abort all writes |

Deletion is represented by the absence of a path in the Git tree. Symlink entries remain Git blobs with mode `120000`; the engine does not dereference them. Submodule entries are detected and cause the snapshot to fail closed; submodule pointer synchronization is not supported.

The result includes `history.source` and `history.destination` commit summaries returned by GitHub's compare endpoint, plus the exact source/destination head and tree SHAs. Each summary includes commit SHA, message, author date and committer date. The GitHub compare API can limit returned commit details for very large ranges; use the commit SHAs and compare URL for authoritative full-history inspection.

## Branch protection

Before writing, UCS reads both classic branch protection and repository rulesets. A protected or unreadable protection configuration is treated as protected (fail closed).

- Unprotected destination: UCS creates a commit whose parent is the destination head, then updates the branch without force.
- Protected destination: UCS creates a dedicated sync branch and opens a **draft pull request**. It never writes directly to the protected destination.
- A 403 while reading protection/rulesets is not interpreted as unprotected.
- A ruleset that may match the target branch is treated conservatively as protection. Complex ruleset conditions should be reviewed by a repository administrator.
- The GitHub token needs the minimum permissions required to read repository contents/commits and, when applicable, create refs and pull requests. If permissions are missing, the operation aborts.

The REST ref updater re-reads the current head before the update and sends a non-force ref update. GitHub rejects a non-fast-forward update if the branch moved concurrently. No force push is used.

## Safe rollback

For a successful direct sync, store this receipt in a tamper-resistant audit store:

- `commitSha`: the UCS synchronization commit
- `previousTreeSha`: destination tree SHA before synchronization
- `targetHeadSha`: destination head SHA before synchronization
- `targetBranch`: destination branch name

Then call `rollbackGitHubSync({ client, repo, receipt })`.

Rollback is a **new commit** whose tree is the previous destination tree and whose parent is the UCS sync commit. It is not a reset or force push. It proceeds only if the destination branch still points exactly at the recorded synchronization commit. If the branch has advanced, rollback is refused; review and prepare a new revert against the current head instead.

For protected branches, rollback creates a separate rollback branch and draft PR. A synchronization result that only created a draft PR has `rollbackEligible: false`: do not treat an unmerged PR commit as if it were installed on the destination branch.

The previous tree object remains addressable through Git history, but a receipt alone is not proof of authorization. Restrict who can create receipts and invoke rollback, and audit every operation.

## Limitations

- This is GitHub.com REST API integration, not a distributed multi-repository transaction.
- Repository tree snapshots omit submodule entries; submodule pointer synchronization is not supported.
- The GitHub compare endpoint may return a bounded commit list for large ranges.
- GitHub branch protection and ruleset evaluation can be permission-limited. UCS fails closed if it cannot read those controls.
- Draft PR creation is not a merge approval. Required checks, review, and merge remain repository-owner decisions.
- The GitHub API does not expose an atomic multi-ref transaction. UCS writes one branch ref per operation and never force-pushes.
- If a protected sync branch is created but PR creation fails, an orphan branch may remain for operator review.
- Rollback requires the exact sync commit to remain at the destination head; it intentionally refuses to overwrite later work.
- No token is persisted by this module. Use short-lived, least-privilege credentials and rotate/revoke them according to repository policy.

## Verification

Run:

```sh
npm run lint
npm test
npm run validate
```

The `github-sync.test.js` suite uses a deterministic fake GitHub client. It covers ancestry checks, three-way state planning, divergent conflict refusal, non-force ref updates, protected-branch PR behavior, compare-and-swap rollback refusal, protected rollback PRs, and REST authentication/header handling. End-to-end behavior still requires a dedicated test repository and a GitHub token with the documented permissions.
