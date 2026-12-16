import test from 'node:test';
import assert from 'node:assert/strict';
import {
  planRepositorySync, getRepositorySnapshot, syncGitHubRepository, rollbackGitHubSync, createGitHubRestClient
} from '../src/github-sync.js';

const sha = n => n.toString(16).padStart(40, '0');
const blob = (path, n) => ({ path, sha: sha(n), mode: '100644', type: 'blob' });
const snapshot = (commit, tree, entries = []) => ({ commitSha: sha(commit), treeSha: sha(tree), entries });

test('planner applies source-only additions, edits and deletions while preserving destination-only edits', () => {
  const base = snapshot(1, 11, [blob('edit.txt', 1), blob('delete.txt', 2), blob('remote.txt', 3)]);
  const source = snapshot(2, 12, [blob('edit.txt', 4), blob('remote.txt', 3), blob('add.txt', 5)]);
  const destination = snapshot(3, 13, [blob('edit.txt', 1), blob('delete.txt', 2), blob('remote.txt', 6)]);
  const plan = planRepositorySync(base, source, destination);
  assert.deepEqual(plan.changes.map(x => [x.path, x.action]), [['add.txt', 'write'], ['delete.txt', 'delete'], ['edit.txt', 'write']]);
  assert.deepEqual(plan.destinationOnly, ['remote.txt']);
  assert.deepEqual(plan.conflicts, []);
});

test('planner detects divergent edits and convergent same-blob edits', () => {
  const base = snapshot(1, 11, [blob('a.txt', 1)]);
  const source = snapshot(2, 12, [blob('a.txt', 2)]);
  const divergent = snapshot(3, 13, [blob('a.txt', 3)]);
  assert.equal(planRepositorySync(base, source, divergent).conflicts[0].path, 'a.txt');
  const converged = snapshot(4, 14, [blob('a.txt', 2)]);
  assert.deepEqual(planRepositorySync(base, source, converged).converged, ['a.txt']);
  const executableSource = snapshot(5, 15, [{ ...blob('a.txt', 1), mode: '100755' }]);
  assert.deepEqual(planRepositorySync(base, executableSource, base).changes.map(x => x.path), ['a.txt']);
});

function fakeClient({ protectedTarget = false } = {}) {
  const branches = { source: sha(2), target: sha(3) };
  const commits = {
    [sha(1)]: { tree: { sha: sha(11) } },
    [sha(2)]: { tree: { sha: sha(12) } },
    [sha(3)]: { tree: { sha: sha(13) } },
    [sha(41)]: { tree: { sha: sha(40) }, parents: [{ sha: sha(3) }] }
  };
  const trees = {
    [sha(11)]: { tree: [] },
    [sha(12)]: { tree: [blob('source.txt', 20)] },
    [sha(13)]: { tree: [blob('dest.txt', 30)] }
  };
  const calls = [];
  const client = {
    calls,
    async getRef(_repo, branch) { return { object: { sha: branches[branch] } }; },
    async getCommit(_repo, id) { return commits[id]; },
    async getTree(_repo, id) { return { truncated: false, tree: trees[id]?.tree ?? [] }; },
    async compareCommits(_repo, base, head) { return { status: 'ahead', base_commit: { sha: base }, merge_base_commit: { sha: base }, head_commit: { sha: head }, total_commits: 1, commits: [{ sha: head, commit: { message: 'test history item', author: { date: '2026-12-13T00:00:00Z' } } }] }; },
    async getBranchProtection() { return protectedTarget ? { required_status_checks: {} } : null; },
    async getRulesets() { return []; },
    async createTree(_repo, baseTree, entries) { calls.push(['tree', baseTree, entries]); return { sha: sha(40) }; },
    async createCommit(_repo, message, tree, parent) { calls.push(['commit', message, tree, parent]); return { sha: sha(41) }; },
    async updateRef(_repo, branch, id, expected) {
      calls.push(['updateRef', branch, id, expected]);
      assert.equal(branches[branch], expected);
      branches[branch] = id;
      return {};
    },
    async createRef(_repo, branch, id) { calls.push(['createRef', branch, id]); branches[branch] = id; return {}; },
    async createPullRequest(_repo, title, head, base, body) {
      calls.push(['pr', title, head, base, body]); return { html_url: 'https://github.com/example/repo/pull/99' };
    }
  };
  return { client, branches, calls };
}

