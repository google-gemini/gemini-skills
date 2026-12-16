# InvoiceParser Data Contracts

- Version all API/storage contracts; reject unsupported major versions.
- Use Python Decimal internally; use canonical decimal strings plus ISO currency at boundaries. Never serialize money as float.
- The baseline schema uses two decimal places as a placeholder; currency-specific scales require an approved policy before implementation.
- Use UTC RFC 3339 timestamps and one-based page numbers.
- Extracted fields contain raw (bounded or null), normalized, confidence 0–1 and evidence[].
- Evidence contains page, bounded quote and reason. No evidence means no automatic OK.
- Service labels: ibethsgm, iroot_sgm, memeebot, unknown. Multiple distinct markers resolve to unknown.
- Duplicate states: clear, possible_duplicate, not_run. Store outage is not_run, never clear.
- Telemetry is allowlisted: correlation ID, stage, status, duration, provider version, page count, stable error code and opaque evidence reference. Exclude full text, invoice values, bank/card data, tokens, keys and unrestricted paths.
- Structural schema is in [invoice.schema.json](../contracts/invoice.schema.json); business/tax/provider rules remain application responsibilities.
