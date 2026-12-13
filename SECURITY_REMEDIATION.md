# Security Remediation Notes

## Scope

This branch remediates several confirmed issues in the Gemini Omni Flash video utility and the Gemini API CLI installation guidance. It does not claim that all findings from the security audit are closed.

## Changes

- Reuses the strict Gemini Files URI validator for the direct video-generation path; spoofed hostnames, malformed ports, non-HTTPS URLs, credentials, fragments, and malformed file paths are rejected.
- Removes user prompts from generation success messages and missing-output errors.
- Creates generated output files exclusively with mode 0600, relative to an opened output-directory descriptor, with O_NOFOLLOW and O_EXCL. Existing files and final-component symlinks are not overwritten or followed. Unsupported platforms fail closed.
- Requires both the CLI option --allow-external-paths and the separate operator-controlled environment variable GEMINI_ALLOW_EXTERNAL_BATCH_PATHS=1 before external batch paths can be enabled.
- Replaces curl-to-shell installer guidance with download, inspect, and verify-before-execution instructions.
- Adds regression tests for URI spoofing, explicit external-path opt-in, output overwrite/symlink protection, file permissions, and prompt redaction.

## Input-side TOCTOU remediation

- `open_batch_asset()` walks the canonical authorized root and relative path using directory file descriptors and `O_NOFOLLOW`; it rejects symlink components and non-regular files.
- The batch job carries `_asset_root` from validation through `run_job()` to `generate_video()` and every local asset upload. Explicit external-path mode remains opt-in but also uses descriptor-backed opening.
- The upload helper accepts the already-open binary stream. The SDK upload implementation supports file-like objects, so the original path is not reopened between validation and upload.
- `--strip-audio` stages bytes from the opened descriptor into a private temporary directory before ffmpeg; it does not ask ffmpeg to reopen the untrusted original path.
- Race regression tests exercise replacement after opening and symlink swaps at the file and parent-directory levels.

## Tests

The existing GitHub Actions workflow runs:

```sh
python -m compileall -q skills/gemini-omni-flash-api/scripts
python -m unittest discover -s skills/gemini-omni-flash-api/tests -v
```

The new regression tests are included in the existing unittest discovery path.

## Residual risks / not closed by this branch

- **Input-side TOCTOU mitigation implemented; validation pending.** Batch jobs now carry their authorized asset root into execution. Local assets are opened by walking directory descriptors with `O_DIRECTORY`/`O_NOFOLLOW`, and the final file is opened with `O_NOFOLLOW` and checked with `fstat()` to be a regular file. The same open file object is passed to `google-genai` `client.files.upload()` rather than reopening the path. Audio stripping first copies bytes from that already-open descriptor into a private temporary directory before invoking ffmpeg. External-path opt-in still uses descriptor-backed opening from `/` and rejects symlinked path components. Automated race tests cover file replacement after open and symlink substitution of both the leaf and a parent directory. SEC-01 should be considered **mitigated in code, pending CI and reviewer validation**; platforms lacking the required descriptor-relative primitives fail closed.
- The external-path environment variable is an operator safety gate, not a signature or provenance verification system. External paths remain outside the batch sandbox by design when explicitly enabled. Do not enable it for untrusted manifests.
- The descriptor-backed remediation applies to local assets originating from JSON batch jobs. The non-batch single-generation CLI path still uses its existing path-based upload flow and is outside this SEC-01 patch; do not infer that every local-file entry point is race-hardened.
- The SDK upload is unit-tested at the file-opening boundary and compile-checked in CI; this workflow does not perform a live Gemini Files API upload integration test. Cross-platform behavior must be validated on each supported OS; platforms without the required `dir_fd`, `O_DIRECTORY`, and `O_NOFOLLOW` support fail closed for batch asset opening.
- Upstream installer integrity can only be cryptographically verified when the upstream project publishes a trusted checksum/signature and verification key. The documentation now requires checking available upstream integrity metadata; it does not invent or pin a checksum.
- Dependency/SBOM coverage, cross-skill application authorization, and main-branch protection are outside this code patch.

## AI-assisted development governance

- Repository-wide AI-assisted development controls are defined in [`AI_SECURITY_GOVERNANCE.md`](./AI_SECURITY_GOVERNANCE.md).
- The policy covers AI output validation, prompt/context data minimization, agent least privilege, security regression testing, dependency/license/IP review, human approval, evidence retention, and fact/evidence/assumption separation (AI-SEC-01 through AI-SEC-08).
- These controls have different enforcement levels. The current workflow automates Python compilation and unittest discovery only; it does not enforce prompt inspection, agent permissions, dependency/SBOM/license/public-code scanning, or mandatory human approval. Do not describe policy-only controls as automated protections.
- The governance document does not close the input-side TOCTOU risk below.

## Review status

This branch is intended for review and GitHub Actions validation. No changes are made to `main`, and this branch must not be merged until CI and code review are complete.
