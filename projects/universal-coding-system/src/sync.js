import { createHash, randomUUID } from 'node:crypto';
import {
  lstat, mkdir, open, readFile, readdir, realpath, rename, rm,
  writeFile
} from 'node:fs/promises';
import path from 'node:path';
import { constants as fsConstants } from 'node:fs';
import { createManifest, walkFiles } from './index.js';

const HASH = /^[a-f0-9]{64}$/;
const DEFAULT_MAX_FILE_BYTES = 10 * 1024 * 1024;
const DEFAULT_HISTORY_LIMIT = 10;

function assertSnapshot(snapshot, label) {
  if (!snapshot || snapshot.schemaVersion !== 1 || snapshot.algorithm !== 'sha256' || !Array.isArray(snapshot.entries)) {
    throw new TypeError(`${label} must be a UCS SHA-256 snapshot`);
  }
  const seen = new Set();
  for (const entry of snapshot.entries) {
    if (!entry || typeof entry.path !== 'string' || !HASH.test(entry.sha256) ||
        !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || seen.has(entry.path)) {
      throw new TypeError(`${label} contains an invalid or duplicate entry`);
    }
    assertSafeRelativePath(entry.path);
    seen.add(entry.path);
  }
}

function assertSafeRelativePath(relativePath) {
  if (typeof relativePath !== 'string' || !relativePath || relativePath.includes('\\') ||
      relativePath.includes('\0') || path.posix.isAbsolute(relativePath)) {
    throw new Error('Unsafe synchronization path');
  }
  const parts = relativePath.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) throw new Error('Unsafe synchronization path');
  return parts;
}

function toMap(snapshot) {
  return new Map(snapshot.entries.map(entry => [entry.path, entry]));
}

export async function createSnapshot(root, { version = 0, maxFileBytes = DEFAULT_MAX_FILE_BYTES } = {}) {
  if (!Number.isSafeInteger(version) || version < 0) throw new TypeError('version must be a non-negative safe integer');
  await assertSizeLimits(root, maxFileBytes);
  const manifest = await createManifest(root, { maxFileBytes });
  return { ...manifest, version, createdAt: new Date().toISOString() };
}

/**
 * Three-way, source-to-destination merge.
 * Only source-side changes are candidates for application. Destination-only edits are preserved.
 * Concurrent divergent edits are conflicts and block the entire transaction.
 */
export function planThreeWaySync(baseSnapshot, sourceSnapshot, destinationSnapshot) {
  assertSnapshot(baseSnapshot, 'baseSnapshot');
  assertSnapshot(sourceSnapshot, 'sourceSnapshot');
  assertSnapshot(destinationSnapshot, 'destinationSnapshot');
  const base = toMap(baseSnapshot);
  const source = toMap(sourceSnapshot);
  const destination = toMap(destinationSnapshot);
  const paths = [...new Set([...base.keys(), ...source.keys(), ...destination.keys()])].sort();
  const operations = [];
  const conflicts = [];
  const destinationOnly = [];
  const converged = [];
  for (const filePath of paths) {
    const b = base.get(filePath)?.sha256 ?? null;
    const s = source.get(filePath)?.sha256 ?? null;
    const d = destination.get(filePath)?.sha256 ?? null;
    const sourceChanged = s !== b;
    const destinationChanged = d !== b;
    if (!sourceChanged && !destinationChanged) continue;
    if (sourceChanged && destinationChanged) {
      if (s === d) converged.push(filePath);
      else conflicts.push({ path: filePath, base: b, source: s, destination: d, reason: 'both-sides-changed' });
    } else if (sourceChanged) {
      operations.push({ path: filePath, action: s === null ? 'delete' : 'write', sha256: s });
    } else {
      destinationOnly.push(filePath);
    }
  }
  return { operations, conflicts, destinationOnly, converged };
}

