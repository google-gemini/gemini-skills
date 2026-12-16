from __future__ import annotations

import re
import sqlite3
from dataclasses import replace
from decimal import Decimal, InvalidOperation
from pathlib import Path
from typing import Protocol, Sequence

from .intake import IntakeError, SecurePdfIntake
from .models import (
    Evidence, ExtractedField, InvoiceData, Observable, ParseResult, ParseStatus,
    ServiceLabel, ServiceMatch, SourceFingerprint, ValidationResult,
)


class PdfTextExtractor(Protocol):
    def extract(self, staged_pdf: Path) -> tuple[list[str], str, list[str]]: ...


class DuplicateChecker(Protocol):
    def check_and_record(self, source: SourceFingerprint, invoice: InvoiceData) -> str: ...


class ObservableSink(Protocol):
    def emit(self, event: Observable) -> None: ...


class InMemoryObservableSink:
    def __init__(self) -> None:
        self.events: list[Observable] = []

    def emit(self, event: Observable) -> None:
        self.events.append(event)


class ServiceClassifier:
    RULES = {
        ServiceLabel.IBETHSGM: ("ibethsgm", "ibeth sgm"),
        ServiceLabel.IROOT_SGM: ("iroot sgm", "irootsgm"),
        ServiceLabel.MEMEEBOT: ("memeebot", "me mee bot"),
    }

    def classify(self, pages: Sequence[str]) -> ServiceMatch:
        found: list[tuple[ServiceLabel, int, str]] = []
        for page_number, page in enumerate(pages, 1):
            lower = page.lower()
            for label, markers in self.RULES.items():
                for marker in markers:
                    if marker in lower:
                        found.append((label, page_number, marker))
        labels = {item[0] for item in found}
        if not found or len(labels) != 1:
            evidence = [Evidence(page, marker[:160], "conflicting or absent service marker") for _, page, marker in found]
            return ServiceMatch(ServiceLabel.UNKNOWN, 0.0, evidence)
        label, page, marker = found[0]
        return ServiceMatch(label, 0.96, [Evidence(page, marker, "explicit service marker")])


class RuleBasedFieldParser:
    MONEY = r"(?:SGD|USD|THB|\$|฿)?\s*(-?[0-9][0-9,]*(?:\.[0-9]{1,2})?)"

    def parse(self, pages: Sequence[str]) -> InvoiceData:
        invoice = InvoiceData()
        patterns = {
            "invoice_number": r"(?:invoice\s*(?:no|number)|ใบแจ้งหนี้)\s*[:#]?\s*([A-Z0-9-]+)",
            "issue_date": r"(?:issue\s*date|invoice\s*date)\s*:?\s*([0-9]{4}-[0-9]{2}-[0-9]{2})",
            "due_date": r"due\s*date\s*:?\s*([0-9]{4}-[0-9]{2}-[0-9]{2})",
            "currency": r"\b(SGD|USD|THB)\b",
            "supplier": r"(?im)^supplier\s*:\s*(.+)$",
            "customer": r"(?im)^customer\s*:\s*(.+)$",
            "payment_terms": r"(?im)^payment\s*terms\s*:\s*(.+)$",
        }
        for name, pattern in patterns.items():
            setattr(invoice, name, self._field(pages, pattern, 0.85, f"{name} label"))
        for name in ("subtotal", "tax", "fees", "total"):
            setattr(invoice, name, self._money(pages, name))
        return invoice

    @staticmethod
    def _field(pages: Sequence[str], pattern: str, confidence: float, reason: str) -> ExtractedField:
        for page_number, page in enumerate(pages, 1):
            match = re.search(pattern, page, re.IGNORECASE | re.MULTILINE)
            if match:
                raw = match.group(1).strip()[:500]
                return ExtractedField(raw, raw, confidence, [Evidence(page_number, raw[:160], reason)])
        return ExtractedField()

    def _money(self, pages: Sequence[str], label: str) -> Decimal | None:
        pattern = rf"(?im)^{re.escape(label)}\s*:?\s*{self.MONEY}"
        for page in pages:
            match = re.search(pattern, page)
            if match:
                try:
                    return Decimal(match.group(1).replace(",", ""))
                except InvalidOperation:
                    return None
        return None


