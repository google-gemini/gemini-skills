import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, symlink, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { detectLanguage, walkFiles, validateProject, scanSecurity, hasBlockingFindings, createManifest, compareManifests } from '../src/index.js';

test('language registry detects common extensions and special files', () => {
  assert.equal(detectLanguage('src/main.TS'), 'typescript');
  assert.equal(detectLanguage('app.py'), 'python');
  assert.equal(detectLanguage('Dockerfile'), 'dockerfile');
  assert.equal(detectLanguage('unknown.zzz'), null);
});

test('walker is deterministic and skips symlinks and generated directories', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ucs-walk-'));
  try {
    await mkdir(path.join(root, 'node_modules'));
    await writeFile(path.join(root, 'b.js'), 'b');
    await writeFile(path.join(root, 'a.js'), 'a');
    await writeFile(path.join(root, 'node_modules', 'hidden.js'), 'x');
    await symlink(path.join(root, 'a.js'), path.join(root, 'link.js'));
    assert.deepEqual((await walkFiles(root)).map(x => x.relativePath), ['a.js', 'b.js']);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('config validation rejects invalid settings', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ucs-config-'));
  try {
    await writeFile(path.join(root, 'ucs.config.json'), JSON.stringify({ version: 99 }));
    assert.equal((await validateProject(root)).ok, false);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('security scanner reports test credential patterns and blocks high severity', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ucs-sec-'));
  try {
    await writeFile(path.join(root, 'sample.js'), 'const token = "ghp_abcdefghijklmnopqrstuvwxyz123456";');
    const result = await scanSecurity(root);
    assert.ok(result.findings.some(x => x.ruleId === 'GITHUB_TOKEN'));
    assert.equal(hasBlockingFindings(result.findings), true);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('manifest detects added, modified and removed paths', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'ucs-manifest-'));
  try {
    await writeFile(path.join(root, 'a.js'), 'one');
    await writeFile(path.join(root, 'old.py'), 'old');
    const before = await createManifest(root);
    await writeFile(path.join(root, 'a.js'), 'two');
    await writeFile(path.join(root, 'new.ts'), 'new');
    await rm(path.join(root, 'old.py'));
    const after = await createManifest(root);
    const statuses = compareManifests(after, before).map(x => x.status).sort();
    assert.deepEqual(statuses, ['added', 'modified', 'removed']);
  } finally { await rm(root, { recursive: true, force: true }); }
});