async function stableRead(root, relativePath) {
  const parts = assertSafeRelativePath(relativePath);
  let current = root;
  for (const part of parts) {
    current = path.join(current, part);
    const info = await lstat(current);
    if (info.isSymbolicLink()) throw new Error(`Symlink encountered during sync: ${relativePath}`);
  }
  const before = await lstat(current);
  if (!before.isFile()) throw new Error(`Non-regular file encountered during sync: ${relativePath}`);
  const noFollow = fsConstants.O_NOFOLLOW ?? 0;
  const handle = await open(current, fsConstants.O_RDONLY | noFollow);
  try {
    const opened = await handle.stat();
    if (!opened.isFile() || opened.dev !== before.dev || opened.ino !== before.ino) {
      throw new Error(`File identity changed during sync: ${relativePath}`);
    }
    const bytes = await handle.readFile();
    const after = await handle.stat();
    if (after.size !== opened.size || after.mtimeMs !== opened.mtimeMs || bytes.length !== opened.size) {
      throw new Error(`File changed while being read: ${relativePath}`);
    }
    return { bytes, mode: opened.mode & 0o777 };
  } finally {
    await handle.close();
  }
}

async function assertSizeLimits(root, maxFileBytes) {
  const files = await walkFiles(root);
  for (const file of files) {
    if (file.size > maxFileBytes) throw new Error(`File exceeds maxFileBytes: ${file.relativePath}`);
  }
}

async function writeStagedFile(stageRoot, relativePath, bytes, mode = 0o600) {
  const parts = assertSafeRelativePath(relativePath);
  const destination = path.join(stageRoot, ...parts);
  const resolved = path.resolve(destination);
  if (!resolved.startsWith(path.resolve(stageRoot) + path.sep)) throw new Error('Staging path escaped root');
  await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
  await writeFile(destination, bytes, { flag: 'wx', mode: mode & 0o777 });
}

async function copyTree(sourceRoot, stageRoot, maxFileBytes, onFileCopied) {
  const files = await walkFiles(sourceRoot);
  for (const file of files) {
    if (file.size > maxFileBytes) throw new Error(`File exceeds maxFileBytes: ${file.relativePath}`);
    const { bytes, mode } = await stableRead(sourceRoot, file.relativePath);
    await writeStagedFile(stageRoot, file.relativePath, bytes, mode);
    if (onFileCopied) await onFileCopied(file.relativePath);
  }
}

async function atomicWriteJson(filePath, value, { label, onPhase } = {}) {
  const parent = path.dirname(filePath);
  const temp = path.join(parent, `${path.basename(filePath)}.${randomUUID()}.tmp`);
  const handle = await open(temp, 'wx', 0o600);
  try {
    await handle.writeFile(JSON.stringify(value, null, 2) + '\n', 'utf8');
    await handle.sync();
  } finally {
    await handle.close();
  }
  if (onPhase && label) await onPhase(`${label}:temp-synced`);
  try {
    await rename(temp, filePath);
    if (onPhase && label) await onPhase(`${label}:renamed`);
  } catch (error) {
    await rm(temp, { force: true });
    throw error;
  }
}

async function cleanupAtomicTemps(stateFile) {
  const parent = path.dirname(stateFile);
  const prefixes = [path.basename(stateFile) + '.', path.basename(stateFile + '.txn.json') + '.'];
  for (const name of await readdir(parent)) {
    if (!name.endsWith('.tmp') || !prefixes.some(prefix => name.startsWith(prefix))) continue;
    const candidate = path.join(parent, name);
    const info = await lstat(candidate);
    if (info.isFile() || info.isSymbolicLink()) await rm(candidate, { force: true });
  }
}

async function readState(statePath) {
  try {
    const info = await lstat(statePath);
    if (info.isSymbolicLink() || !info.isFile()) throw new Error('Sync state must be a regular non-symlink file');
    const state = JSON.parse(await readFile(statePath, 'utf8'));
    if (state.schemaVersion !== 1 || !Number.isSafeInteger(state.version) || !Array.isArray(state.history)) {
      throw new Error('Invalid UCS sync state');
    }
    if (state.baseSnapshot) assertSnapshot(state.baseSnapshot, 'stored baseSnapshot');
    return state;
  } catch (error) {
    if (error.code === 'ENOENT') return { schemaVersion: 1, version: 0, baseSnapshot: null, history: [] };
    throw error;
  }
}

function sameManifest(a, b) {
  const left = toMap(a);
  const right = toMap(b);
  if (left.size !== right.size) return false;
  for (const [name, entry] of left) {
    const other = right.get(name);
    if (!other || other.sha256 !== entry.sha256 || other.bytes !== entry.bytes) return false;
  }
  return true;
}