class SQLiteDuplicateChecker:
    """Transactional local duplicate registry; production deployments must protect/backup the DB."""

    def __init__(self, database: str | Path):
        self.database = str(database)
        with sqlite3.connect(self.database) as connection:
            connection.execute("PRAGMA journal_mode=WAL")
            connection.execute("""CREATE TABLE IF NOT EXISTS invoice_keys (
                source_sha256 TEXT NOT NULL UNIQUE,
                business_key TEXT UNIQUE,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )""")

    def check_and_record(self, source: SourceFingerprint, invoice: InvoiceData) -> str:
        supplier = invoice.supplier.normalized
        number = invoice.invoice_number.normalized
        issue_date = invoice.issue_date.normalized
        currency = invoice.currency.normalized
        if not all(isinstance(x, str) and x.strip() for x in (supplier, number, issue_date, currency)):
            return "not_run"
        key = "|".join(x.strip().casefold() for x in (supplier, number, issue_date, currency))
        try:
            with sqlite3.connect(self.database, timeout=5, isolation_level="IMMEDIATE") as connection:
                cursor = connection.execute(
                    "INSERT OR IGNORE INTO invoice_keys(source_sha256, business_key) VALUES (?, ?)",
                    (source.sha256, key),
                )
                return "clear" if cursor.rowcount == 1 else "possible_duplicate"
        except sqlite3.Error:
            return "not_run"


class InvoiceValidator:
    def __init__(self, *, tax_mode: str = "unknown", currency_scales: dict[str, int] | None = None):
        if tax_mode not in {"unknown", "exclusive"}:
            raise ValueError("tax_mode must be unknown or exclusive")
        self.tax_mode = tax_mode
        self.currency_scales = currency_scales or {}

    def validate(self, invoice: InvoiceData, duplicate_check: str) -> ValidationResult:
        result = ValidationResult(duplicate_check=duplicate_check)
        if invoice.total is None:
            result.issues.append("total_missing")
        if self.tax_mode != "exclusive":
            result.issues.append("tax_mode_not_configured")
        currency = invoice.currency.normalized
        scale = self.currency_scales.get(currency) if isinstance(currency, str) else None
        if scale is None:
            result.issues.append("currency_scale_not_configured")
        if invoice.fees is None:
            result.issues.append("fees_not_explicit")
        if invoice.subtotal is None or invoice.tax is None or invoice.fees is None or invoice.total is None or self.tax_mode != "exclusive" or scale is None:
            result.issues.append("arithmetic_components_missing")
            return result
        quantum = Decimal(1).scaleb(-scale)
        amounts = (invoice.subtotal, invoice.tax, invoice.fees, invoice.total)
        if any(amount.as_tuple().exponent < -scale or amount != amount.quantize(quantum) for amount in amounts):
            result.issues.append("currency_scale_mismatch")
            return result
        expected = invoice.subtotal + invoice.tax + invoice.fees
        if expected == invoice.total:
            result.arithmetic = "pass"
        else:
            result.arithmetic = "fail"
            result.issues.append("total_mismatch")
        return result


