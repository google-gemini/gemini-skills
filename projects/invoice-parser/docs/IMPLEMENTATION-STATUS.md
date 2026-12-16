# InvoiceParser implementation status — UCS integration

**Implementation branch:** feature/invoice-parser-ucs-full-2026-12-17  
**Base:** InvoiceParser architecture PR #11 head e1193f1215fac1e7728a96344b2ab1f13dd941a8 (based on main 11a406cf3d9b92f08e6ec2d10b42dfe2b185f965).  
**Status:** core reference implementation and local tests; not production accounting approval.

| Requirement | Implemented component | Test evidence | Status |
|---|---|---|---|
| IP-SEC-01 | Descriptor-relative O_NOFOLLOW intake, fstat, bounded read, hash and same-byte private staging | IT-01–IT-04 | TESTED (POSIX local) |
| IP-ARCH-01 | Injected PdfTextExtractor protocol | PP-01, PP-08 | TESTED (fixture adapter only) |
| IP-EVID-01 | Page-indexed field evidence | PP-01, PP-03 | TESTED (rule parser fixtures) |
| IP-CLASS-01 | Explicit service classifier; conflicts become unknown | PP-02, PP-03 | TESTED |
| IP-DATA-01 | Decimal arithmetic and canonical decimal-string serialization | PP-01, PP-04 | TESTED |
| IP-VAL-01 | Arithmetic requires explicit exclusive-tax policy, currency scale and explicit fees | PP-01, PP-04, PP-10 | TESTED (THB scale 2 fixture only) |
| IP-DUP-01 | Transactional SQLite unique source/business keys; missing keys/store errors are not clear | PP-05, PP-06 | TESTED (local SQLite only) |
| IP-OBS-01 | Allowlisted events exclude invoice text and field values | PP-07, PP-08 | TESTED |
| IP-REV-01 | Unknown, missing, warning, duplicate or failed validation routes to review | PP-02–PP-10 | TESTED |
| IP-SEC-02 | Page/text output bounds are enforced; provider process sandbox is not implemented | LT-01, LT-02 | PARTIAL — sandbox approval required |
| IP-SEC-03 | Provider output validation/adversarial corpus | Partial structural checks only | PARTIAL |
| IP-SEC-05 | Tenant-scoped identity and evidence authorization | Not implemented | BLOCKED — identity/storage architecture required |
| IP-REC-01 | Durable multi-stage job journal and restart recovery | Not implemented | BLOCKED — workflow store required |
| IP-POST-01 | Posting/payment authorization adapter | Deliberately absent | OUT OF SCOPE / DISABLED |

## Verified boundaries

- UCS discovers and inventories the Python source; it does not execute or import it.
- PDF/OCR extraction is an injected adapter. No provider was selected or bundled.
- The rule-based field parser is a demonstrator; it is not a universal layout model.
- SQLite is a local reference duplicate store, not a multi-tenant production database.
- ok means only that configured parsing checks passed. It is not accounting approval.
- No posting, payment, tax filing, ERP, bank, or live provider action is implemented.

## Production acceptance blockers

Provider selection and sandboxing; jurisdiction/tax/rounding policy approval; currency scale registry; tenant identity and authorization; production duplicate/evidence storage; retention/deletion/legal hold; operational monitoring; recovery orchestration; representative redacted invoice corpus; independent accounting and security review.
