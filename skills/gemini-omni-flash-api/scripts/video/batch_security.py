"""Security validation for untrusted Gemini Omni Flash batch manifests."""
from pathlib import Path
import hashlib
from urllib.parse import urlparse
import re

MAX_BATCH_JOBS = 100
MAX_CONCURRENCY = 8

ASSET_FIELDS = (
    "first_frame", "last_frame", "image", "image_reference", "ref_image",
    "video", "extend", "extend_video", "video_reference", "ref_video", "video_ref",
)

def is_file_uri(value):
    if not isinstance(value, str):
        return False
    if re.fullmatch(r"files/[A-Za-z0-9_-]+", value):
        return True
    try:
        parsed = urlparse(value)
        return (
            parsed.scheme == "https"
            and parsed.hostname == "generativelanguage.googleapis.com"
            and re.fullmatch(r"/files/[A-Za-z0-9_-]+", parsed.path) is not None
            and not parsed.username
            and not parsed.password
            and parsed.port in (None, 443)
            and not parsed.fragment
        )
    except ValueError:
        return False

def safe_batch_path(value, root, must_exist=True):
    """Resolve a relative path under root, rejecting traversal and symlink escapes."""
    if not isinstance(value, str) or not value.strip() or "\x00" in value:
        raise ValueError("Invalid batch file path")
    candidate = Path(value)
    if candidate.is_absolute() or candidate.drive:
        raise ValueError("Absolute batch paths are not allowed")
    if ".." in candidate.parts:
        raise ValueError("Path traversal is not allowed")

    root_path = Path(root).resolve(strict=True)
    lexical = root_path / candidate
    current = root_path
    for part in candidate.parts:
        current = current / part
        if current.is_symlink():
            raise ValueError("Symlinks are not allowed in batch paths")

    resolved = lexical.resolve(strict=must_exist)
    try:
        resolved.relative_to(root_path)
    except ValueError:
        raise ValueError("Path escapes permitted directory") from None

    if must_exist and not resolved.is_file():
        raise ValueError("Input must be a regular file")
    if not must_exist and resolved.exists() and not resolved.is_file():
        raise ValueError("Output path must be a regular file path")
    return str(resolved)

def validate_external_path_override(enabled, environ=None):
    """Require a separate operator-controlled opt-in for external batch paths."""
    import os
    env = os.environ if environ is None else environ
    if enabled and env.get("GEMINI_ALLOW_EXTERNAL_BATCH_PATHS") != "1":
        raise ValueError(
            "External batch paths require GEMINI_ALLOW_EXTERNAL_BATCH_PATHS=1 "
            "in addition to --allow-external-paths"
        )

def write_output_exclusive(output_path, data):
    """Create a new output without following a final symlink or overwriting a file.

    The output directory is opened once and pinned by descriptor; the leaf is
    created relative to that descriptor with O_EXCL and O_NOFOLLOW. Unsupported
    platforms fail closed rather than silently using an unsafe path open.
    """
    import os
    path = Path(output_path)
    directory_flag = getattr(os, "O_DIRECTORY", 0)
    nofollow_flag = getattr(os, "O_NOFOLLOW", 0)
    if not directory_flag or not nofollow_flag:
        raise NotImplementedError("Secure exclusive output creation is unavailable on this platform")
    dir_fd = os.open(str(path.parent), os.O_RDONLY | directory_flag | nofollow_flag)
    fd = None
    created = False
    try:
        fd = os.open(
            path.name,
            os.O_WRONLY | os.O_CREAT | os.O_EXCL | nofollow_flag,
            0o600,
            dir_fd=dir_fd,
        )
        created = True
        with os.fdopen(fd, "wb") as stream:
            fd = None
            stream.write(data)
            stream.flush()
            os.fsync(stream.fileno())
    except Exception:
        if created:
            try:
                os.unlink(path.name, dir_fd=dir_fd)
            except OSError:
                pass
        raise
    finally:
        if fd is not None:
            os.close(fd)
        os.close(dir_fd)


