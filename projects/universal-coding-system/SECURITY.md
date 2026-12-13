# UCS Security Policy

## Supported security controls
- Bounded filesystem traversal; symlinks are skipped.
- Configuration validation and safe defaults.
- Heuristic secret and risky-code pattern scanning.
- SHA-256 manifests without source contents.
- CI runs with least-privilege permissions.

## Limitations
Pattern scanning can produce false positives and false negatives. It is not a complete SAST, dependency audit, malware detector, or sandbox. Do not treat a clean scan as proof of safety.

UCS v0.2.0 does not execute user source or configured compiler commands and does not write to remote repositories. Any future remote write feature must require explicit opt-in, dry-run, optimistic concurrency checks, conflict reporting, and an auditable approval step.

Report suspected vulnerabilities privately to the repository maintainers. Do not publish exploitable details before a fix is available.