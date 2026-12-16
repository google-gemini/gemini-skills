# UCS integration boundary — InvoiceParser

## Integration model

InvoiceParser is a separately versioned Python adapter package under the UCS project. UCS language discovery, project validation, security scanning and SHA-256 manifests can inventory its source. UCS must not import, evaluate, execute, compile or dynamically load this package as part of ordinary discovery/synchronization.

A host application may explicitly invoke the package after authentication and authorization. Its only PDF entry point is descriptor-backed intake into a private staging directory. The PDF/OCR provider remains an injected adapter pending provider approval.

## Trust and data flow

authenticated upload → secure descriptor open → hash + private stage → approved sandboxed extractor → page-aware parser → duplicate registry → Decimal validator → needs_review/ok/failed

ok means parsing and configured checks passed; it is not accounting approval. Posting/payment remain separate, disabled capabilities.

## UCS controls

- Keep source under projects/invoice-parser; UCS treats it as data.
- Run UCS manifest/security checks over the source tree; never expose invoice fixtures or runtime data to source synchronization.
- Keep provider credentials outside the repository and out of logs.
- Record code/test evidence and SHA-256 manifest for each implementation commit.
- Require human review before changing DESIGNED requirements to REVIEWED or ACCEPTED.

## Known limitations

No production PDF parser, OCR provider, sandbox runtime, cloud object store, identity provider, tenant-aware database, retention workflow, tax-jurisdiction policy or reviewer UI is included. These are explicit acceptance blockers for production accounting use.
