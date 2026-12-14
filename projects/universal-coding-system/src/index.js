import { createHash } from 'node:crypto';
import { lstat, readdir, readFile, open, realpath } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import path from 'node:path';

export const LANGUAGES = Object.freeze({
  javascript: ['.js', '.mjs', '.cjs'],
  typescript: ['.ts', '.tsx', '.mts', '.cts'],
  python: ['.py', '.pyw'],
  go: ['.go'], rust: ['.rs'], java: ['.java'],
  c: ['.c', '.h'], cpp: ['.cc', '.cpp', '.cxx', '.hpp'],
  csharp: ['.cs'], ruby: ['.rb'], php: ['.php'],
  swift: ['.swift'], kotlin: ['.kt', '.kts'], dart: ['.dart'],
  scala: ['.scala'], shell: ['.sh', '.bash'], powershell: ['.ps1'],
  html: ['.html', '.htm'], css: ['.css', '.scss', '.sass'],
  json: ['.json'], yaml: ['.yaml', '.yml'], toml: ['.toml'],
  markdown: ['.md', '.mdx'], sql: ['.sql']
});
const SPECIAL = new Map([['Dockerfile', 'dockerfile'], ['Makefile', 'makefile'], ['Justfile', 'justfile']]);
const IGNORES = new Set(['.git', 'node_modules', 'dist', 'coverage', '.next', 'vendor']);
const RANK = { low: 1, medium: 2, high: 3, critical: 4 };

export function detectLanguage(filePath) {
  const base = path.basename(filePath);
  if (SPECIAL.has(base)) return SPECIAL.get(base);
  const ext = path.extname(base).toLowerCase();
  for (const [language, extensions] of Object.entries(LANGUAGES)) {
    if (extensions.includes(ext)) return language;
  }
  return null;
}

export async function walkFiles(root, { maxDepth = 32, maxFiles = 20000 } = {}) {
  const absoluteRoot = await (await import('node:fs/promises')).realpath(root);
  const files = [];
  async function visit(dir, depth) {
    if (depth > maxDepth) throw new Error('Maximum traversal depth exceeded');
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      if (IGNORES.has(entry.name) || entry.name.startsWith('.ucs-')) continue;
      const full = path.join(dir, entry.name);
      const stat = await lstat(full);
      if (stat.isSymbolicLink()) continue;
      if (stat.isDirectory()) await visit(full, depth + 1);
      else if (stat.isFile()) {
        const resolved = path.resolve(full);
        if (!resolved.startsWith(absoluteRoot + path.sep)) throw new Error('Path escaped traversal root');
        files.push({ absolutePath: full, relativePath: path.relative(absoluteRoot, full).split(path.sep).join('/'), size: stat.size });
        if (files.length > maxFiles) throw new Error('Maximum file count exceeded');
      }
    }
  }
  await visit(absoluteRoot, 0);
  return files;
}

