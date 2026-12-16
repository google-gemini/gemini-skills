# InvoiceParser — Architecture Baseline

**Status:** Design only; no production implementation or posting/payment authorization.  
**Baseline:** `main` at `11a406cf3d9b92f08e6ec2d10b42dfe2b185f965`.

InvoiceParser is a proposed accounting-document pipeline: secure PDF intake → native text/OCR extraction → service classification → evidence-backed field parsing → duplicate detection → exact arithmetic validation → human review and redacted observability.

## Scope
- Provider-neutral PDF/OCR ports; no provider selected or integrated.
- Service labels: `ibethsgm`, `iroot_sgm`, `memeebot`, `unknown`.
- Exact monetary arithmetic using Python `Decimal`; JSON/storage boundaries use canonical decimal strings, never float.
- Every extracted field carries confidence and page-level evidence.
- Unknown, ambiguous, incomplete, duplicate-possible, or arithmetic-invalid results fail closed to review.
- Posting, payment, tax filing, ERP and bank integrations are out of scope.

## Seven stages
1. Intake: authenticate, limit bytes/pages, validate PDF signature, securely open once, stage immutable bytes, compute SHA-256.
2. Extraction: sandboxed native PDF/OCR adapters preserve page boundaries and warnings.
3. Classification: conflicting service markers become UNKNOWN with evidence.
4. Parsing: typed values, confidence and evidence; never invent absent values.
5. Duplicate detection: source hash and normalized business keys; unavailable store is `not_run`, not `clear`.
6. Validation: Decimal arithmetic with explicit currency scale, tax inclusion, discounts and rounding policy.
7. Review/observability: human review for uncertainty; allowlisted events without raw invoice values or secrets.

## Design decisions
- Ports/adapters isolate vendors from domain logic.
- Hash and stage the same descriptor-backed bytes; require O_NOFOLLOW and fstat regular-file verification.
- No money value is serialized as binary float.
- Parsing success is not accounting approval.
- Telemetry is allowlisted and redacted before persistence.
- Provider output and document text are untrusted data, never instructions.

## Layout
`contracts/` versioned JSON schemas; `docs/` architecture/data/threat/traceability; `tests/` contract tests and test plan; `evidence/` baseline and hash manifest; `src/` reserved for a separately approved implementation phase.

## Acceptance state
- [x] Repository and original main tree inspected read-only.
- [x] No InvoiceParser path or code-search result found on main.
- [x] Dedicated feature branch created from inspected main.
- [x] Architecture, contract, threat model, test plan and traceability drafted.
- [x] GitHub Actions architecture-contract tests executed (11/11 passed; run 49889299186).
- [ ] Human architecture review.
- [ ] Provider selection and production implementation: pending separate approval.

See [Architecture](docs/ARCHITECTURE.md), [Data Contracts](docs/DATA-CONTRACTS.md), [Threat Model](docs/THREAT-MODEL.md), [Test Plan](tests/TEST-PLAN.md), and [Traceability](docs/TRACEABILITY.md).
