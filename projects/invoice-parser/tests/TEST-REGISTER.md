# InvoiceParser test register

All tests use synthetic PDF-signature fixtures and fake extractor adapters. No customer invoice or production provider was used.

| Test ID | Requirement ID | Preconditions / procedure | Expected result |
|---|---|---|---|
| IT-01 | IP-SEC-01 | POSIX temp directory; open a synthetic PDF, stage bytes, compare digest and mode | Staged bytes equal hashed bytes; mode 0600 |
| IT-02 | IP-SEC-01 | Supply symlink as PDF input | Intake rejects it |
| IT-03 | IP-SEC-01 | Supply non-PDF bytes with .pdf extension | Signature validation rejects it |
| IT-04 | IP-SEC-01 | Supply file above configured byte limit | Intake rejects it |
| LT-01 | IP-SEC-02 | Adapter returns more pages than configured max_pages | Stable failure page_limit_exceeded |
| LT-02 | IP-SEC-02 | Adapter returns text above configured max_extracted_chars | Stable failure extracted_text_limit_exceeded |
| PP-01 | IP-DATA-01, IP-EVID-01, IP-VAL-01 | Parse valid synthetic page text with explicit tax mode, currency scale and fees | Decimal strings preserved; evidence page recorded; arithmetic passes |
| PP-02 | IP-CLASS-01, IP-REV-01 | Omit recognized service marker | UNKNOWN and needs_review |
| PP-03 | IP-CLASS-01, IP-EVID-01 | Include conflicting service markers | UNKNOWN and needs_review |
| PP-04 | IP-VAL-01 | Supply inconsistent subtotal + tax + fees vs total | Arithmetic mismatch and needs_review |
| PP-05 | IP-DUP-01 | Insert same source/business key twice in SQLite | First clear; second possible_duplicate |
| PP-06 | IP-DUP-01 | Omit duplicate business keys | not_run, never clear |
| PP-07 | IP-OBS-01 | Parse synthetic invoice and inspect event payloads | Supplier, invoice number and amount absent from telemetry |
| PP-08 | IP-SEC-03, IP-REV-01 | Extractor raises exception containing a sensitive path | Stable error code; exception details not leaked |
| PP-09 | IP-REV-01 | Extractor returns warnings | needs_review |
| PP-10 | IP-VAL-01 | Omit approved tax/currency policy or configure incompatible currency scale | not_verifiable and needs_review |

Actual local result: 17 tests passed, 0 failed. Test run and SHA-256 evidence are recorded under evidence/.
