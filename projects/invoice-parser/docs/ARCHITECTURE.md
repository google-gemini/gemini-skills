# InvoiceParser System Architecture

## Trust boundaries
Untrusted: uploaded PDF bytes/metadata, embedded images/fonts, OCR output, supplier/customer text, invoice identifiers, and provider responses. Trusted only after validation: authenticated intake, approved policy/configuration, domain validation, controlled evidence store, and authorized reviewer decisions.

## Components
| Component | Responsibility |
|---|---|
| IntakeService | Authenticate caller; enforce upload/page limits; create immutable intake ID |
| SecureFileOpener | Descriptor-backed open, fstat, hash and private staging of the same bytes |
| PdfExtractorPort / OcrPort | Page-preserving extraction behind provider adapters |
| ServiceClassifier | Explicit, explainable service label; conflict → unknown |
| InvoiceFieldParser | Typed fields, confidence and page evidence |
| DuplicateChecker | Idempotent source/business-key duplicate check |
| InvoiceValidator | Currency/tax/rounding-aware Decimal arithmetic |
| ReviewRouter | OK / NEEDS_REVIEW / FAILED decision |
| ObservableSink | Allowlisted, redacted operational events |
| HumanReviewService | Authenticated corrections and append-only decisions |
| PostingAdapter | Future separate integration; disabled in this phase |

## Sequence
1. Authenticate caller and accept upload under byte/page limits.
2. Validate PDF signature; securely open once; reject symlink components and non-regular files.
3. Hash and stage bytes from that same descriptor into private immutable storage.
4. Pass staged stream/object to extraction; never reopen an arbitrary original pathname.
5. Return page-indexed text, page count, method, warnings; sandbox CPU/memory/time/network.
6. Classify and parse; each extracted value carries bounded evidence.
7. Check duplicate by source SHA-256 and normalized supplier + invoice number + issue date + currency. Missing keys/store outage cannot yield clear.
8. Validate line extensions, subtotal, tax, fees, discounts and total only under explicit policy.
9. Route uncertainty to review; emit sanitized event; posting remains a separately authorized action.

## Interfaces
- `PdfTextExtractor.extract(staged_file) -> ExtractionResult`
- `InvoiceFieldParser.parse(extraction) -> InvoiceData`
- `DuplicateChecker.check(source, invoice) -> DuplicateStatus`
- `ObservableSink.emit(event) -> None`
- `EvidenceStore.put(content, metadata) -> EvidenceReference`

## Status semantics
- `ok`: required fields/evidence present, validation passes, duplicate status clear and confidence thresholds met. This means parse success only.
- `needs_review`: missing/ambiguous field, OCR warning, low confidence, possible duplicate, arithmetic mismatch, or unknown policy.
- `failed`: security/input rejection, resource exhaustion, or unrecoverable adapter/internal failure. Expose stable error codes, not raw exceptions or local paths.

## Financial validation
Use Decimal internally and canonical decimal strings in JSON. Verify quantity × unit price and totals only where invoice semantics are known. Tax inclusion/exclusion, discount order, currency scale and rounding must be explicit. Never infer tax jurisdiction, currency or exchange rates from a bare amount. Ambiguous dates require review.

## Reliability and deployment
API/intake → private object staging → isolated workers → parser/validator → duplicate/evidence stores → human review queue. Persist stage state and idempotency keys; retry transient failures only with bounded backoff; quarantine terminal failures. Bound bytes, pages, pixels, extracted chars, CPU, memory, duration and concurrency. Encrypt data, audit evidence access, define retention/deletion and legal hold before production.

## Decisions pending
PDF/OCR providers and languages, jurisdictions/tax policies, currency precision, database/object store, identity provider, reviewer roles, retention schedule and accounting integration.
