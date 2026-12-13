import { createHash } from 'node:crypto';

const API_VERSION = '2022-11-28';
const SHA = /^[a-f0-9]{40}$/;
const SAFE_BRANCH = /^[A-Za-z0-9._/-]+$/;

function assertSha(value, label) {
  if (typeof value !== 'string' || !SHA.test(value)) throw new TypeError(`${label} must be a full Git SHA`);
}
function assertBranch(value) {
  if (typeof value !== 'string' || !SAFE_BRANCH.test(value) || value.startsWith('/') ||
      value.endsWith('/') || value.includes('..') || value.includes('//') || value.includes('@{') || value.endsWith('.') || value.endsWith('.lock') || value.split('/').some(part => part.startsWith('.'))) {
    throw new TypeError('Invalid Git branch name');
  }
}
function assertSnapshot(snapshot, label) {
  if (!snapshot || !SHA.test(snapshot.commitSha ?? '') || !SHA.test(snapshot.treeSha ?? '') || !Array.isArray(snapshot.entries)) {
    throw new TypeError(`${label} is not a valid repository snapshot`);
  }
  const seen = new Set();
  for (const item of snapshot.entries) {
    if (!item || typeof item.path !== 'string' || !item.path || item.path.startsWith('/') || item.path.includes('\\\\') || item.path.includes('\\0') ||
        item.path.split('/').some(p => !p || p === '.' || p === '..') ||
        typeof item.sha !== 'string' || !SHA.test(item.sha) || !['100644','100755','120000'].includes(item.mode) ||
        item.type !== 'blob' || seen.has(item.path)) throw new TypeError(`${label} contains an invalid tree entry`);
    seen.add(item.path);
  }
}
function mapEntries(snapshot) { return new Map(snapshot.entries.map(entry => [entry.path, entry])); }
function sameBlob(a, b) { return (a?.sha ?? null) === (b?.sha ?? null) && (a?.mode ?? null) === (b?.mode ?? null); }

export function planRepositorySync(baseSnapshot, sourceSnapshot, destinationSnapshot) {
  assertSnapshot(baseSnapshot, 'baseSnapshot');
  assertSnapshot(sourceSnapshot, 'sourceSnapshot');
  assertSnapshot(destinationSnapshot, 'destinationSnapshot');
  const base = mapEntries(baseSnapshot);
  const source = mapEntries(sourceSnapshot);
  const destination = mapEntries(destinationSnapshot);
  const paths = [...new Set([...base.keys(), ...source.keys(), ...destination.keys()])].sort();
  const changes = [];
  const conflicts = [];
  const destinationOnly = [];
  const converged = [];
  for (const path of paths) {
    const b = base.get(path);
    const s = source.get(path);
    const d = destination.get(path);
    const sourceChanged = !sameBlob(s, b);
    const destinationChanged = !sameBlob(d, b);
    if (!sourceChanged && !destinationChanged) continue;
    if (sourceChanged && destinationChanged) {
      if (sameBlob(s, d)) converged.push(path);
      else conflicts.push({ path, base: b?.sha ?? null, source: s?.sha ?? null, destination: d?.sha ?? null });
    } else if (sourceChanged) {
      changes.push({ path, action: s ? 'write' : 'delete', entry: s ?? null });
    } else destinationOnly.push(path);
  }
  return { changes, conflicts, destinationOnly, converged };
}

