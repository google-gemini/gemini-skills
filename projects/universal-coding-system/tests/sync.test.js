import test from 'node:test';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rename, rm, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createSnapshot, planThreeWaySync, syncDirectories, rollbackSync } from '../src/sync.js';

async function fixture() {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'ucs-sync-'));
  const source = path.join(parent, 'source');
  const destination = path.join(parent, 'destination');
  await mkdir(source);
  await mkdir(destination);
  return { parent, source, destination, cleanup: () => rm(parent, { recursive: true, force: true }) };
}

test('three-way planner applies source-only changes and preserves destination-only changes', async () => {
  const base = { schemaVersion: 1, algorithm: 'sha256', entries: [
    { path: 'same.txt', sha256: 'a'.repeat(64), bytes: 1 },
    { path: 'remote.txt', sha256: 'b'.repeat(64), bytes: 1 }
  ] };
  const source = { ...base, entries: [{ path: 'same.txt', sha256: 'c'.repeat(64), bytes: 1 }, base.entries[1]] };
  const destination = { ...base, entries: [base.entries[0], { path: 'remote.txt', sha256: 'd'.repeat(64), bytes: 1 }] };
  const plan = planThreeWaySync(base, source, destination);
  assert.deepEqual(plan.operations, [{ path: 'same.txt', action: 'write', sha256: 'c'.repeat(64) }]);
  assert.deepEqual(plan.destinationOnly, ['remote.txt']);
  assert.equal(plan.conflicts.length, 0);
});

test('three-way planner blocks divergent edits and recognizes convergence', () => {
  const entry = { path: 'a.txt', sha256: 'a'.repeat(64), bytes: 1 };
  const base = { schemaVersion: 1, algorithm: 'sha256', entries: [entry] };
  const source = { ...base, entries: [{ ...entry, sha256: 'b'.repeat(64) }] };
  const destination = { ...base, entries: [{ ...entry, sha256: 'c'.repeat(64) }] };
  assert.equal(planThreeWaySync(base, source, destination).conflicts[0].reason, 'both-sides-changed');
  const same = planThreeWaySync(base, source, source);
  assert.deepEqual(same.converged, ['a.txt']);
  assert.equal(same.conflicts.length, 0);
});

test('sync applies additions, modifications and deletions; verifies and records version', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'change.txt'), 'new');
    await writeFile(path.join(f.source, 'add.txt'), 'added');
    await writeFile(path.join(f.destination, 'change.txt'), 'old');
    await writeFile(path.join(f.destination, 'delete.txt'), 'remove');
    // The common ancestor is captured separately from the changed source.
    const baseRoot = path.join(f.parent, 'base');
    await mkdir(baseRoot);
    await writeFile(path.join(baseRoot, 'change.txt'), 'old');
    await writeFile(path.join(baseRoot, 'delete.txt'), 'remove');
    const common = await createSnapshot(baseRoot);
    const result = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: common });
    assert.equal(result.status, 'synchronized');
    assert.equal(result.applied, true);
    assert.equal(result.verified, true);
    assert.equal(await readFile(path.join(f.destination, 'change.txt'), 'utf8'), 'new');
    assert.equal(await readFile(path.join(f.destination, 'add.txt'), 'utf8'), 'added');
    await assert.rejects(readFile(path.join(f.destination, 'delete.txt')));
    const second = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination });
    assert.equal(second.status, 'unchanged');
    assert.equal(second.version, 1);
  } finally { await f.cleanup(); }
});

test('sync refuses conflicting edits without modifying destination', async () => {
  const f = await fixture();
  try {
    const baseRoot = path.join(f.parent, 'base');
    await mkdir(baseRoot);
    await writeFile(path.join(baseRoot, 'a.txt'), 'base');
    await writeFile(path.join(f.source, 'a.txt'), 'source');
    await writeFile(path.join(f.destination, 'a.txt'), 'destination');
    const base = await createSnapshot(baseRoot);
    const result = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base });
    assert.equal(result.status, 'conflict');
    assert.equal(result.applied, false);
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'destination');
  } finally { await f.cleanup(); }
});

test('rollback restores the exact previous destination version', async () => {
  const f = await fixture();
  try {
    const baseRoot = path.join(f.parent, 'base');
    await mkdir(baseRoot);
    await writeFile(path.join(baseRoot, 'a.txt'), 'old');
    await writeFile(path.join(f.source, 'a.txt'), 'new');
    await writeFile(path.join(f.destination, 'a.txt'), 'old');
    const base = await createSnapshot(baseRoot);
    await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base });
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'new');
    const result = await rollbackSync({ destinationRoot: f.destination });
    assert.equal(result.status, 'rolled-back');
    assert.equal(result.verified, true);
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'old');
  } finally { await f.cleanup(); }
});

