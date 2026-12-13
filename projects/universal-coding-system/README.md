# Universal Coding System (UCS) v0.2.0

UCS is a secure, adapter-oriented toolkit for multi-language source discovery, structural validation, heuristic security scanning, and SHA-256 synchronization planning.

> Scope: this release is not a universal compiler, semantic translator, or remote Git writer. It never executes discovered source code and never pushes, merges, deletes, or overwrites remote files.

## Requirements
- Node.js 20+
- No runtime dependencies

## Quick start
```bash
cd projects/universal-coding-system
npm test
npm run check
node src/cli.js detect .
node src/cli.js validate .
node src/cli.js security .
node src/cli.js manifest .
```

## Modules
- Language registry: extension and special-file identification.
- Secure walker: deterministic traversal, symlink rejection, depth/file limits.
- Validator: validates UCS configuration and project metadata.
- Security scanner: heuristic checks for likely credentials and risky dynamic execution.
- Sync manifest: SHA-256 content inventory and add/modify/remove comparison.
- CLI: `detect`, `validate`, `security`, and `manifest`.

## Security boundaries
- Discovered files are treated as data; no eval, shell, compiler, or plugin execution.
- Symlinks are skipped. Traversal is bounded.
- Manifest output contains metadata and hashes, not source contents.
- Scanner output is heuristic and requires human review; it is not a replacement for dedicated SAST or secret scanning.
- Remote synchronization is intentionally read/planning-only in v0.2.0. Conflicts must be reviewed before any future write-capable sync is enabled.

## GitHub automation
Repository-level workflows live in `.github/workflows/ucs-*.yml`. They run only when UCS paths change (plus manual/scheduled manifest runs), use read-only permissions for CI, and do not expose secrets to pull-request code.

## License
MIT for UCS files in this directory. The repository's existing root license and Gemini Skills remain unchanged.