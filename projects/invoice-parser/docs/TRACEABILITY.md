# InvoiceParser Requirement Traceability

**Baseline main:** 11a406cf3d9b92f08e6ec2d10b42dfe2b185f965  
**Current phase:** architecture plus provider-neutral reference core. Implementation status is recorded separately; no requirement is production-accepted.

| Requirement | Requirement | Architecture | Implementation / test | Current status |
|---|---|---|---|---|
| IP-ARCH-01 | Provider-neutral ports/adapters | ARCHITECTURE Components/Interfaces | PdfTextExtractor protocol; fixture adapter tests | TESTED (adapter contract only) |
| IP-DATA-01 | Exact money; no float | DATA-CONTRACTS | Decimal model and decimal-string serialization; PP-01/PP-04 | TESTED |
| IP-EVID-01 | Page evidence per field | DATA-CONTRACTS | page-indexed evidence; PP-01/PP-03 | TESTED (rule parser fixtures) |
| IP-SEC-01 | Race-resistant intake | THREAT-MODEL | descriptor-relative O_NOFOLLOW, fstat, same-descriptor hashing/staging; IT-01–IT-04 | TESTED (POSIX local) |
| IP-SEC-02 | PDF/OCR sandbox | THREAT-MODEL | Provider and sandbox not selected | BLOCKED |
| IP-CLASS-01 | Conflicting markers → unknown | ARCHITECTURE | classifier conflict tests PP-02/PP-03 | TESTED |
| IP-DUP-01 | Idempotent duplicate; outage != clear | DATA-CONTRACTS | local SQLite uniqueness; PP-05/PP-06 | TESTED (local reference store) |
| IP-VAL-01 | Explicit tax/currency/rounding | ARCHITECTURE | explicit exclusive-tax mode and currency scale; PP-01/PP-04/PP-10 | TESTED (fixture policy only) |
| IP-OBS-01 | Privacy-minimized telemetry | DATA-CONTRACTS | allowlisted events; PP-07/PP-08 | TESTED |
| IP-REV-01 | Uncertainty requires review | ARCHITECTURE | fail-closed routing; PP-02–PP-10 | TESTED |
| IP-REC-01 | Crash recovery | ARCHITECTURE | durable stage journal not implemented | BLOCKED |
| IP-POST-01 | Posting/payment separately authorized | ARCHITECTURE | no posting/payment adapter exists | OUT OF SCOPE / DISABLED |

Test IDs, preconditions, procedures and expected results are in tests/TEST-REGISTER.md. Local run output and SHA-256 manifest are in evidence/. GitHub Actions must pass on the implementation branch before the code is considered CI-tested.

Status vocabulary: DESIGNED → IMPLEMENTED → TESTED → REVIEWED → ACCEPTED. Do not advance a status without a commit, test run, evidence reference and authorized reviewer. No human review or production acceptance is implied by local test success.
