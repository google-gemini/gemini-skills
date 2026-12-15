import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, lstat, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { createSnapshot, syncDirectories, rollbackSync } from '../src/sync.js';

async function fixture() {
  const parent = await mkdtemp(path.join(os.tmpdir(), 'ucs-recovery-hardening-'));
  const source = path.join(parent, 'source');
  const destination = path.join(parent, 'destination');
  await mkdir(source);
  await mkdir(destination);
  const statePath = path.join(parent, '.destination.ucs-state.json');
  return {
    parent, source, destination, statePath,
    journalPath: statePath + '.txn.json',
    cleanup: () => rm(parent, { recursive: true, force: true })
  };
}

test('recovery fails closed and preserves evidence when backup and destination are both missing', async () => {
  const f = await fixture();
  try {
    const history = path.join(f.parent, '.destination.ucs-history');
    const backup = path.join(history, 'v1-missing-backup');
    const stage = path.join(f.parent, '.ucs-stage-missing-backup');
    await mkdir(history);
    await mkdir(stage);
    await rm(f.destination, { recursive: true });
    await writeFile(f.journalPath, JSON.stringify({
      schemaVersion: 1, backupRoot: backup, stageRoot: stage,
      phase: 'destination-backed-up'
    }));

    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination }),
      /backup and destination are both missing/
    );
    await readFile(f.journalPath, 'utf8');
    assert.equal((await lstat(stage)).isDirectory(), true);
    await assert.rejects(lstat(f.destination), { code: 'ENOENT' });
  } finally {
    await f.cleanup();
  }
});

test('recovery fails closed when backup is missing after stage installation', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.destination, 'a.txt'), 'new-but-uncommitted');
    const history = path.join(f.parent, '.destination.ucs-history');
    const backup = path.join(history, 'v1-deleted-backup');
    const stage = path.join(f.parent, '.ucs-stage-deleted-backup');
    await mkdir(history);
    await mkdir(stage);
    await writeFile(f.journalPath, JSON.stringify({
      schemaVersion: 1, backupRoot: backup, stageRoot: stage,
      phase: 'stage-installed'
    }));

    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination }),
      /backup is missing in an ambiguous transaction state/
    );
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'new-but-uncommitted');
    await readFile(f.journalPath, 'utf8');
    assert.equal((await lstat(stage)).isDirectory(), true);
  } finally {
    await f.cleanup();
  }
});

test('pre-backup recovery cleans staging only after verifying the previous manifest', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.destination, 'a.txt'), 'unchanged-old-version');
    await writeFile(path.join(f.source, 'a.txt'), 'unchanged-old-version');
    const previousManifest = await createSnapshot(f.destination);
    const history = path.join(f.parent, '.destination.ucs-history');
    const backup = path.join(history, 'v1-not-yet-created');
    const stage = path.join(f.parent, '.ucs-stage-before-backup');
    await mkdir(history);
    await mkdir(stage);
    await writeFile(f.journalPath, JSON.stringify({
      schemaVersion: 1, backupRoot: backup, stageRoot: stage,
      phase: 'staging', previousManifest
    }));

    const result = await syncDirectories({
      sourceRoot: f.source, destinationRoot: f.destination,
      baseSnapshot: previousManifest
    });
    assert.equal(result.status, 'unchanged');
    await assert.rejects(lstat(f.journalPath), { code: 'ENOENT' });
    await assert.rejects(lstat(stage), { code: 'ENOENT' });
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'unchanged-old-version');
  } finally {
    await f.cleanup();
  }
});

test('pre-backup recovery refuses to clean staging if destination no longer matches journal manifest', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.destination, 'a.txt'), 'tampered');
    await writeFile(path.join(f.source, 'a.txt'), 'tampered');
    const expectedRoot = path.join(f.parent, 'expected');
    await mkdir(expectedRoot);
    await writeFile(path.join(expectedRoot, 'a.txt'), 'expected-old-version');
    const previousManifest = await createSnapshot(expectedRoot);
    const history = path.join(f.parent, '.destination.ucs-history');
    const backup = path.join(history, 'v1-missing');
    const stage = path.join(f.parent, '.ucs-stage-mismatch');
    await mkdir(history);
    await mkdir(stage);
    await writeFile(f.journalPath, JSON.stringify({
      schemaVersion: 1, backupRoot: backup, stageRoot: stage,
      phase: 'staging', previousManifest
    }));

    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: previousManifest }),
      /destination differs from the previous manifest/
    );
    await readFile(f.journalPath, 'utf8');
    assert.equal((await lstat(stage)).isDirectory(), true);
  } finally {
    await f.cleanup();
  }
});


test('recovery refuses a backup whose contents do not match the journaled previous manifest', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.destination, 'a.txt'), 'uncommitted-new');
    const history = path.join(f.parent, '.destination.ucs-history');
    const backup = path.join(history, 'v1-corrupt-backup');
    const stage = path.join(f.parent, '.ucs-stage-corrupt-backup');
    await mkdir(backup, { recursive: true });
    await mkdir(stage);
    const expectedRoot = path.join(f.parent, 'expected');
    await mkdir(expectedRoot);
    await writeFile(path.join(expectedRoot, 'a.txt'), 'old-good');
    const previousManifest = await createSnapshot(expectedRoot);
    await writeFile(path.join(backup, 'a.txt'), 'corrupted-backup');
    await writeFile(f.journalPath, JSON.stringify({
      schemaVersion: 1, backupRoot: backup, stageRoot: stage,
      phase: 'stage-installed', previousManifest
    }));

    await assert.rejects(
      syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination }),
      /backup does not match the previous manifest/
    );
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'uncommitted-new');
    await readFile(f.journalPath, 'utf8');
    assert.equal((await lstat(backup)).isDirectory(), true);
    assert.equal((await lstat(stage)).isDirectory(), true);
  } finally {
    await f.cleanup();
  }
});

test('rollback refuses a corrupted retained backup without moving the current destination', async () => {
  const f = await fixture();
  try {
    await writeFile(path.join(f.source, 'a.txt'), 'new-version');
    await writeFile(path.join(f.destination, 'a.txt'), 'old-version');
    const base = await createSnapshot(f.destination);
    await syncDirectories({ sourceRoot: f.source, destinationRoot: f.destination, baseSnapshot: base });

    const history = path.join(f.parent, '.destination.ucs-history');
    const backups = await (await import('node:fs/promises')).readdir(history);
    const backup = path.join(history, backups[0]);
    await writeFile(path.join(backup, 'a.txt'), 'tampered-backup');

    await assert.rejects(
      rollbackSync({ destinationRoot: f.destination }),
      /Rollback backup does not match its retained manifest/
    );
    assert.equal(await readFile(path.join(f.destination, 'a.txt'), 'utf8'), 'new-version');
    assert.equal((await lstat(backup)).isDirectory(), true);
  } finally {
    await f.cleanup();
  }
});