test('sync fails closed without a trusted base and rejects overlapping roots', async () => {
  const f = await fixture();
  try {
    await assert.rejects(syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination }), /trusted baseSnapshot/);
    await assert.rejects(syncDirectories({ sourceRoot: f.source, destinationRoot: f.parent, baseSnapshot: { schemaVersion: 1, algorithm: 'sha256', entries: [] } }), /non-overlapping/);
  } finally { await f.cleanup(); }
});

test('sync lock prevents concurrent writers from entering a transaction', async () => {
  const f = await fixture();
  try {
    const baseRoot = path.join(f.parent, 'base');
    await mkdir(baseRoot);
    const base = await createSnapshot(baseRoot);
    const lockPath = path.join(f.parent, '.destination.ucs-state.json.lock');
    await writeFile(lockPath, 'held');
    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base }),
      /lock is held/
    );
    assert.equal((await (await import('node:fs/promises')).readdir(f.destination)).length, 0);
  } finally { await f.cleanup(); }
});

test('sync rejects a stale explicitly supplied base after version advancement', async () => {
  const f = await fixture();
  try {
    const baseRoot = path.join(f.parent, 'base');
    await mkdir(baseRoot);
    await writeFile(path.join(baseRoot, 'a.txt'), 'old');
    await writeFile(path.join(f.source, 'a.txt'), 'new');
    await writeFile(path.join(f.destination, 'a.txt'), 'old');
    const base = await createSnapshot(baseRoot);
    await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base });
    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base }),
      /version does not match/
    );
  } finally { await f.cleanup(); }
});

test('next sync recovers an interrupted directory swap from its journal', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'a.txt'), 'old');
    await writeFile(path.join(f.destination, 'a.txt'), 'new');
    const base = await createSnapshot(f.source);
    const historyDir = path.join(f.parent, '.destination.ucs-history');
    const backupRoot = path.join(historyDir, 'v1-recovery-fixture');
    const stageRoot = path.join(f.parent, '.ucs-stage-recovery-fixture');
    await mkdir(backupRoot, { recursive: true });
    await mkdir(stageRoot);
    await writeFile(path.join(backupRoot, 'a.txt'), 'old');
    const previousManifest = await createSnapshot(backupRoot);
    const journalPath = path.join(f.parent, '.destination.ucs-state.json.txn.json');
    await writeFile(journalPath, JSON.stringify({
      schemaVersion: 1, backupRoot, stageRoot, phase: 'destination-backed-up', previousManifest
    }));
    const result = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base });
    assert.equal(result.status, 'unchanged');
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'old');
    await assert.rejects(readFile(journalPath));
  } finally { await f.cleanup(); }
});

test('manifest fails closed instead of silently omitting oversized files', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'large.bin'), Buffer.alloc(32, 0x61));
    const { createManifest } = await import('../src/index.js');
    await assert.rejects(createManifest(f.source, { maxFileBytes: 16 }), /exceeds maxFileBytes/);
  } finally { await f.cleanup(); }
});

test('manifest rejects path replacement during snapshot and never follows the replacement', async (t) => {
  const f = await fixture();
  try {
    const target = path.join(f.source, 'racing.bin');
    const replacementPath = path.join(f.source, 'replacement.tmp');
    const oldBytes = Buffer.alloc(24 * 1024 * 1024, 0x61);
    const newBytes = Buffer.alloc(24 * 1024 * 1024, 0x62);
    await writeFile(target, oldBytes);
    const { createManifest } = await import('../src/index.js');
    const snapshotPromise = createManifest(f.source, { maxFileBytes: 32 * 1024 * 1024 })
      .then(value => ({ value }), error => ({ error }));
    // Atomic rename changes the path's inode without modifying the opened file.
    await new Promise(resolve => setImmediate(resolve));
    await writeFile(replacementPath, newBytes);
    try {
      await rename(replacementPath, target);
    } catch (error) {
      // Windows does not replace an existing file with rename() in all runner
      // configurations. Use a two-step path swap while preserving the open
      // descriptor to the original inode.
      if (process.platform !== 'win32' || error.code !== 'EPERM') throw error;
      const displacedPath = target + '.displaced';
      try {
        await rename(target, displacedPath);
        await rename(replacementPath, target);
      } catch (swapError) {
        if (swapError.code === 'EPERM' || swapError.code === 'EBUSY') {
          t.skip(`Windows runner prevents replacing an open snapshot target: ${swapError.code}`);
          return;
        }
        throw swapError;
      } finally {
        await rm(displacedPath, { force: true });
      }
    }
    const outcome = await snapshotPromise;
    if (outcome.error) {
      assert.match(outcome.error.message, /ENOENT|identity changed|changed while being snapshotted|changed during snapshot verification/);
      return;
    }
    const result = outcome.value;
    const oldHash = createHash('sha256').update(oldBytes).digest('hex');
    const newHash = createHash('sha256').update(newBytes).digest('hex');
    assert.ok([oldHash, newHash].includes(result.entries[0].sha256), 'snapshot must contain one complete file version');
  } finally { await f.cleanup(); }
});