def open_batch_asset(path, root):
    """Open a validated batch asset beneath a pinned root without following symlinks.

    The returned binary stream owns the final descriptor. Upload code must consume
    this stream directly; it must not reopen the original path.
    """
    import os
    import stat
    candidate = Path(os.path.abspath(os.fspath(path)))
    root_path = Path(root).resolve(strict=True)
    try:
        relative = candidate.relative_to(root_path)
    except ValueError:
        raise ValueError("Batch asset escapes permitted directory") from None
    if not relative.parts or any(part in ("", ".", "..") for part in relative.parts):
        raise ValueError("Invalid batch asset path")

    directory_flag = getattr(os, "O_DIRECTORY", 0)
    nofollow_flag = getattr(os, "O_NOFOLLOW", 0)
    if not directory_flag or not nofollow_flag or not hasattr(os, "supports_dir_fd"):
        raise NotImplementedError("Descriptor-backed secure input is unavailable on this platform")
    if os.open not in os.supports_dir_fd:
        raise NotImplementedError("Descriptor-relative secure input is unavailable on this platform")

    # Walk the canonical root from filesystem root, pinning every directory.
    current_fd = os.open(os.sep, os.O_RDONLY | directory_flag)
    file_fd = None
    try:
        for component in root_path.parts[1:]:
            next_fd = os.open(
                component,
                os.O_RDONLY | directory_flag | nofollow_flag,
                dir_fd=current_fd,
            )
            os.close(current_fd)
            current_fd = next_fd

        for component in relative.parts[:-1]:
            next_fd = os.open(
                component,
                os.O_RDONLY | directory_flag | nofollow_flag,
                dir_fd=current_fd,
            )
            os.close(current_fd)
            current_fd = next_fd

        file_fd = os.open(
            relative.parts[-1],
            os.O_RDONLY | nofollow_flag | getattr(os, "O_NONBLOCK", 0),
            dir_fd=current_fd,
        )
        metadata = os.fstat(file_fd)
        if not stat.S_ISREG(metadata.st_mode):
            raise ValueError("Batch asset must be a regular file")
        stream = os.fdopen(file_fd, "rb")
        file_fd = None
        return stream
    finally:
        if file_fd is not None:
            os.close(file_fd)
        os.close(current_fd)

def validate_batch_job(job, batch_dir):
    """Validate and normalize one batch job, returning a safe copy."""
    if not isinstance(job, dict):
        raise ValueError("Each batch job must be an object")
    prompt = job.get("prompt")
    if not isinstance(prompt, str) or not prompt.strip():
        raise ValueError("Each batch job requires a non-empty prompt")

    normalized = dict(job)
    batch_root = Path(batch_dir).resolve(strict=True)
    asset_root = batch_root / "assets"
    output_root = batch_root / "outputs"
    if asset_root.is_symlink() or not asset_root.is_dir():
        raise ValueError("Batch assets directory must exist and must not be a symlink")
    if output_root.is_symlink():
        raise ValueError("Batch outputs directory must not be a symlink")
    output_root.mkdir(parents=True, exist_ok=True)

    for field in ASSET_FIELDS:
        value = normalized.get(field)
        if value is None or value == "":
            continue
        if isinstance(value, list):
            normalized[field] = [
                item if is_file_uri(item) else safe_batch_path(item, asset_root)
                for item in value
            ]
        elif not is_file_uri(value):
            normalized[field] = safe_batch_path(value, asset_root)

    output = normalized.get("output")
    if output:
        normalized["output"] = safe_batch_path(output, output_root, must_exist=False)
    else:
        prompt_digest = hashlib.sha256(prompt.encode("utf-8")).hexdigest()[:16]
        normalized["output"] = str(output_root / f"generated_video_{prompt_digest}.mp4")
    # Carry the authorized asset root to the upload stage; local batch paths
    # are reopened only through open_batch_asset(), never by path-based upload.
    normalized["_asset_root"] = str(asset_root.resolve(strict=True))
    return normalized
