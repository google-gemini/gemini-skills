# Security hardening baseline for the five Gemini Skills

Status: remediation branch; review required before merge.

## Scope

This baseline covers the five repository skills: gemini-api-cli, gemini-api-dev, gemini-live-api-dev, gemini-omni-flash-api, and genie-4-live-world. It does not audit Google's hosted Gemini infrastructure or guarantee that third-party SDKs and providers are vulnerability-free.

## Common controls

1. Keep long-lived API keys server-side in a secret manager. Never place them in browser bundles, command-line arguments, prompts, batch manifests, source control, or telemetry.
2. Authenticate callers and perform object-level authorization before creating interactions, minting ephemeral tokens, reading files, invoking tools, or spending API quota.
3. Validate every external input against strict schemas and allowlists. Model output and tool arguments are untrusted data; never execute generated shell/code or trust a model-provided resource identifier without authorization.
4. Apply rate limits, concurrency limits, request and upload size limits, timeouts, per-user quotas, and cost ceilings.
5. Redact API keys, bearer tokens, ephemeral tokens, signed URLs, WebSocket query strings, private prompts, and sensitive file paths from logs, traces, crash reports, and support exports.
6. Pin dependencies and installer versions. Verify publisher signatures/checksums where available, review lockfile changes, and run dependency/security checks in CI.
7. Run media processors and other untrusted-input parsers as an unprivileged user in a resource-limited sandbox. Keep FFmpeg and SDK dependencies patched.

## Skill-specific controls

### gemini-api-cli
- Prefer a pinned, reviewed release. Download and inspect the install script before executing it; avoid piping an unreviewed network response directly to a shell.
- Keep credentials in the OS keychain or secret manager. Treat debug/verbose output and shell history as sensitive.

### gemini-api-dev
- Keep API credentials server-side. Authenticate and authorize every tool invocation and validate function arguments with strict schemas.
- Defend against prompt injection by treating retrieved content and model output as data, not privileged instructions.

### gemini-live-api-dev
- Mint short-lived, session-scoped ephemeral tokens only after authentication and authorization.
- Browser WebSocket handshakes may contain ephemeral tokens in URL query strings. Redact complete URLs from proxies, logs, traces, and telemetry; do not persist them.

### gemini-omni-flash-api
- Batch JSON defaults to `assets/` for inputs and `outputs/` for generated files, with path traversal and symlink checks.
- `--allow-external-paths` is a dangerous compatibility escape hatch and must only be used with reviewed, trusted manifests.
- Run FFmpeg in an unprivileged, isolated process with memory, CPU, process, file-size, and time limits.

### genie-4-live-world
- Treat the backend sample as a minimal example, not a production authorization boundary. Add caller authentication, session ownership checks, CSRF protection where applicable, strict CORS, rate limits, and spend quotas.
- Return only interaction-scoped ephemeral tokens; never expose the long-lived API key or log handshake URLs/tokens.
- Always complete or cancel sessions during teardown.

## Remediation notes and residual risk

- Batch path validation uses canonical path resolution and rejects observed symlinks. It is not a complete defense against a hostile local process racing filesystem changes between validation and file open (TOCTOU). For multi-tenant or adversarial local environments, use directory file descriptors/openat with no-follow semantics or run the worker in a private container/namespace.
- The batch output path check is a validation layer; output writing should additionally use exclusive creation or atomic replacement in a directory not writable by other principals.
- Instructional Markdown cannot enforce application authorization, CORS, CSRF, quotas, or token lifetime in a consuming application. Those controls must be implemented and tested by each integration.
- A pull request and regression suite do not constitute production deployment. Merge only after CI passes and an application owner reviews compatibility and operational limits.

## Verification

Run `python -m unittest discover -s skills/gemini-omni-flash-api/tests -v` and `python -m compileall -q skills/gemini-omni-flash-api/scripts`.