test('recovery validates a committed transaction against its persisted result manifest', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'a.txt'), 'stable');
    await writeFile(path.join(f.destination, 'a.txt'), 'stable');
    const base = await createSnapshot(f.destination, { version: 1 });
    const resultManifest = await createSnapshot(f.destination, { version: 1 });
    const historyDir = path.join(f.parent, '.destination.ucs-history');
    const backupRoot = path.join(historyDir, 'v1-committed-fixture');
    const stageRoot = path.join(f.parent, '.ucs-stage-committed-fixture');
    await mkdir(backupRoot, { recursive: true });
    await writeFile(path.join(backupRoot, 'a.txt'), 'stable');
    await mkdir(stageRoot);
    const statePath = path.join(f.parent, '.destination.ucs-state.json');
    await writeFile(statePath, JSON.stringify({
      schemaVersion: 1, version: 1, baseSnapshot: base,
      history: [{ version: 1, previousVersion: 0, backupRoot, maxFileBytes: 10 * 1024 * 1024,
        previousManifest: base, resultManifest }]
    }));
    const journalPath = statePath + '.txn.json';
    await writeFile(journalPath, JSON.stringify({ schemaVersion: 1, backupRoot, stageRoot, phase: 'stage-installed' }));
    const result = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination });
    assert.equal(result.status, 'unchanged');
    await assert.rejects(readFile(journalPath));
  } finally { await f.cleanup(); }
});

test('recovery refuses to clear a committed journal when destination disagrees with state', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'a.txt'), 'expected');
    await writeFile(path.join(f.destination, 'a.txt'), 'tampered');
    const expectedRoot = path.join(f.parent, 'expected');
    await mkdir(expectedRoot);
    await writeFile(path.join(expectedRoot, 'a.txt'), 'expected');
    const base = await createSnapshot(expectedRoot, { version: 1 });
    const historyDir = path.join(f.parent, '.destination.ucs-history');
    const backupRoot = path.join(historyDir, 'v1-mismatch-fixture');
    const stageRoot = path.join(f.parent, '.ucs-stage-mismatch-fixture');
    await mkdir(backupRoot, { recursive: true });
    await mkdir(stageRoot);
    const statePath = path.join(f.parent, '.destination.ucs-state.json');
    await writeFile(statePath, JSON.stringify({
      schemaVersion: 1, version: 1, baseSnapshot: base,
      history: [{ version: 1, previousVersion: 0, backupRoot, maxFileBytes: 10 * 1024 * 1024,
        previousManifest: base, resultManifest: base }]
    }));
    const journalPath = statePath + '.txn.json';
    await writeFile(journalPath, JSON.stringify({ schemaVersion: 1, backupRoot, stageRoot, phase: 'stage-installed' }));
    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination }),
      /does not match persisted state/
    );
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'tampered');
    await readFile(journalPath, 'utf8');
  } finally { await f.cleanup(); }
});


test('filesystem security: manifest never follows file symlinks', async (t) => {
  const f = await fixture();
  try {
    const { symlink } = await import('node:fs/promises');
    const outside = path.join(f.parent, 'outside-secret.txt');
    const linked = path.join(f.source, 'linked-secret.txt');
    await writeFile(outside, 'must-not-enter-snapshot');
    try {
      await symlink(outside, linked, 'file');
    } catch (error) {
      if (['EPERM', 'EACCES', 'ENOTSUP', 'EOPNOTSUPP'].includes(error.code)) {
        t.skip(`symlink creation is unavailable on this runner: ${error.code}`);
        return;
      }
      throw error;
    }
    const { createManifest } = await import('../src/index.js');
    const manifest = await createManifest(f.source);
    assert.deepEqual(manifest.entries, []);
  } finally { await f.cleanup(); }
});

test('filesystem security: synchronization rejects traversal paths in supplied snapshots', () => {
  const valid = { schemaVersion: 1, algorithm: 'sha256', entries: [] };
  const unsafe = { ...valid, entries: [{ path: '../outside.txt', sha256: 'a'.repeat(64), bytes: 1 }] };
  assert.throws(() => planThreeWaySync(valid, unsafe, valid), /Unsafe synchronization path/);
});


