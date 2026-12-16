# UCS InvoiceParser module

**Implementation:** provider-neutral core v0.1.0  
**Integration:** Universal Coding System (projects/universal-coding-system)  
**Runtime:** Python 3.11+; standard library only

This is a provider-neutral reference implementation; there is no production implementation or approved PDF/OCR provider yet. Provider approval and production integrations remain pending. This package implements the InvoiceParser core as an optional UCS integration: descriptor-relative PDF intake, SHA-256 fingerprinting of the exact bytes staged, page-aware service classification and field extraction, exact Decimal arithmetic, a transactional SQLite duplicate registry, review routing, and allowlisted observability.

## Runtime boundary

- PDF/OCR extraction is an injected PdfTextExtractor adapter. No provider is selected or bundled; an approved adapter must be sandboxed before production use.
- RuleBasedFieldParser is a baseline demonstrator, not a universal invoice-layout parser. Unknown or incomplete data routes to needs_review.
- SQLite duplicate storage is a local reference adapter. Production deployment requires an approved transactional store with tenant isolation, retention, backup and access controls.
- Arithmetic passes only when tax mode (exclusive), currency scale, subtotal, tax, fees and total are explicitly supplied and consistent. The default is unknown, which fails closed to review.
- UCS inventories this source as Python data. It does not import, evaluate, execute, compile or dynamically load the package during discovery or synchronization.
- No posting, payment, tax filing, ERP, bank or external provider action is implemented.

## Test

    PYTHONPATH=src python -m unittest discover -s tests -v

## Adapter contract

Implement PdfTextExtractor.extract(staged_pdf) -> (page_texts, method, warnings). The adapter receives only the privately staged file, must enforce CPU/memory/time/page limits, and must return one text string per page. Treat all extracted text and provider output as untrusted data.

See docs/IMPLEMENTATION-STATUS.md, docs/UCS-INTEGRATION.md, tests/TEST-REGISTER.md, and evidence/ for implementation status, boundaries, tests and integrity evidence.
