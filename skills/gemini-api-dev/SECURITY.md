# API, tools, and model output — Security Controls

Keep long-lived API keys server-side. Authenticate callers and authorize every requested operation, file, and tool. Validate function-call names and arguments with strict schemas; enforce per-user authorization after model selection and before side effects. Treat prompts, retrieved documents, tool output, and model output as untrusted data. Defend against prompt injection; do not let model text directly invoke shell, filesystem, or privileged APIs. Enforce timeouts, quotas, concurrency, request-size limits, and cost ceilings.

See the repository-level [Security Hardening Baseline](../../SECURITY_HARDENING.md) for shared controls, residual risks, and verification commands.