test('fault injection: process crashes at every durable transaction phase recover consistently', async (t) => {
  const phases = [
    'journal-initial:temp-synced',
    'journal-prepared',
    'stage-created',
    'staging-file-copied:a.txt',
    'staging-ready',
    'journal-destination-backed-up:temp-synced',
    'destination-backed-up',
    'journal-stage-installed:temp-synced',
    'stage-installed',
    'destination-verified',
    'state:temp-synced',
    'state:renamed',
    'state-committed',
    'journal-cleaned'
  ];
  for (const phase of phases) {
    await t.test(phase, async () => {
      const f = await fixture();
      try {
        const baseRoot = path.join(f.parent, 'base');
        await mkdir(baseRoot);
        await writeFile(path.join(baseRoot, 'a.txt'), 'old-version');
        await writeFile(path.join(f.source, 'a.txt'), 'new-version');
        await writeFile(path.join(f.destination, 'a.txt'), 'old-version');
        const base = await createSnapshot(baseRoot);
        const moduleUrl = new URL('../src/sync.js', import.meta.url).href;
        const childScript = `
          import { syncDirectories } from ${JSON.stringify(moduleUrl)};
          const baseSnapshot = ${JSON.stringify(base)};
          await syncDirectories({
            sourceRoot: ${JSON.stringify(f.source)},
            destinationRoot: ${JSON.stringify(f.destination)},
            baseSnapshot,
            onTransactionPhase: current => {
              if (current === ${JSON.stringify(phase)}) process.exit(86);
            }
          });
          process.exit(87);
        `;
        const child = spawn(process.execPath, ['--input-type=module', '-e', childScript], { stdio: 'ignore' });
        const exit = await new Promise((resolve, reject) => {
          child.once('error', reject);
          child.once('exit', (code, signal) => resolve({ code, signal }));
        });
        assert.equal(exit.code, 86, `child must terminate abruptly at ${phase}; got ${JSON.stringify(exit)}`);

        const committed = ['state:renamed', 'state-committed', 'journal-cleaned'].includes(phase);
        if (committed) {
          const recovered = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination });
          assert.equal(recovered.status, 'unchanged');
          assert.equal(recovered.version, 1);
          assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'new-version');
        } else {
          const recovered = await syncDirectories({
            sourceRoot: baseRoot, destinationRoot: f.destination, baseSnapshot: base
          });
          assert.equal(recovered.status, 'unchanged');
          assert.equal(recovered.version, 0);
          assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'old-version');
        }
        const leftovers = (await readdir(f.parent)).filter(name => name.startsWith('.ucs-stage-'));
        const tempFiles = (await readdir(f.parent)).filter(name => name.endsWith('.tmp'));
        assert.deepEqual(tempFiles, [], 'recovery must remove abandoned atomic-write temporary files');
        assert.deepEqual(leftovers, [], 'recovery must remove every transaction stage directory');
        await assert.rejects(readFile(path.join(f.parent, '.destination.ucs-state.json.txn.json')), { code: 'ENOENT' });
      } finally {
        await f.cleanup();
      }
    });
  }
});


test('filesystem security: Windows recovery accepts case-aliased journal parent paths', async (t) => {
  if (process.platform !== 'win32') {
    t.skip('Windows path alias behavior is only applicable on Windows');
    return;
  }
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'a.txt'), 'old');
    await writeFile(path.join(f.destination, 'a.txt'), 'new');
    const base = await createSnapshot(f.source);
    const historyDir = path.join(f.parent, '.destination.ucs-history');
    const backupRoot = path.join(historyDir, 'v1-case-alias');
    const stageRoot = path.join(f.parent, '.ucs-stage-case-alias');
    await mkdir(backupRoot, { recursive: true });
    await mkdir(stageRoot);
    await writeFile(path.join(backupRoot, 'a.txt'), 'old');
    const previousManifest = await createSnapshot(backupRoot);
    const statePath = path.join(f.parent, '.destination.ucs-state.json');
    const aliasHistory = path.join(path.dirname(f.parent).toUpperCase(), path.basename(f.parent).toUpperCase(), path.basename(historyDir).toUpperCase());
    const aliasParent = path.join(path.dirname(f.parent).toUpperCase(), path.basename(f.parent).toUpperCase());
    await writeFile(statePath + '.txn.json', JSON.stringify({
      schemaVersion: 1,
      backupRoot: path.join(aliasHistory, path.basename(backupRoot)),
      stageRoot: path.join(aliasParent, path.basename(stageRoot)),
      phase: 'destination-backed-up', previousManifest
    }));
    const result = await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base });
    assert.equal(result.status, 'unchanged');
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'old');
  } finally {
    await f.cleanup();
  }
});