function resolveStatePath(destinationRoot, requested) {
  const parent = path.dirname(destinationRoot);
  const result = path.resolve(requested ?? path.join(parent, `.${path.basename(destinationRoot)}.ucs-state.json`));
  if (path.dirname(result) !== parent) throw new Error('statePath must be a sibling of destinationRoot');
  return result;
}

async function assertRoots(sourceRoot, destinationRoot) {
  const sourceInput = path.resolve(sourceRoot);
  const destinationInput = path.resolve(destinationRoot);
  const sourceInputStat = await lstat(sourceInput);
  let destinationInputStat = null;
  try { destinationInputStat = await lstat(destinationInput); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (sourceInputStat.isSymbolicLink() || destinationInputStat?.isSymbolicLink()) {
    throw new Error('Sync roots must not be symlinks');
  }
  const source = await realpath(sourceInput);
  const destinationParent = await realpath(path.dirname(destinationInput));
  const destination = destinationInputStat
    ? await realpath(destinationInput)
    : path.join(destinationParent, path.basename(destinationInput));
  if (source === destination || source.startsWith(destination + path.sep) || destination.startsWith(source + path.sep)) {
    throw new Error('Source and destination roots must be distinct and non-overlapping');
  }
  const sourceStat = await lstat(source);
  if (!sourceStat.isDirectory() || (destinationInputStat && !destinationInputStat.isDirectory())) {
    throw new Error('Sync roots must be directories');
  }
  return { source, destination, destinationMissing: !destinationInputStat };
}


async function recoverInterruptedSync(destinationRoot, stateFile, state) {
  const journalPath = stateFile + '.txn.json';
  let journal;
  try {
    const info = await lstat(journalPath);
    if (info.isSymbolicLink() || !info.isFile()) throw new Error('Sync transaction journal is not a regular file');
    journal = JSON.parse(await readFile(journalPath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return;
    throw error;
  }
  if (journal.schemaVersion !== 1 || typeof journal.backupRoot !== 'string' || typeof journal.stageRoot !== 'string') {
    throw new Error('Invalid interrupted sync journal; manual recovery is required');
  }
  const parent = path.dirname(destinationRoot);
  const historyDir = path.join(parent, `.${path.basename(destinationRoot)}.ucs-history`);
  const backup = path.resolve(journal.backupRoot);
  const stage = path.resolve(journal.stageRoot);
  // Windows temporary paths may contain 8.3 aliases (for example RUNNER~1).
  // Resolve existing parent directories before comparing journal boundaries.
  const [backupParentReal, historyReal, stageParentReal, parentReal] = await Promise.all([
    realpath(path.dirname(backup)), realpath(historyDir),
    realpath(path.dirname(stage)), realpath(parent)
  ]);
  const samePath = (left, right) => {
    const a = path.normalize(left);
    const b = path.normalize(right);
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
  };
  if (!samePath(backupParentReal, historyReal) || !path.basename(backup).startsWith('v') ||
      !samePath(stageParentReal, parentReal) || !path.basename(stage).startsWith('.ucs-stage-')) {
    throw new Error('Interrupted sync journal paths failed validation');
  }
  const committedRecord = state.history.find(item => item.backupRoot === backup);
  if (committedRecord) {
    assertSnapshot(committedRecord.resultManifest, 'committed resultManifest');
    assertSnapshot(committedRecord.previousManifest, 'committed previousManifest');
    const [actual, retainedBackup] = await Promise.all([
      createManifest(destinationRoot, { maxFileBytes: committedRecord.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES }),
      createManifest(backup, { maxFileBytes: committedRecord.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES })
    ]);
    if (!sameManifest(committedRecord.resultManifest, actual)) {
      throw new Error('Committed transaction destination does not match persisted state; manual recovery is required');
    }
    if (!sameManifest(committedRecord.previousManifest, retainedBackup)) {
      throw new Error('Committed transaction backup does not match persisted history; manual recovery is required');
    }
  } else {
    let backupInfo = null;
    try {
      backupInfo = await lstat(backup);
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }

    if (backupInfo) {
      if (backupInfo.isSymbolicLink() || !backupInfo.isDirectory()) {
        throw new Error('Interrupted sync backup is not a regular directory; manual recovery is required');
      }
      if (!journal.previousManifest) {
        throw new Error('Interrupted sync journal has no previous manifest; backup cannot be trusted');
      }
      assertSnapshot(journal.previousManifest, 'journal previousManifest');
      const backupManifest = await createManifest(backup, {
        maxFileBytes: journal.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES
      });
      if (!sameManifest(journal.previousManifest, backupManifest)) {
        throw new Error('Interrupted sync backup does not match the previous manifest; manual recovery is required');
      }
      const failed = path.join(parent, `.ucs-recovery-failed-${randomUUID()}`);
      let destinationDisplaced = false;
      try {
        const destinationInfo = await lstat(destinationRoot);
        if (destinationInfo.isSymbolicLink() || !destinationInfo.isDirectory()) {
          throw new Error('Interrupted sync destination is not a regular directory; manual recovery is required');
        }
        await rename(destinationRoot, failed);
        destinationDisplaced = true;
      } catch (error) {
        if (error.code !== 'ENOENT') throw error;
      }
      try {
        await rename(backup, destinationRoot);
      } catch (restoreError) {
        if (destinationDisplaced) {
          try { await rename(failed, destinationRoot); }
          catch (preserveError) {
            throw new Error('Backup restoration failed and the displaced destination could not be restored', {
              cause: new AggregateError([restoreError, preserveError])
            });
          }
        }
        throw restoreError;
      }
      if (destinationDisplaced) await rm(failed, { recursive: true, force: true });
    } else {
      // A missing backup is safe to clean only before the destination has been
      // moved, and only when the old destination still matches the journaled
      // pre-transaction manifest. All later/ambiguous states require manual
      // intervention; never discard the only recovery record.
      let destinationInfo;
      try {
        destinationInfo = await lstat(destinationRoot);
      } catch (error) {
        if (error.code === 'ENOENT') {
          throw new Error('Interrupted sync backup and destination are both missing; manual recovery is required', { cause: error });
        }
        throw error;
      }
      const preBackupPhases = new Set(['staging', 'stage-verified']);
      if (!preBackupPhases.has(journal.phase) || !journal.previousManifest) {
        throw new Error('Interrupted sync backup is missing in an ambiguous transaction state; manual recovery is required');
      }
      assertSnapshot(journal.previousManifest, 'journal previousManifest');
      if (destinationInfo.isSymbolicLink() || !destinationInfo.isDirectory()) {
        throw new Error('Interrupted sync destination cannot be safely verified; manual recovery is required');
      }
      const actual = await createManifest(destinationRoot, {
        maxFileBytes: journal.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES
      });
      if (!sameManifest(journal.previousManifest, actual)) {
        throw new Error('Interrupted sync backup is missing and destination differs from the previous manifest; manual recovery is required');
      }
    }
  }
  await rm(stage, { recursive: true, force: true });
  await rm(journalPath, { force: true });
}

async function syncDirectoriesUnlocked({
  sourceRoot, destinationRoot, baseSnapshot, statePath,
  maxFileBytes = DEFAULT_MAX_FILE_BYTES, historyLimit = DEFAULT_HISTORY_LIMIT,
  onTransactionPhase
}) {
  if (onTransactionPhase !== undefined && typeof onTransactionPhase !== 'function') {
    throw new TypeError('onTransactionPhase must be a function');
  }
  const checkpoint = async phase => { if (onTransactionPhase) await onTransactionPhase(phase); };
  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1 ||
      !Number.isSafeInteger(historyLimit) || historyLimit < 1 || historyLimit > 100) {
    throw new TypeError('Invalid sync limits');
  }
  const roots = await assertRoots(sourceRoot, destinationRoot);
  const stateFile = resolveStatePath(roots.destination, statePath);
  const state = await readState(stateFile);
  await recoverInterruptedSync(roots.destination, stateFile, state);
  await cleanupAtomicTemps(stateFile);
  const recoveredDestination = await lstat(roots.destination);
  if (!recoveredDestination.isDirectory() || recoveredDestination.isSymbolicLink()) {
    throw new Error('Destination root was not restored as a regular directory during recovery');
  }
  if (baseSnapshot && state.baseSnapshot && baseSnapshot.version !== state.version) {
    throw new Error('Explicit baseSnapshot version does not match the persisted synchronization version');
  }
  const base = baseSnapshot ?? state.baseSnapshot;
  if (!base) throw new Error('A trusted baseSnapshot is required for the first three-way sync');
  assertSnapshot(base, 'baseSnapshot');
  await Promise.all([assertSizeLimits(roots.source, maxFileBytes), assertSizeLimits(roots.destination, maxFileBytes)]);
  const [sourceSnapshot, destinationSnapshot] = await Promise.all([
    createSnapshot(roots.source, { maxFileBytes, version: state.version }),
    createSnapshot(roots.destination, { maxFileBytes, version: state.version })
  ]);
  const plan = planThreeWaySync(base, sourceSnapshot, destinationSnapshot);
  if (plan.conflicts.length) return { status: 'conflict', version: state.version, ...plan, applied: false };
  const sourceChanged = !sameManifest(base, sourceSnapshot);
  if (!plan.operations.length) {
    if (sourceChanged) {
      state.version += 1;
      state.baseSnapshot = { ...sourceSnapshot, version: state.version };
      state.updatedAt = new Date().toISOString();
      await atomicWriteJson(stateFile, state);
    }
    return { status: sourceChanged ? 'synchronized' : 'unchanged', version: state.version, ...plan, applied: false, verified: true };
  }

  const parent = path.dirname(roots.destination);
  const stageRoot = path.join(parent, `.ucs-stage-${randomUUID()}`);
  const historyDir = path.join(parent, `.${path.basename(roots.destination)}.ucs-history`);
  const backupRoot = path.join(historyDir, `v${state.version + 1}-${randomUUID()}`);
  const journalPath = stateFile + '.txn.json';
  let destinationMoved = false;
  let stageInstalled = false;
  let stateCommitted = false;
  const cleanupWarnings = [];
  try {
    await mkdir(historyDir, { recursive: true, mode: 0o700 });
    // Write the recovery record before creating or populating the stage directory.
    // A process crash at any subsequent point leaves enough information to clean up.
    await atomicWriteJson(journalPath, {
      schemaVersion: 1, backupRoot, stageRoot, phase: 'staging',
      previousManifest: destinationSnapshot, maxFileBytes,
      createdAt: new Date().toISOString()
    }, { label: 'journal-initial', onPhase: checkpoint });
    await checkpoint('journal-prepared');
    await mkdir(stageRoot, { mode: 0o700 });
    await checkpoint('stage-created');
    await copyTree(roots.destination, stageRoot, maxFileBytes, relativePath => checkpoint(`staging-file-copied:${relativePath}`));
    const sourceEntries = toMap(sourceSnapshot);
    for (const operation of plan.operations) {
      const stagedPath = path.join(stageRoot, ...assertSafeRelativePath(operation.path));
      if (operation.action === 'delete') {
        await rm(stagedPath, { force: true });
      } else {
        const { bytes, mode } = await stableRead(roots.source, operation.path);
        const digest = createHash('sha256').update(bytes).digest('hex');
        if (digest !== operation.sha256 || digest !== sourceEntries.get(operation.path)?.sha256) {
          throw new Error(`Source changed after planning: ${operation.path}`);
        }
        await rm(stagedPath, { force: true });
        await writeStagedFile(stageRoot, operation.path, bytes, mode);
      }
      await checkpoint(`operation-staged:${operation.path}`);
    }
    const expectedEntries = new Map(destinationSnapshot.entries.map(entry => [entry.path, entry]));
    for (const operation of plan.operations) {
      if (operation.action === 'delete') expectedEntries.delete(operation.path);
      else expectedEntries.set(operation.path, sourceEntries.get(operation.path));
    }
    const expected = { schemaVersion: 1, algorithm: 'sha256', entries: [...expectedEntries.values()].sort((a, b) => a.path.localeCompare(b.path)) };
    const stagedManifest = await createManifest(stageRoot, { maxFileBytes });
    if (!sameManifest(expected, stagedManifest)) throw new Error('Staging verification failed; destination was not changed');
    await atomicWriteJson(journalPath, { schemaVersion: 1, backupRoot, stageRoot, phase: 'stage-verified', previousManifest: destinationSnapshot, maxFileBytes }, { label: 'journal-stage-verified', onPhase: checkpoint });
    await checkpoint('staging-ready');
    await rename(roots.destination, backupRoot);
    destinationMoved = true;
    await atomicWriteJson(journalPath, { schemaVersion: 1, backupRoot, stageRoot, phase: 'destination-backed-up', previousManifest: destinationSnapshot, maxFileBytes }, { label: 'journal-destination-backed-up', onPhase: checkpoint });
    await checkpoint('destination-backed-up');
    await rename(stageRoot, roots.destination);
    stageInstalled = true;
    await atomicWriteJson(journalPath, { schemaVersion: 1, backupRoot, stageRoot, phase: 'stage-installed', previousManifest: destinationSnapshot, maxFileBytes }, { label: 'journal-stage-installed', onPhase: checkpoint });
    await checkpoint('stage-installed');
    const verifiedManifest = await createManifest(roots.destination, { maxFileBytes });
    if (!sameManifest(expected, verifiedManifest)) throw new Error('Post-sync verification failed');
    await checkpoint('destination-verified');

    const nextVersion = state.version + 1;
    state.history.push({
      version: nextVersion, previousVersion: state.version, backupRoot, maxFileBytes,
      previousManifest: destinationSnapshot, resultManifest: verifiedManifest,
      createdAt: new Date().toISOString()
    });
    const expiredBackups = [];
    while (state.history.length > historyLimit) expiredBackups.push(state.history.shift().backupRoot);
    state.version = nextVersion;
    state.baseSnapshot = { ...sourceSnapshot, version: nextVersion };
    state.updatedAt = new Date().toISOString();
    await atomicWriteJson(stateFile, state, { label: 'state', onPhase: checkpoint });
    stateCommitted = true;
    await checkpoint('state-committed');

    // State persistence is the commit point. Cleanup failures must never roll back
    // a destination whose new version is already durably recorded.
    for (const expiredBackup of expiredBackups) {
      try { await rm(expiredBackup, { recursive: true, force: true }); }
      catch (cleanupError) { cleanupWarnings.push({ path: expiredBackup, message: cleanupError.message }); }
    }
    try { await rm(journalPath, { force: true }); }
    catch (cleanupError) { cleanupWarnings.push({ path: journalPath, message: cleanupError.message }); }
    await checkpoint('journal-cleaned');
    return {
      status: 'synchronized', version: state.version, ...plan,
      applied: true, verified: true, cleanupWarnings
    };
  } catch (error) {
    if (stateCommitted) {
      // Defensive guard: no post-commit error may restore the previous directory.
      throw new Error(`Sync committed as version ${state.version}, but a post-commit operation failed: ${error.message}`, { cause: error });
    }
    if (stageInstalled) {
      const failedRoot = path.join(parent, `.ucs-failed-${randomUUID()}`);
      await rename(roots.destination, failedRoot);
      try {
        if (destinationMoved) await rename(backupRoot, roots.destination);
      } catch (restoreError) {
        try { await rename(failedRoot, roots.destination); }
        catch (preserveError) {
          throw new AggregateError([error, restoreError, preserveError],
            'Sync rollback failed; the displaced destination and transaction journal must be preserved for manual recovery');
        }
        throw new AggregateError([error, restoreError],
          'Sync backup restoration failed; the displaced destination was restored and the transaction journal was preserved');
      }
      await rm(failedRoot, { recursive: true, force: true });
    } else if (destinationMoved) {
      await rename(backupRoot, roots.destination);
    }
    await rm(journalPath, { force: true });
    throw error;
  } finally {
    try { await rm(stageRoot, { recursive: true, force: true }); }
    catch (cleanupError) {
      if (!stateCommitted) throw cleanupError;
    }
  }
}

async function withSyncLock(destinationRoot, statePath, operation) {
  const destination = path.resolve(destinationRoot);
  const stateFile = resolveStatePath(destination, statePath);
  const lockPath = stateFile + '.lock';
  const token = randomUUID();
  let lock;
  try {
    lock = await open(lockPath, 'wx', 0o600);
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    // A hard process exit skips finally and leaves the lock file behind.
    // Reclaim only a well-formed lock whose owning PID is definitely gone.
    let observed;
    let owner;
    try {
      observed = await lstat(lockPath);
      if (observed.isSymbolicLink() || !observed.isFile()) throw new Error('Sync lock is not a regular file');
      const lockReader = await open(lockPath, fsConstants.O_RDONLY | (fsConstants.O_NOFOLLOW ?? 0));
      try {
        const opened = await lockReader.stat();
        if (!opened.isFile() || opened.dev !== observed.dev || opened.ino !== observed.ino) {
          throw new Error('Sync lock identity changed during inspection');
        }
        owner = JSON.parse(await lockReader.readFile('utf8'));
      } finally {
        await lockReader.close();
      }
    } catch (readError) {
      throw new Error('Another UCS synchronization transaction is active; lock is held or requires manual inspection', { cause: readError });
    }
    if (!Number.isSafeInteger(owner.pid) || owner.pid < 1) {
      throw new Error('Another UCS synchronization transaction is active; lock owner is invalid');
    }
    let ownerAlive = true;
    try { process.kill(owner.pid, 0); }
    catch (probeError) {
      if (probeError.code === 'ESRCH') ownerAlive = false;
      else if (probeError.code !== 'EPERM') throw probeError;
    }
    if (ownerAlive) throw new Error('Another UCS synchronization transaction is active; lock is held');
    const current = await lstat(lockPath);
    if (current.isSymbolicLink() || current.dev !== observed.dev || current.ino !== observed.ino ||
        current.size !== observed.size || current.mtimeMs !== observed.mtimeMs) {
      throw new Error('Sync lock changed during stale-lock validation; retry synchronization');
    }
    await rm(lockPath);
    try {
      lock = await open(lockPath, 'wx', 0o600);
    } catch (retryError) {
      if (retryError.code === 'EEXIST') throw new Error('Another UCS synchronization transaction acquired the lock');
      throw retryError;
    }
  }
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid, token, createdAt: new Date().toISOString() }));
    await lock.sync();
    return await operation();
  } finally {
    await lock.close();
    try {
      const owner = JSON.parse(await readFile(lockPath, 'utf8'));
      if (owner.token === token) await rm(lockPath, { force: true });
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') throw cleanupError;
    }
  }
}

