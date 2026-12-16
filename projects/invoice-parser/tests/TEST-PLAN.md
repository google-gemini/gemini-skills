# InvoiceParser Test Plan

The original architecture-contract suite validates documents and schemas; it does not test a production PDF/OCR provider. It remains separate from the implementation suite.

| Test ID | Requirement | Test | Expected |
|---|---|---|---|
| TP-01 | IP-ARCH-01 | Verify adapters and provider boundary | Ports/adapters documented |
| TP-02 | IP-DATA-01 | Verify money schema | String/null, fixed-scale; no float |
| TP-03 | IP-EVID-01 | Verify evidence schema | One-based page, quote and reason required |
| TP-04 | IP-SEC-01 | Verify safe-open requirements | O_NOFOLLOW, fstat, same descriptor, private stage |
| TP-05 | IP-SEC-02 | Verify sandbox requirements | Unprivileged and bounded resources |
| TP-06 | IP-CLASS-01 | Verify conflict policy | Conflicting labels become unknown |
| TP-07 | IP-DUP-01 | Verify duplicate outage semantics | not_run is not clear |
| TP-08 | IP-VAL-01 | Verify tax/rounding policy | No implicit assumptions |
| TP-09 | IP-OBS-01 | Verify telemetry exclusions | No raw financial values/secrets |
| TP-10 | IP-REV-01 | Verify review boundary | Uncertainty → review; parse OK ≠ posting approval |
| TP-11 | IP-REC-01 | Verify recovery requirement | Persisted stage and verified resume |
| TP-12 | IP-POST-01 | Verify posting boundary | Separate approval and idempotency |

The implemented reference-core suite is registered in tests/TEST-REGISTER.md. It covers secure intake, synthetic page-text parsing, service classification, exact Decimal serialization, explicit tax/currency policy, local SQLite duplicate checks, redacted observability and review routing.

Still required: malformed/encrypted/image-only PDFs; OCR timeout/resource limits and sandbox; representative locale/date/layout corpus; concurrent production duplicate intake; tenant authorization; durable crash recovery; cross-platform safe-open; production evidence retention; independent accounting and security review.

The earlier architecture-contract run 49889299186 passed 11 tests on Python 3.12. That result does not imply provider or production-parser coverage.