class InvoiceParser:
    """Provider-neutral InvoiceParser pipeline; it never posts or pays invoices."""

    def __init__(self, *, extractor: PdfTextExtractor, staging_dir: str | Path,
                 duplicate_checker: DuplicateChecker | None = None,
                 sink: ObservableSink | None = None, max_bytes: int = 25 * 1024 * 1024,
                 minimum_confidence: float = 0.75, tax_mode: str = "unknown",
                 currency_scales: dict[str, int] | None = None, max_pages: int = 200,
                 max_extracted_chars: int = 5_000_000):
        if not 0 <= minimum_confidence <= 1:
            raise ValueError("minimum_confidence must be between 0 and 1")
        if max_pages < 1 or max_extracted_chars < 1:
            raise ValueError("extraction limits must be positive")
        self.extractor = extractor
        self.staging_dir = Path(staging_dir)
        self.intake = SecurePdfIntake(max_bytes=max_bytes)
        self.duplicate_checker = duplicate_checker
        self.sink = sink or InMemoryObservableSink()
        self.minimum_confidence = minimum_confidence
        self.max_pages = max_pages
        self.max_extracted_chars = max_extracted_chars
        self.classifier = ServiceClassifier()
        self.field_parser = RuleBasedFieldParser()
        self.validator = InvoiceValidator(tax_mode=tax_mode, currency_scales=currency_scales)

    def parse(self, pdf_path: str | Path) -> ParseResult:
        events: list[Observable] = []
        try:
            with self.intake.receive(pdf_path, self.staging_dir) as staged:
                self._emit(events, "invoice.pdf_received", size_bytes=staged.source.size_bytes,
                           sha256=staged.source.sha256)
                pages, method, warnings = self.extractor.extract(staged.path)
                if not pages or any(not isinstance(page, str) for page in pages):
                    return self._failed(events, "extraction_invalid_result")
                if len(pages) > self.max_pages:
                    return self._failed(events, "page_limit_exceeded")
                if sum(len(page) for page in pages) > self.max_extracted_chars:
                    return self._failed(events, "extracted_text_limit_exceeded")
                if not isinstance(method, str) or not re.fullmatch(r"[A-Za-z0-9_.-]{1,64}", method):
                    return self._failed(events, "extraction_method_invalid")
                source = replace(staged.source, page_count=len(pages), extraction_method=method)
                self._emit(events, "invoice.text_extracted", page_count=len(pages), method=method,
                           warning_count=len(warnings))
                service = self.classifier.classify(pages)
                invoice = self.field_parser.parse(pages)
                duplicate = self.duplicate_checker.check_and_record(source, invoice) if self.duplicate_checker else "not_run"
                if duplicate not in {"clear", "possible_duplicate", "not_run"}:
                    duplicate = "not_run"
                validation = self.validator.validate(invoice, duplicate)
                reasons: list[str] = []
                if service.label is ServiceLabel.UNKNOWN:
                    reasons.append("service_ambiguous_or_unknown")
                if invoice.total is None:
                    reasons.append("total_missing")
                if duplicate == "possible_duplicate":
                    reasons.append("possible_duplicate")
                if duplicate == "not_run":
                    reasons.append("duplicate_check_not_run")
                if warnings:
                    reasons.append("extraction_warnings")
                for name in ("invoice_number", "issue_date", "currency", "supplier"):
                    field = getattr(invoice, name)
                    if field.raw is None or field.confidence < self.minimum_confidence or not field.evidence:
                        reasons.append(f"{name}_needs_review")
                reasons.extend(validation.issues)
                status = ParseStatus.NEEDS_REVIEW if reasons else ParseStatus.OK
                self._emit(events, "invoice.parse_completed", status=status.value, page_count=len(pages))
                return ParseResult(status, source, service, invoice, validation, events, sorted(set(reasons)))
        except IntakeError as exc:
            return self._failed(events, exc.code)
        except Exception:
            return self._failed(events, "pipeline_internal_error")

    def _emit(self, events: list[Observable], event_type: str, **payload: object) -> None:
        allowed = {k: v for k, v in payload.items() if k in {"size_bytes", "sha256", "page_count", "method", "warning_count", "status", "error_code"}}
        event = Observable(event_type, allowed)
        events.append(event)
        self.sink.emit(event)

    def _failed(self, events: list[Observable], code: str) -> ParseResult:
        self._emit(events, "invoice.parse_failed", error_code=code)
        return ParseResult(ParseStatus.FAILED, observables=events, error_code=code, review_reasons=[code])
