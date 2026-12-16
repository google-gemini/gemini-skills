#!/usr/bin/env node
import path from 'node:path';
import { createManifest, hasBlockingFindings, scanSecurity, validateProject, walkFiles, detectLanguage } from './index.js';

const [command, target = '.'] = process.argv.slice(2);
const root = path.resolve(target);
const output = value => process.stdout.write(JSON.stringify(value, null, 2) + '\n');
try {
  if (command === 'detect') output((await walkFiles(root)).map(file => ({ path: file.relativePath, language: detectLanguage(file.relativePath) })));
  else if (command === 'validate') {
    const result = await validateProject(root); output(result); if (!result.ok) process.exitCode = 1;
  } else if (command === 'security') {
    const result = await scanSecurity(root); output(result); if (hasBlockingFindings(result.findings)) process.exitCode = 1;
  } else if (command === 'manifest') output(await createManifest(root));
  else { process.stderr.write('Usage: ucs <detect|validate|security|manifest> <path>\n'); process.exitCode = 2; }
} catch (error) {
  process.stderr.write('UCS error: ' + error.message + '\n');
  process.exitCode = 2;
}