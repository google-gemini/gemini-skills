# Local implementation test evidence

- Test command: PYTHONPATH=src python -m unittest discover -s tests -v
- Test framework: Python standard-library unittest
- Runtime: Python 3.13.5.
- Fixture type: synthetic PDF-signature bytes and injected fixture extractor; no live OCR/PDF provider.
- Result: 17 passed, 0 failed.
- Coverage: secure intake, signature/size/symlink rejection, same-byte hashing and staging, page/text output limits, classifier conflict/unknown handling, Decimal serialization, explicit arithmetic policy, duplicate semantics, redacted observability and fail-closed review.
- Limitations: this is not a production PDF/OCR, tenant authorization, recovery, or accounting acceptance test.
