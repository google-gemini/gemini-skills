# Live streaming and ephemeral tokens — Security Controls

Mint short-lived session-scoped ephemeral tokens only after authenticating and authorizing the caller. Apply CSRF protection for cookie-authenticated endpoints, strict CORS allowlists, per-user rate limits, quotas, and session ownership checks. Browser WebSocket handshakes may place tokens in URL query strings: redact full URLs/query strings from proxy logs, traces, analytics, crash reports, and support bundles. Never store tokens in localStorage. Validate message types and payload sizes; cancel abandoned sessions.

See the repository-level [Security Hardening Baseline](../../SECURITY_HARDENING.md) for shared controls, residual risks, and verification commands.
