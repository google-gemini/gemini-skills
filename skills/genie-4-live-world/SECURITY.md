# Browser session backend and realtime controls — Security Controls

The backend quickstart is illustrative, not production authorization. Authenticate each caller, check session ownership, bind token issuance to a new authorized interaction, and apply CSRF (when cookie-authenticated), strict CORS, rate limits, quotas, and spend limits. Never expose GEMINI_API_KEY. Return only short-lived interaction-scoped ephemeral tokens. Redact tokens and complete WebSocket/WebRTC handshake URLs from telemetry. Validate prompt length and action payloads, release held controls on blur/disconnect, and always complete/cancel sessions in teardown.

See the repository-level [Security Hardening Baseline](../../SECURITY_HARDENING.md) for shared controls, residual risks, and verification commands.
