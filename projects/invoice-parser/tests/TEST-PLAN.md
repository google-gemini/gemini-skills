# InvoiceParser Test Plan

Architecture-contract tests validate documents/schema only; they do not test a production parser.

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

Implementation tests still required: parsing/locale/date; Decimal and tax boundaries; evidence mapping; symlink/TOCTOU and oversized input; malformed/encrypted/image-only PDFs; OCR timeout/resource limits; concurrent duplicate intake; nested log redaction/tenant isolation; crash at every stage; provider sandbox integration; cross-platform safe-open behavior.

Executed on commit `5b56209d5921215586ac18ae7594c1003d0f8835`: GitHub Actions run `49889299186` passed all 11 architecture-contract tests on Python 3.12. The two repository security regression workflows also passed on the same head SHA. Scope is architecture-contract validation only; no production parser, PDF/OCR, database, or provider integration tests have run.