test('sync refuses to act when trusted base is not ancestor of both repository heads', async () => {
  const { client, calls } = fakeClient();
  client.compareCommits = async () => ({ status: 'diverged' });
  await assert.rejects(syncGitHubRepository({
    client, repo: 'owner/repo', sourceBranch: 'source', destinationBranch: 'target',
    baseSnapshot: snapshot(1, 11, [])
  }), /not an ancestor/);
  assert.equal(calls.length, 0);
});

test('sync creates a non-force fast-forward commit guarded by expected branch head', async () => {
  const { client, branches, calls } = fakeClient();
  const result = await syncGitHubRepository({
    client, repo: 'owner/repo', sourceBranch: 'source', destinationBranch: 'target',
    baseSnapshot: snapshot(1, 11, [])
  });
  assert.equal(result.status, 'synchronized');
  assert.equal(result.applied, true);
  assert.equal(result.commitSha, sha(41));
  assert.equal(result.history.source[0].message, 'test history item');
  assert.equal(result.history.destination[0].sha, sha(3));
  assert.equal(branches.target, sha(41));
  assert.deepEqual(calls.at(-1), ['updateRef', 'target', sha(41), sha(3)]);
});

test('sync creates a draft PR instead of writing to a protected destination', async () => {
  const { client, branches, calls } = fakeClient({ protectedTarget: true });
  const result = await syncGitHubRepository({
    client, repo: 'owner/repo', sourceBranch: 'source', destinationBranch: 'target',
    syncBranch: 'ucs-sync/test', baseSnapshot: snapshot(1, 11, [])
  });
  assert.equal(result.status, 'pull-request-created');
  assert.equal(result.rollbackEligible, false);
  assert.equal(branches.target, sha(3));
  assert.ok(calls.some(call => call[0] === 'pr'));
  assert.ok(!calls.some(call => call[0] === 'updateRef' && call[1] === 'target'));
});

test('sync conflict is fail-closed and creates no Git objects or refs', async () => {
  const { client, calls } = fakeClient();
  client.getTree = async (_repo, id) => ({
    truncated: false,
    tree: id === sha(11) ? [blob('same.txt', 1)] : id === sha(12) ? [blob('same.txt', 2)] : [blob('same.txt', 3)]
  });
  const result = await syncGitHubRepository({
    client, repo: 'owner/repo', sourceBranch: 'source', destinationBranch: 'target',
    baseSnapshot: snapshot(1, 11, [blob('same.txt', 1)])
  });
  assert.equal(result.status, 'conflict');
  assert.equal(result.applied, false);
  assert.equal(calls.length, 0);
});

test('rollback creates a new revert commit and never force-pushes', async () => {
  const { client, branches, calls } = fakeClient();
  branches.target = sha(41);
  client.createCommit = async (_repo, _message, tree, parent) => {
    calls.push(['rollbackCommit', tree, parent]);
    return { sha: sha(42) };
  };
  const result = await rollbackGitHubSync({
    client, repo: 'owner/repo',
    receipt: { commitSha: sha(41), previousTreeSha: sha(13), targetHeadSha: sha(3), targetBranch: 'target' }
  });
  assert.equal(result.status, 'rolled-back');
  assert.equal(result.rollbackCommitSha, sha(42));
  assert.equal(branches.target, sha(42));
  const update = calls.find(call => call[0] === 'updateRef');
  assert.equal(update[3], sha(41));
  assert.equal(update[2], sha(42));
  assert.ok(!calls.some(call => call[0] === 'forcePush'));
});

test('rollback refuses if the branch moved after synchronization', async () => {
  const { client, branches, calls } = fakeClient();
  branches.target = sha(50);
  const result = await rollbackGitHubSync({
    client, repo: 'owner/repo',
    receipt: { commitSha: sha(41), previousTreeSha: sha(13), targetHeadSha: sha(3), targetBranch: 'target' }
  });
  assert.equal(result.status, 'refused');
  assert.equal(result.reason, 'branch-head-moved');
  assert.equal(calls.length, 0);
});

