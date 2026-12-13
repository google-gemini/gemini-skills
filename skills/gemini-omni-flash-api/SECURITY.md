# Media processing, batch manifests, and filesystem — Security Controls

Batch manifests are untrusted input. By default, local inputs must live beneath the manifest's assets/ folder and outputs beneath outputs/. Absolute paths, traversal, symlink escapes, malformed jobs, more than 100 jobs, and concurrency outside 1..8 are rejected. --allow-external-paths disables this boundary and is for reviewed trusted manifests only. Run FFmpeg as an unprivileged user in a sandbox with CPU, memory, process, file-size, protocol, and time limits. Keep API keys out of manifests and logs. Do not run multiple jobs writing to the same output path.

See the repository-level [Security Hardening Baseline](../../SECURITY_HARDENING.md) for shared controls, residual risks, and verification commands.