export async function syncDirectories(options) {
  return withSyncLock(options.destinationRoot, options.statePath, () => syncDirectoriesUnlocked(options));
}

/** Restore the most recent retained pre-sync destination snapshot. */
async function rollbackSyncUnlocked({ destinationRoot, statePath } = {}) {
  const destination = await realpath(destinationRoot);
  const stateFile = resolveStatePath(destination, statePath);
  const state = await readState(stateFile);
  const latest = state.history.at(-1);
  if (!latest) throw new Error('No retained UCS sync version is available to roll back');
  const parent = path.dirname(destination);
  const historyDir = path.join(parent, `.${path.basename(destination)}.ucs-history`);
  const backup = path.resolve(latest.backupRoot);
  if (path.dirname(backup) !== historyDir || !path.basename(backup).startsWith('v')) {
    throw new Error('Rollback backup path failed validation');
  }
  assertSnapshot(latest.previousManifest, 'rollback previousManifest');
  const backupInfo = await lstat(backup);
  if (backupInfo.isSymbolicLink() || !backupInfo.isDirectory()) {
    throw new Error('Rollback backup is not a regular directory; current destination was not changed');
  }
  const backupManifest = await createManifest(backup, {
    maxFileBytes: latest.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES
  });
  if (!sameManifest(latest.previousManifest, backupManifest)) {
    throw new Error('Rollback backup does not match its retained manifest; current destination was not changed');
  }
  const temporary = path.join(parent, `.ucs-rollback-current-${randomUUID()}`);
  await rename(destination, temporary);
  let backupInstalled = false;
  try {
    await rename(backup, destination);
    backupInstalled = true;
    const restored = await createManifest(destination, { maxFileBytes: latest.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES });
    if (!sameManifest(latest.previousManifest, restored)) throw new Error('Rollback verification failed');
    state.history.pop();
    state.version += 1;
    state.baseSnapshot = { ...restored, version: state.version, createdAt: new Date().toISOString() };
    state.updatedAt = new Date().toISOString();
    await atomicWriteJson(stateFile, state);
    await rm(temporary, { recursive: true, force: true });
    return { status: 'rolled-back', version: state.version, verified: true };
  } catch (error) {
    const failed = path.join(parent, `.ucs-rollback-failed-${randomUUID()}`);
    try {
      if (backupInstalled) await rename(destination, failed);
      await rename(temporary, destination);
      if (backupInstalled) await rename(failed, backup);
    } catch (restoreError) {
      throw new AggregateError([error, restoreError], 'Rollback failed and automatic restoration also failed; preserve all remaining recovery artifacts');
    }
    throw error;
  }
}

export async function rollbackSync(options = {}) {
  return withSyncLock(options.destinationRoot, options.statePath, () => rollbackSyncUnlocked(options));
}