test('REST client requires a token and sends authenticated versioned requests', async () => {
  assert.throws(() => createGitHubRestClient({ token: 'short' }), /token is required/);
  let captured;
  const client = createGitHubRestClient({
    token: 'ghp_' + 'x'.repeat(40),
    fetchImpl: async (url, init) => {
      captured = { url, init };
      return { status: 200, text: async () => JSON.stringify({ object: { sha: sha(1) } }) };
    }
  });
  await client.getRef('owner/repo', 'main');
  assert.match(captured.init.headers.Authorization, /^Bearer /);
  assert.equal(captured.init.headers['X-GitHub-Api-Version'], '2022-11-28');
});

test('protected rollback creates a draft PR and leaves protected branch untouched', async () => {
  const { client, branches, calls } = fakeClient({ protectedTarget: true });
  branches.target = sha(41);
  client.createCommit = async () => ({ sha: sha(42) });
  const result = await rollbackGitHubSync({
    client, repo: 'owner/repo', rollbackBranch: 'ucs-rollback/test',
    receipt: { commitSha: sha(41), previousTreeSha: sha(13), targetHeadSha: sha(3), targetBranch: 'target' }
  });
  assert.equal(result.status, 'rollback-pull-request-created');
  assert.equal(branches.target, sha(41));
  assert.ok(calls.some(call => call[0] === 'pr' && call[2] === 'ucs-rollback/test'));
});

test('REST client rejects truncated trees and unreadable rulesets fail closed', async () => {
  const token = 'ghp_' + 'x'.repeat(40);
  const truncatedClient = createGitHubRestClient({
    token, fetchImpl: async () => ({ status: 200, text: async () => JSON.stringify({ truncated: true, tree: [] }) })
  });
  await assert.rejects(truncatedClient.getTree('owner/repo', sha(1)), /truncated/);
  const forbiddenClient = createGitHubRestClient({
    token, fetchImpl: async (url) => ({
      status: url.includes('/protection') || url.includes('/rulesets') ? 403 : 200,
      text: async () => JSON.stringify({ message: 'Resource not accessible by integration' })
    })
  });
  assert.deepEqual(await forbiddenClient.getRulesets('owner/repo'), [{ unknown: true }]);
});

test('ruleset glob patterns protect matching destination branches', async () => {
  const { client, branches, calls } = fakeClient();
  branches['release/target'] = branches.target;
  client.getRulesets = async () => [{
    conditions: { ref_name: { include: ['refs/heads/release/*'], exclude: ['refs/heads/release/preview'] } }
  }];
  const result = await syncGitHubRepository({
    client, repo: 'owner/repo', sourceBranch: 'source', destinationBranch: 'release/target',
    syncBranch: 'ucs-sync/ruleset', baseSnapshot: snapshot(1, 11, [])
  });
  assert.equal(result.status, 'pull-request-created');
  assert.equal(branches['release/target'], sha(3));
  assert.ok(calls.some(call => call[0] === 'pr'));
});

test('repository snapshot rejects submodule entries instead of silently omitting them', async () => {
  const { client } = fakeClient();
  client.getTree = async () => ({
    truncated: false,
    tree: [{ path: 'vendor/submodule', mode: '160000', type: 'commit', sha: sha(70) }]
  });
  await assert.rejects(getRepositorySnapshot(client, 'owner/repo', 'source'), /submodule entries/);
});

test('rollback validates the receipt against the actual synchronization commit parent', async () => {
  const { client, branches, calls } = fakeClient();
  branches.target = sha(41);
  client.getCommit = async (_repo, id) => id === sha(41)
    ? { tree: { sha: sha(40) }, parents: [{ sha: sha(55) }] }
    : { tree: { sha: sha(13) } };
  await assert.rejects(rollbackGitHubSync({
    client, repo: 'owner/repo',
    receipt: { commitSha: sha(41), previousTreeSha: sha(13), targetHeadSha: sha(3), targetBranch: 'target' }
  }), /commit parent/);
  assert.equal(calls.length, 0);
});

test('sync rejects a forged or stale base manifest that does not match its Git commit', async () => {
  const { client, calls } = fakeClient();
  await assert.rejects(syncGitHubRepository({
    client, repo: 'owner/repo', sourceBranch: 'source', destinationBranch: 'target',
    baseSnapshot: snapshot(1, 11, [blob('forged.txt', 99)])
  }), /does not match its Git commit tree/);
  assert.equal(calls.length, 0);
});
