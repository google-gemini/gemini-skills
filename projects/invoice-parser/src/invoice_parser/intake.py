from __future__ import annotations

import hashlib
import os
import stat
import tempfile
from dataclasses import dataclass
from pathlib import Path

from .models import SourceFingerprint


class IntakeError(Exception):
    def __init__(self, code: str):
        super().__init__(code)
        self.code = code


@dataclass
class StagedPdf:
    path: Path
    source: SourceFingerprint

    def close(self) -> None:
        try:
            self.path.unlink(missing_ok=True)
        except OSError:
            pass

    def __enter__(self) -> "StagedPdf":
        return self

    def __exit__(self, *_: object) -> None:
        self.close()


class SecurePdfIntake:
    """Open once without following symlinks, hash those bytes, and stage privately.

    Platforms without descriptor-relative, no-follow directory opens fail closed.
    The caller must provide a private staging directory on a trusted filesystem.
    """

    def __init__(self, *, max_bytes: int = 25 * 1024 * 1024):
        if max_bytes < 5:
            raise ValueError("max_bytes must be at least 5")
        self.max_bytes = max_bytes

    def receive(self, source_path: str | Path, staging_dir: str | Path) -> StagedPdf:
        if os.name != "posix" or not hasattr(os, "O_NOFOLLOW") or not hasattr(os, "O_DIRECTORY"):
            raise IntakeError("secure_open_unsupported")
        source = Path(source_path)
        if not source.is_absolute():
            source = source.absolute()
        parts = source.parts
        if len(parts) < 2 or any(part in ("", ".", "..") for part in parts[1:]):
            raise IntakeError("invalid_path")
        directory_fd = os.open(source.anchor, os.O_RDONLY | os.O_DIRECTORY)
        file_fd = None
        try:
            for component in parts[1:-1]:
                next_fd = os.open(component, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=directory_fd)
                os.close(directory_fd)
                directory_fd = next_fd
            file_fd = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW, dir_fd=directory_fd)
            info = os.fstat(file_fd)
            if not stat.S_ISREG(info.st_mode):
                raise IntakeError("input_not_regular_file")
            if info.st_size < 5 or info.st_size > self.max_bytes:
                raise IntakeError("input_size_out_of_range")
            chunks: list[bytes] = []
            digest = hashlib.sha256()
            total = 0
            while True:
                chunk = os.read(file_fd, min(1024 * 1024, self.max_bytes + 1 - total))
                if not chunk:
                    break
                total += len(chunk)
                if total > self.max_bytes:
                    raise IntakeError("input_size_limit_exceeded")
                digest.update(chunk)
                chunks.append(chunk)
            if b"".join(chunks[:1])[:5] != b"%PDF-":
                raise IntakeError("input_not_pdf")
            after = os.fstat(file_fd)
            if (info.st_dev, info.st_ino, info.st_size) != (after.st_dev, after.st_ino, after.st_size):
                raise IntakeError("input_changed_during_read")
            stage_root = Path(staging_dir)
            stage_root.mkdir(mode=0o700, parents=True, exist_ok=True)
            stage_info = stage_root.lstat()
            if not stat.S_ISDIR(stage_info.st_mode) or stat.S_ISLNK(stage_info.st_mode):
                raise IntakeError("staging_directory_unsafe")
            fd, staged_name = tempfile.mkstemp(prefix="invoice-", suffix=".pdf", dir=stage_root)
            staged_path = Path(staged_name)
            try:
                os.fchmod(fd, 0o600)
                with os.fdopen(fd, "wb", closefd=True) as output:
                    for chunk in chunks:
                        output.write(chunk)
                    output.flush()
                    os.fsync(output.fileno())
            except Exception:
                staged_path.unlink(missing_ok=True)
                raise
            return StagedPdf(
                path=staged_path,
                source=SourceFingerprint(
                    filename=source.name,
                    sha256=digest.hexdigest(),
                    size_bytes=total,
                ),
            )
        except IntakeError:
            raise
        except FileNotFoundError as exc:
            raise IntakeError("file_not_found") from exc
        except PermissionError as exc:
            raise IntakeError("permission_denied") from exc
        except OSError as exc:
            raise IntakeError("secure_intake_failed") from exc
        finally:
            if file_fd is not None:
                os.close(file_fd)
            os.close(directory_fd)
