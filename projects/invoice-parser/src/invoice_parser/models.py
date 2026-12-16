from __future__ import annotations

from dataclasses import asdict, dataclass, field, is_dataclass
from decimal import Decimal
from enum import Enum
from typing import Any


class ParseStatus(str, Enum):
    OK = "ok"
    NEEDS_REVIEW = "needs_review"
    FAILED = "failed"


class ServiceLabel(str, Enum):
    IBETHSGM = "ibethsgm"
    IROOT_SGM = "iroot_sgm"
    MEMEEBOT = "memeebot"
    UNKNOWN = "unknown"


@dataclass(frozen=True)
class Evidence:
    page: int
    quote: str
    reason: str


@dataclass(frozen=True)
class SourceFingerprint:
    filename: str
    sha256: str
    size_bytes: int
    page_count: int = 0
    extraction_method: str = "not_started"


@dataclass
class ExtractedField:
    raw: str | None = None
    normalized: Any = None
    confidence: float = 0.0
    evidence: list[Evidence] = field(default_factory=list)


@dataclass
class LineItem:
    description: str
    quantity: Decimal | None = None
    unit_price: Decimal | None = None
    amount: Decimal | None = None
    evidence: list[Evidence] = field(default_factory=list)


@dataclass
class InvoiceData:
    invoice_number: ExtractedField = field(default_factory=ExtractedField)
    issue_date: ExtractedField = field(default_factory=ExtractedField)
    due_date: ExtractedField = field(default_factory=ExtractedField)
    currency: ExtractedField = field(default_factory=ExtractedField)
    supplier: ExtractedField = field(default_factory=ExtractedField)
    customer: ExtractedField = field(default_factory=ExtractedField)
    subtotal: Decimal | None = None
    tax: Decimal | None = None
    fees: Decimal | None = None
    total: Decimal | None = None
    payment_terms: ExtractedField = field(default_factory=ExtractedField)
    line_items: list[LineItem] = field(default_factory=list)


@dataclass
class ServiceMatch:
    label: ServiceLabel
    confidence: float
    evidence: list[Evidence] = field(default_factory=list)


@dataclass
class ValidationResult:
    arithmetic: str = "not_verifiable"
    duplicate_check: str = "not_run"
    issues: list[str] = field(default_factory=list)


@dataclass(frozen=True)
class Observable:
    type: str
    payload: dict[str, Any]


@dataclass
class ParseResult:
    status: ParseStatus
    source: SourceFingerprint | None = None
    service: ServiceMatch | None = None
    invoice: InvoiceData | None = None
    validation: ValidationResult = field(default_factory=ValidationResult)
    observables: list[Observable] = field(default_factory=list)
    review_reasons: list[str] = field(default_factory=list)
    error_code: str | None = None

    def to_dict(self) -> dict[str, Any]:
        def convert(value: Any) -> Any:
            if isinstance(value, Enum):
                return value.value
            if isinstance(value, Decimal):
                return format(value, "f")
            if is_dataclass(value):
                return {key: convert(item) for key, item in asdict(value).items()}
            if isinstance(value, list):
                return [convert(item) for item in value]
            if isinstance(value, dict):
                return {key: convert(item) for key, item in value.items()}
            return value
        return convert(self)
