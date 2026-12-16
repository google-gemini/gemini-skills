# InvoiceParser Requirement Traceability

**Baseline main:** `11a406cf3d9b92f08e6ec2d10b42dfe2b185f965`  
**Current phase:** architecture only. All requirements are DESIGNED, not IMPLEMENTED or TESTED in production.

| Requirement | Requirement | Architecture | Test | Required acceptance evidence |
|---|---|---|---|---|
| IP-ARCH-01 | Provider-neutral ports/adapters | ARCHITECTURE Components/Interfaces | TP-01 | Adapter contract tests/provider approval |
| IP-DATA-01 | Exact money; no float | DATA-CONTRACTS | TP-02 | Decimal/property tests |
| IP-EVID-01 | Page evidence per field | DATA-CONTRACTS | TP-03 | Evidence/source fixture tests |
| IP-SEC-01 | Race-resistant intake | THREAT-MODEL | TP-04 | Symlink/TOCTOU logs |
| IP-SEC-02 | PDF/OCR sandbox | THREAT-MODEL | TP-05 | Resource-limit tests |
| IP-CLASS-01 | Conflicting markers → unknown | ARCHITECTURE | TP-06 | Classifier conflict fixtures |
| IP-DUP-01 | Idempotent duplicate; outage != clear | DATA-CONTRACTS | TP-07 | Concurrent duplicate evidence |
| IP-VAL-01 | Explicit tax/currency/rounding | ARCHITECTURE | TP-08 | Approved policy and Decimal tests |
| IP-OBS-01 | Privacy-minimized telemetry | DATA-CONTRACTS | TP-09 | Redaction tests |
| IP-REV-01 | Uncertainty requires review | ARCHITECTURE | TP-10 | Workflow/reviewer authorization tests |
| IP-REC-01 | Crash recovery | ARCHITECTURE | TP-11 | Fault injection/restart evidence |
| IP-POST-01 | Posting/payment separately authorized | ARCHITECTURE | TP-12 | Negative authorization tests |

Status vocabulary: DESIGNED → IMPLEMENTED → TESTED → REVIEWED → ACCEPTED. Do not advance a status without a commit, test run, evidence reference and authorized reviewer. Tests must identify test ID, requirement ID, preconditions, procedure, expected/actual result, evidence hash, pass/fail/blocked, external action and reviewer approval.