export function createGitHubRestClient({ token, fetchImpl = globalThis.fetch, apiBaseUrl = 'https://api.github.com' } = {}) {
  if (typeof token !== 'string' || token.length < 20) throw new TypeError('A GitHub token is required');
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch implementation is required');
  const base = apiBaseUrl.replace(/\/$/, '');
  async function request(path, { method = 'GET', body, expected = [200] } = {}) {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION,
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error('GitHub returned a non-JSON response'); }
    if (!expected.includes(response.status)) {
      const error = new Error(`GitHub API ${method} ${path} failed (${response.status}): ${data.message ?? 'unknown error'}`);
      error.status = response.status;
      error.details = data;
      throw error;
    }
    return data;
  }
  return {
    async getRef(repo, branch) {
      assertBranch(branch);
      return request(`/repos/${repo}/git/ref/heads/${encodeURIComponent(branch).replaceAll('%2F','/')}`);
    },
    async getCommit(repo, sha) { assertSha(sha, 'commit SHA'); return request(`/repos/${repo}/git/commits/${sha}`); },
    async getTree(repo, sha) {
      assertSha(sha, 'tree SHA');
      const tree = await request(`/repos/${repo}/git/trees/${sha}?recursive=1`);
      if (tree.truncated) throw new Error('Repository tree is truncated; refusing incomplete synchronization');
      return tree;
    },
    async compareCommits(repo, baseSha, headSha) {
      assertSha(baseSha, 'base SHA'); assertSha(headSha, 'head SHA');
      return request(`/repos/${repo}/compare/${baseSha}...${headSha}`);
    },
    async getBranchProtection(repo, branch) {
      assertBranch(branch);
      try {
        return await request(`/repos/${repo}/branches/${encodeURIComponent(branch).replaceAll('%2F','/')}/protection`);
      } catch (error) {
        if (error.status === 404) return null;
        if (error.status === 403) return { unknown: true }; // treat unreadable protection as protected
        throw error;
      }
    },
    async getRulesets(repo) {
      try { return await request(`/repos/${repo}/rulesets?includes_parents=true`); }
      catch (error) { if (error.status === 403) return [{ unknown: true }]; throw error; }
    },
    async createBlob(repo, content, encoding = 'base64') {
      return request(`/repos/${repo}/git/blobs`, { method: 'POST', expected: [201], body: { content, encoding } });
    },
    async createTree(repo, baseTree, tree) {
      return request(`/repos/${repo}/git/trees`, { method: 'POST', expected: [201], body: { base_tree: baseTree, tree } });
    },
    async createCommit(repo, message, tree, parent) {
      return request(`/repos/${repo}/git/commits`, { method: 'POST', expected: [201], body: { message, tree, parents: [parent] } });
    },
    async createRef(repo, branch, sha) {
      assertBranch(branch); assertSha(sha, 'commit SHA');
      return request(`/repos/${repo}/git/refs`, { method: 'POST', expected: [201], body: { ref: `refs/heads/${branch}`, sha } });
    },
    async updateRef(repo, branch, sha, expectedSha) {
      assertBranch(branch); assertSha(sha, 'new commit SHA'); assertSha(expectedSha, 'expected branch SHA');
      const current = await this.getRef(repo, branch);
      if (current.object.sha !== expectedSha) {
        const error = new Error('Branch head changed; refusing non-lease update');
        error.code = 'STALE_REF';
        throw error;
      }
      return request(`/repos/${repo}/git/refs/heads/${encodeURIComponent(branch).replaceAll('%2F','/')}`,
        { method: 'PATCH', expected: [200], body: { sha, force: false } });
    },
    async createPullRequest(repo, title, head, baseBranch, body) {
      return request(`/repos/${repo}/pulls`, { method: 'POST', expected: [201],
        body: { title, head, base: baseBranch, body, draft: true } });
    }
  };
}

export async function getRepositorySnapshot(client, repo, branch) {
  assertBranch(branch);
  const ref = await client.getRef(repo, branch);
  const commitSha = ref.object?.sha;
  assertSha(commitSha, 'branch commit SHA');
  const commit = await client.getCommit(repo, commitSha);
  const treeSha = commit.tree?.sha;
  assertSha(treeSha, 'commit tree SHA');
  const tree = await client.getTree(repo, treeSha);
  if ((tree.tree ?? []).some(item => item.type === 'commit' || item.mode === '160000')) {
    throw new Error('Repository contains submodule entries; refusing incomplete synchronization');
  }
  if ((tree.tree ?? []).some(item => !['blob','tree'].includes(item.type))) {
    throw new Error('Repository tree contains an unsupported entry type');
  }
  const entries = (tree.tree ?? []).filter(item => item.type === 'blob').map(item => ({
    path: item.path, sha: item.sha, mode: item.mode, type: item.type, size: item.size ?? null
  })).sort((a,b) => a.path.localeCompare(b.path));
  const snapshot = { commitSha, treeSha, entries };
  assertSnapshot(snapshot, 'repository snapshot');
  return snapshot;
}