export async function validateProject(root) {
  const files = await walkFiles(root);
  const configPath = path.join(root, 'ucs.config.json');
  let config = {};
  try { config = JSON.parse(await readFile(configPath, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') return { ok: false, errors: ['ucs.config.json is invalid JSON'] };
  }
  const errors = [];
  if (config.version !== undefined && config.version !== 1) errors.push('Unsupported config version');
  if (config.followSymlinks === true) errors.push('Symlink traversal is not supported');
  if (config.maxFileBytes !== undefined && (!Number.isInteger(config.maxFileBytes) || config.maxFileBytes < 1 || config.maxFileBytes > 104857600)) errors.push('maxFileBytes must be between 1 and 104857600');
  if (files.length > 20000) errors.push('Project exceeds file limit');
  return { ok: errors.length === 0, fileCount: files.length, errors };
}

const RULES = [
  { id: 'PRIVATE_KEY', severity: 'critical', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { id: 'AWS_ACCESS_KEY', severity: 'high', re: /\bAKIA[0-9A-Z]{16}\b/g },
  { id: 'GITHUB_TOKEN', severity: 'high', re: /\bgh[pousr]_[A-Za-z0-9]{30,}\b/g },
  { id: 'GENERIC_SECRET', severity: 'medium', re: /(?:api[_-]?key|secret|password|token)\s*[:=]\s*["'][^"'\s]{12,}["']/gi },
  { id: 'DYNAMIC_EVAL', severity: 'medium', re: /\beval\s*\(/g },
  { id: 'PROCESS_EXECUTION', severity: 'medium', re: /\b(?:exec|execSync|spawn)\s*\(/g }
];

export async function scanSecurity(root, { maxFileBytes = 1048576, maxFindings = 1000 } = {}) {
  const files = await walkFiles(root);
  const findings = [];
  for (const file of files) {
    if (file.size > maxFileBytes || /\.(?:png|jpe?g|gif|webp|pdf|zip|gz|woff2?|ttf|mp[34]|sqlite|db)$/i.test(file.relativePath)) continue;
    const source = await readFile(file.absolutePath, 'utf8');
    if (source.includes('\0')) continue;
    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      for (const match of source.matchAll(rule.re)) {
        findings.push({ ruleId: rule.id, severity: rule.severity, path: file.relativePath, line: source.slice(0, match.index).split('\n').length });
        if (findings.length >= maxFindings) return { truncated: true, findings };
      }
    }
  }
  return { truncated: false, findings };
}

export function hasBlockingFindings(findings, threshold = 'high') {
  return findings.some(item => (RANK[item.severity] ?? 0) >= (RANK[threshold] ?? RANK.high));
}

async function readStableManifestFile(root, file, maxFileBytes) {
  const rootReal = await realpath(root);
  const before = await lstat(file.absolutePath, { bigint: true });
  if (!before.isFile() || before.isSymbolicLink()) {
    throw new Error(`Snapshot target is not a regular file: ${file.relativePath}`);
  }
  const resolvedBefore = await realpath(file.absolutePath);
  if (!resolvedBefore.startsWith(rootReal + path.sep)) {
    throw new Error(`Snapshot path escaped root: ${file.relativePath}`);
  }
  if (before.size > BigInt(maxFileBytes)) {
    throw new Error(`File exceeds maxFileBytes: ${file.relativePath}`);
  }

  const noFollow = fsConstants.O_NOFOLLOW ?? 0;
  const handle = await open(file.absolutePath, fsConstants.O_RDONLY | noFollow);
  try {
    const opened = await handle.stat({ bigint: true });
    if (!opened.isFile() || opened.dev !== before.dev || opened.ino !== before.ino) {
      throw new Error(`File identity changed during snapshot: ${file.relativePath}`);
    }
    if (opened.size > BigInt(maxFileBytes)) {
      throw new Error(`File exceeds maxFileBytes: ${file.relativePath}`);
    }
    const bytes = await handle.readFile();
    const after = await handle.stat({ bigint: true });

    // A second descriptor-backed read detects same-inode writes that can race
    // a single read on filesystems with coarse timestamp resolution.
    const verifyHandle = await open(file.absolutePath, fsConstants.O_RDONLY | noFollow);
    let verifyBytes;
    try {
      const verifyBefore = await verifyHandle.stat({ bigint: true });
      if (!verifyBefore.isFile() || verifyBefore.dev !== opened.dev || verifyBefore.ino !== opened.ino) {
        throw new Error(`File identity changed during snapshot verification: ${file.relativePath}`);
      }
      verifyBytes = await verifyHandle.readFile();
      const verifyAfter = await verifyHandle.stat({ bigint: true });
      if (verifyAfter.size !== verifyBefore.size ||
          verifyAfter.mtimeNs !== verifyBefore.mtimeNs ||
          verifyAfter.ctimeNs !== verifyBefore.ctimeNs) {
        throw new Error(`File changed during snapshot verification: ${file.relativePath}`);
      }
    } finally {
      await verifyHandle.close();
    }

    const pathAfter = await lstat(file.absolutePath, { bigint: true });
    const resolvedAfter = await realpath(file.absolutePath);
    if (!pathAfter.isFile() || pathAfter.isSymbolicLink() ||
        resolvedAfter !== resolvedBefore ||
        pathAfter.dev !== opened.dev || pathAfter.ino !== opened.ino ||
        pathAfter.size !== opened.size || pathAfter.mtimeNs !== opened.mtimeNs ||
        pathAfter.ctimeNs !== opened.ctimeNs ||
        after.dev !== opened.dev || after.ino !== opened.ino ||
        after.size !== opened.size || after.mtimeNs !== opened.mtimeNs ||
        after.ctimeNs !== opened.ctimeNs || BigInt(bytes.length) !== opened.size ||
        !bytes.equals(verifyBytes)) {
      throw new Error(`File changed while being snapshotted: ${file.relativePath}`);
    }
    if (bytes.length > maxFileBytes) {
      throw new Error(`File exceeds maxFileBytes: ${file.relativePath}`);
    }
    return bytes;
  } finally {
    await handle.close();
  }
}

export async function createManifest(root, options = {}) {
  const maxFileBytes = options.maxFileBytes ?? 1048576;
  if (!Number.isSafeInteger(maxFileBytes) || maxFileBytes < 1) {
    throw new TypeError('maxFileBytes must be a positive safe integer');
  }
  const rootReal = await realpath(root);
  const files = await walkFiles(root, options);
  const entries = [];
  for (const file of files) {
    const bytes = await readStableManifestFile(rootReal, file, maxFileBytes);
    entries.push({ path: file.relativePath, sha256: createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length, language: detectLanguage(file.relativePath) });
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return { schemaVersion: 1, algorithm: 'sha256', entries };
}

export function compareManifests(current, previous) {
  const a = new Map(current.entries.map(x => [x.path, x]));
  const b = new Map(previous.entries.map(x => [x.path, x]));
  const changes = [];
  for (const [name, entry] of a) {
    const old = b.get(name);
    if (!old) changes.push({ path: name, status: 'added' });
    else if (old.sha256 !== entry.sha256) changes.push({ path: name, status: 'modified' });
  }
  for (const name of b.keys()) if (!a.has(name)) changes.push({ path: name, status: 'removed' });
  return changes.sort((x, y) => x.path.localeCompare(y.path));
}