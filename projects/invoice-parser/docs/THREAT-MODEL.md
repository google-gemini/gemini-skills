# InvoiceParser Threat Model

## Assets and threats
Assets: PDFs, identities, invoice numbers, amounts, payment details, OCR text, evidence, credentials, duplicate records, reviewer decisions and logs. Threats include malicious PDFs, parser exploits, path races, prompt injection in document text, cross-tenant access, duplicate replay, financial precision errors, provider compromise/outage and unauthorized posting.

| ID | Threat | Required control | Verification |
|---|---|---|---|
| IP-SEC-01 | Symlink/path traversal/TOCTOU | Directory-relative open, O_NOFOLLOW, fstat regular-file check; hash and stage same descriptor | Race and symlink tests |
| IP-SEC-02 | Malformed PDF/decompression bomb | Unprivileged isolated worker; CPU/memory/time/page/pixel limits; patched parser | Malformed corpus/resource tests |
| IP-SEC-03 | Fabricated/malicious OCR output | Treat as untrusted; schema validation and evidence requirement | Adversarial adapter tests |
| IP-SEC-04 | Prompt injection inside invoice | Document content is data, never agent instructions | Hostile-text fixture |
| IP-SEC-05 | Cross-tenant evidence access | AuthN/AuthZ on every object/evidence read | Negative authorization tests |
| IP-SEC-06 | Duplicate/replay/concurrent intake | Transactional idempotency and uniqueness | Concurrent duplicate tests |
| IP-SEC-07 | Precision/tax/rounding error | Decimal-only math; explicit currency/tax policy; review ambiguity | Property/boundary tests |
| IP-SEC-08 | Sensitive data leaks to logs | Allowlist telemetry; redact before persistence | Log/error redaction tests |
| IP-SEC-09 | Provider outage/retry cost | Timeouts, bounded retry, quotas, circuit breaker, dead-letter review | Fault injection |
| IP-SEC-10 | Unauthorized posting/payment | Separate adapter, explicit approval, least privilege, idempotency | Approval/authorization tests |

## Secure intake requirements
1. Authenticate upload and enforce byte limits before parsing.
2. Treat extension as a hint; validate signature and parser-level validity.
3. Open once using descriptor-backed operations; reject symlink components and non-regular files; verify fstat.
4. Hash and stage from that same descriptor into a private non-shared location.
5. Pass verified stream/staged object; never validate a path then reopen it.
6. Fail closed if equivalent safe-open guarantees are unavailable.

## Privacy and residual risk
Encrypt in transit/at rest; restrict evidence to assigned reviewers/auditors; keep secrets in a secret manager; define retention/deletion/legal hold. This phase implements no PDF/OCR provider, database, object store, identity provider, logging pipeline or posting adapter. Controls remain requirements until implemented and tested.