async function assertAncestor(client, repo, baseSha, headSha, label) {
  const comparison = await client.compareCommits(repo, baseSha, headSha);
  if (!['ahead','identical'].includes(comparison.status)) {
    throw new Error(`Trusted base is not an ancestor of ${label} (${comparison.status ?? 'unknown'}); refusing synchronization`);
  }
  return (comparison.commits ?? []).map(item => ({
    sha: item.sha, message: item.commit?.message ?? '',
    authorDate: item.commit?.author?.date ?? null,
    committerDate: item.commit?.committer?.date ?? null
  }));
}

function refPatternMatches(pattern, ref) {
  if (pattern === '~ALL' || pattern === '~DEFAULT_BRANCH') return true;
  const escaped = pattern.replace(/[.+?^${}()|[\\]\\\\]/g, '\\\\async function isProtected(client, repo, branch) {');
  const expression = escaped.replace(/\\*\\*/g, '.*').replace(/\\*/g, '[^/]*');
  return new RegExp(`^${expression}import { createHash } from 'node:crypto';

const API_VERSION = '2022-11-28';
const SHA = /^[a-f0-9]{40}$/;
const SAFE_BRANCH = /^[A-Za-z0-9._/-]+$/;

function assertSha(value, label) {
  if (typeof value !== 'string' || !SHA.test(value)) throw new TypeError(`${label} must be a full Git SHA`);
}
function assertBranch(value) {
  if (typeof value !== 'string' || !SAFE_BRANCH.test(value) || value.startsWith('/') ||
      value.endsWith('/') || value.includes('..') || value.includes('//') || value.includes('@{') || value.endsWith('.') || value.endsWith('.lock') || value.split('/').some(part => part.startsWith('.'))) {
    throw new TypeError('Invalid Git branch name');
  }
}
function assertSnapshot(snapshot, label) {
  if (!snapshot || !SHA.test(snapshot.commitSha ?? '') || !SHA.test(snapshot.treeSha ?? '') || !Array.isArray(snapshot.entries)) {
    throw new TypeError(`${label} is not a valid repository snapshot`);
  }
  const seen = new Set();
  for (const item of snapshot.entries) {
    if (!item || typeof item.path !== 'string' || !item.path || item.path.startsWith('/') || item.path.includes('\\\\') || item.path.includes('\\0') ||
        item.path.split('/').some(p => !p || p === '.' || p === '..') ||
        typeof item.sha !== 'string' || !SHA.test(item.sha) || !['100644','100755','120000'].includes(item.mode) ||
        item.type !== 'blob' || seen.has(item.path)) throw new TypeError(`${label} contains an invalid tree entry`);
    seen.add(item.path);
  }
}
function mapEntries(snapshot) { return new Map(snapshot.entries.map(entry => [entry.path, entry])); }
function sameBlob(a, b) { return (a?.sha ?? null) === (b?.sha ?? null) && (a?.mode ?? null) === (b?.mode ?? null); }

export function planRepositorySync(baseSnapshot, sourceSnapshot, destinationSnapshot) {
  assertSnapshot(baseSnapshot, 'baseSnapshot');
  assertSnapshot(sourceSnapshot, 'sourceSnapshot');
  assertSnapshot(destinationSnapshot, 'destinationSnapshot');
  const base = mapEntries(baseSnapshot);
  const source = mapEntries(sourceSnapshot);
  const destination = mapEntries(destinationSnapshot);
  const paths = [...new Set([...base.keys(), ...source.keys(), ...destination.keys()])].sort();
  const changes = [];
  const conflicts = [];
  const destinationOnly = [];
  const converged = [];
  for (const path of paths) {
    const b = base.get(path);
    const s = source.get(path);
    const d = destination.get(path);
    const sourceChanged = !sameBlob(s, b);
    const destinationChanged = !sameBlob(d, b);
    if (!sourceChanged && !destinationChanged) continue;
    if (sourceChanged && destinationChanged) {
      if (sameBlob(s, d)) converged.push(path);
      else conflicts.push({ path, base: b?.sha ?? null, source: s?.sha ?? null, destination: d?.sha ?? null });
    } else if (sourceChanged) {
      changes.push({ path, action: s ? 'write' : 'delete', entry: s ?? null });
    } else destinationOnly.push(path);
  }
  return { changes, conflicts, destinationOnly, converged };
}

export function createGitHubRestClient({ token, fetchImpl = globalThis.fetch, apiBaseUrl = 'https://api.github.com' } = {}) {
  if (typeof token !== 'string' || token.length < 20) throw new TypeError('A GitHub token is required');
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch implementation is required');
  const base = apiBaseUrl.replace(/\/$/, '');
  async function request(path, { method = 'GET', body, expected = [200] } = {}) {
    const response = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': API_VERSION,
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; } catch { throw new Error('GitHub returned a non-JSON response'); }
    if (!expected.includes(response.status)) {
      const error = new Error(`GitHub API ${method} ${path} failed (${response.status}): ${data.message ?? 'unknown error'}`);
      error.status = response.status;
      error.details = data;
      throw error;
    }
    return data;
  }
  return {
    async getRef(repo, branch) {
      assertBranch(branch);
      return request(`/repos/${repo}/git/ref/heads/${encodeURIComponent(branch).replaceAll('%2F','/')}`);
    },
    async getCommit(repo, sha) { assertSha(sha, 'commit SHA'); return request(`/repos/${repo}/git/commits/${sha}`); },
    async getTree(repo, sha) {
      assertSha(sha, 'tree SHA');
      const tree = await request(`/repos/${repo}/git/trees/${sha}?recursive=1`);
      if (tree.truncated) throw new Error('Repository tree is truncated; refusing incomplete synchronization');
      return tree;
    },
    async compareCommits(repo, baseSha, headSha) {
      assertSha(baseSha, 'base SHA'); assertSha(headSha, 'head SHA');
      return request(`/repos/${repo}/compare/${baseSha}...${headSha}`);
    },
    async getBranchProtection(repo, branch) {
      assertBranch(branch);
      try {
        return await request(`/repos/${repo}/branches/${encodeURIComponent(branch).replaceAll('%2F','/')}/protection`);
      } catch (error) {
        if (error.status === 404) return null;
        if (error.status === 403) return { unknown: true }; // treat unreadable protection as protected
        throw error;
      }
    },
    async getRulesets(repo) {
      try { return await request(`/repos/${repo}/rulesets?includes_parents=true`); }
      catch (error) { if (error.status === 403) return [{ unknown: true }]; throw error; }
    },
    async createBlob(repo, content, encoding = 'base64') {
      return request(`/repos/${repo}/git/blobs`, { method: 'POST', expected: [201], body: { content, encoding } });
    },
    async createTree(repo, baseTree, tree) {
      return request(`/repos/${repo}/git/trees`, { method: 'POST', expected: [201], body: { base_tree: baseTree, tree } });
    },
    async createCommit(repo, message, tree, parent) {
      return request(`/repos/${repo}/git/commits`, { method: 'POST', expected: [201], body: { message, tree, parents: [parent] } });
    },
    async createRef(repo, branch, sha) {
      assertBranch(branch); assertSha(sha, 'commit SHA');
      return request(`/repos/${repo}/git/refs`, { method: 'POST', expected: [201], body: { ref: `refs/heads/${branch}`, sha } });
    },
    async updateRef(repo, branch, sha, expectedSha) {
      assertBranch(branch); assertSha(sha, 'new commit SHA'); assertSha(expectedSha, 'expected branch SHA');
      const current = await this.getRef(repo, branch);
      if (current.object.sha !== expectedSha) {
        const error = new Error('Branch head changed; refusing non-lease update');
        error.code = 'STALE_REF';
        throw error;
      }
      return request(`/repos/${repo}/git/refs/heads/${encodeURIComponent(branch).replaceAll('%2F','/')}`,
        { method: 'PATCH', expected: [200], body: { sha, force: false } });
    },
    async createPullRequest(repo, title, head, baseBranch, body) {
      return request(`/repos/${repo}/pulls`, { method: 'POST', expected: [201],
        body: { title, head, base: baseBranch, body, draft: true } });
    }
  };
}

export async function getRepositorySnapshot(client, repo, branch) {
  assertBranch(branch);
  const ref = await client.getRef(repo, branch);
  const commitSha = ref.object?.sha;
  assertSha(commitSha, 'branch commit SHA');
  const commit = await client.getCommit(repo, commitSha);
  const treeSha = commit.tree?.sha;
  assertSha(treeSha, 'commit tree SHA');
  const tree = await client.getTree(repo, treeSha);
  if ((tree.tree ?? []).some(item => item.type === 'commit' || item.mode === '160000')) {
    throw new Error('Repository contains submodule entries; refusing incomplete synchronization');
  }
  if ((tree.tree ?? []).some(item => !['blob','tree'].includes(item.type))) {
    throw new Error('Repository tree contains an unsupported entry type');
  }
  const entries = (tree.tree ?? []).filter(item => item.type === 'blob').map(item => ({
    path: item.path, sha: item.sha, mode: item.mode, type: item.type, size: item.size ?? null
  })).sort((a,b) => a.path.localeCompare(b.path));
  const snapshot = { commitSha, treeSha, entries };
  assertSnapshot(snapshot, 'repository snapshot');
  return snapshot;
}

async function assertAncestor(client, repo, baseSha, headSha, label) {
  const comparison = await client.compareCommits(repo, baseSha, headSha);
  if (!['ahead','identical'].includes(comparison.status)) {
    throw new Error(`Trusted base is not an ancestor of ${label} (${comparison.status ?? 'unknown'}); refusing synchronization`);
  }
  return (comparison.commits ?? []).map(item => ({
    sha: item.sha, message: item.commit?.message ?? '',
    authorDate: item.commit?.author?.date ?? null,
    committerDate: item.commit?.committer?.date ?? null
  }));
}

).test(ref);
}

async function isProtected(client, repo, branch) {
  const [protection, rulesets] = await Promise.all([
    client.getBranchProtection(repo, branch),
    client.getRulesets(repo)
  ]);
  // Unknown ruleset targeting is treated as protected. Never assume an empty or
  // unreadable ruleset response is safe to bypass.
  const matching = (rulesets ?? []).filter(rule => {
    const include = rule.conditions?.ref_name?.include ?? [];
    const exclude = rule.conditions?.ref_name?.exclude ?? [];
    const ref = `refs/heads/${branch}`;
    const matches = include.length === 0 || include.some(pattern => refPatternMatches(pattern, ref));
    const excluded = exclude.some(pattern => refPatternMatches(pattern, ref));
    return matches && !excluded;
  });
  return Boolean(protection) || matching.length > 0 || (rulesets ?? []).some(rule => rule.unknown === true);
}

/**
 * Sync source into destination using Git objects. Protected destinations are never
 * updated directly: a draft PR is created from a dedicated sync branch instead.
 */
export async function syncGitHubRepository({
  client, repo, sourceBranch, destinationBranch, baseSnapshot,
  syncBranch = `ucs-sync/${Date.now()}`, message = 'chore(ucs): synchronize repository state'
}) {
  if (!client || typeof client.getRef !== 'function') throw new TypeError('A GitHub client is required');
  if (typeof repo !== 'string' || !/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new TypeError('repo must be owner/name');
  assertBranch(sourceBranch); assertBranch(destinationBranch); assertBranch(syncBranch);
  if (sourceBranch === destinationBranch || syncBranch === sourceBranch || syncBranch === destinationBranch) {
    throw new Error('Source, destination and sync branches must be distinct');
  }
  assertSnapshot(baseSnapshot, 'baseSnapshot');
  const [source, destination] = await Promise.all([
    getRepositorySnapshot(client, repo, sourceBranch),
    getRepositorySnapshot(client, repo, destinationBranch)
  ]);
  const [sourceHistory, destinationHistory] = await Promise.all([
    assertAncestor(client, repo, baseSnapshot.commitSha, source.commitSha, 'source branch'),
    assertAncestor(client, repo, baseSnapshot.commitSha, destination.commitSha, 'destination branch')
  ]);
  const history = { source: sourceHistory, destination: destinationHistory };
  const plan = planRepositorySync(baseSnapshot, source, destination);
  if (plan.conflicts.length) return { status: 'conflict', applied: false, source, destination, history, ...plan };
  if (!plan.changes.length) return { status: 'unchanged', applied: false, source, destination, history, ...plan };

  const protectedTarget = await isProtected(client, repo, destinationBranch);
  const tree = plan.changes.map(change => change.action === 'delete'
    ? { path: change.path, mode: '100644', type: 'blob', sha: null }
    : { path: change.path, mode: change.entry.mode, type: 'blob', sha: change.entry.sha });
  const nextTree = await client.createTree(repo, destination.treeSha, tree);
  assertSha(nextTree.sha, 'created tree SHA');
  const commit = await client.createCommit(repo, message, nextTree.sha, destination.commitSha);
  assertSha(commit.sha, 'created commit SHA');
  const targetBranch = protectedTarget ? syncBranch : destinationBranch;
  if (protectedTarget) {
    await client.createRef(repo, syncBranch, destination.commitSha);
    // The commit is based on destination head; a dedicated ref is created only
    // after the complete tree and commit have been validated.
    await client.updateRef(repo, syncBranch, commit.sha, destination.commitSha);
    const pr = await client.createPullRequest(repo, 'UCS repository synchronization', syncBranch,
      destinationBranch, 'Draft synchronization PR created by UCS. Review repository diff and required checks before merging.');
    return { status: 'pull-request-created', applied: false, protected: true, rollbackEligible: false,
      prUrl: pr.html_url, commitSha: commit.sha, syncBranch, targetBranch: destinationBranch,
      previousTreeSha: destination.treeSha, targetHeadSha: destination.commitSha, source, destination, history, ...plan };
  }
  await client.updateRef(repo, destinationBranch, commit.sha, destination.commitSha);
  return { status: 'synchronized', applied: true, protected: false, commitSha: commit.sha,
    targetBranch, previousTreeSha: destination.treeSha, targetHeadSha: destination.commitSha,
    source, destination, history, ...plan };
}

/**
 * Safe rollback is a new commit restoring the recorded previous tree. It is only
 * allowed while the synchronized commit is still the branch head (compare-and-swap).
 * It never force-pushes or rewrites commit history.
 */
export async function rollbackGitHubSync({ client, repo, receipt, rollbackBranch }) {
  if (!receipt || !SHA.test(receipt.commitSha ?? '') || !SHA.test(receipt.previousTreeSha ?? '') ||
      !SHA.test(receipt.targetHeadSha ?? '') || typeof receipt.targetBranch !== 'string') {
    throw new TypeError('A valid UCS synchronization receipt is required');
  }
  assertBranch(receipt.targetBranch);
  const current = await client.getRef(repo, receipt.targetBranch);
  if (current.object?.sha !== receipt.commitSha) {
    return { status: 'refused', reason: 'branch-head-moved', currentHeadSha: current.object?.sha };
  }
  const syncCommit = await client.getCommit(repo, receipt.commitSha);
  const parentSha = syncCommit.parents?.[0]?.sha;
  if (parentSha !== receipt.targetHeadSha) {
    throw new Error('Rollback receipt does not match the synchronization commit parent');
  }
  const parentCommit = await client.getCommit(repo, parentSha);
  if (parentCommit.tree?.sha !== receipt.previousTreeSha) {
    throw new Error('Rollback receipt previousTreeSha does not match the parent commit tree');
  }
  const protectedTarget = await isProtected(client, repo, receipt.targetBranch);
  const rollbackCommit = await client.createCommit(repo, 'revert(ucs): restore repository state before synchronization',
    receipt.previousTreeSha, receipt.commitSha);
  assertSha(rollbackCommit.sha, 'rollback commit SHA');
  if (protectedTarget) {
    assertBranch(rollbackBranch);
    if (rollbackBranch === receipt.targetBranch) throw new Error('Rollback branch must differ from protected target');
    await client.createRef(repo, rollbackBranch, receipt.commitSha);
    await client.updateRef(repo, rollbackBranch, rollbackCommit.sha, receipt.commitSha);
    const pr = await client.createPullRequest(repo, 'UCS safe rollback', rollbackBranch,
      receipt.targetBranch, 'Draft rollback PR. This restores the tree recorded before the UCS synchronization commit.');
    return { status: 'rollback-pull-request-created', applied: false, rollbackCommitSha: rollbackCommit.sha, prUrl: pr.html_url };
  }
  await client.updateRef(repo, receipt.targetBranch, rollbackCommit.sha, receipt.commitSha);
  return { status: 'rolled-back', applied: true, rollbackCommitSha: rollbackCommit.sha,
    restoredTreeSha: receipt.previousTreeSha, parentSha: receipt.commitSha };
}
