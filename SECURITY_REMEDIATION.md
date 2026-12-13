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

## Tests

The existing GitHub Actions workflow runs:

```sh
python -m compileall -q skills/gemini-omni-flash-api/scripts
python -m unittest discover -s skills/gemini-omni-flash-api/tests -v
```

The new regression tests are included in the existing unittest discovery path.

## Residual risks / not closed by this branch

- **TOCTOU on input asset path handoff remains partially unresolved.** Batch path validation still returns a filesystem path that is opened later by the upload helper. The output writer now pins the final output directory and refuses final-component symlinks, but a complete input-side race fix requires descriptor-based file upload through the SDK (or a securely staged copy) and platform-specific handling. Do not treat SEC-01 as fully remediated.
- The external-path environment variable is an operator safety gate, not a signature or provenance verification system. External paths remain outside the batch sandbox by design when explicitly enabled. Do not enable it for untrusted manifests.
- Upstream installer integrity can only be cryptographically verified when the upstream project publishes a trusted checksum/signature and verification key. The documentation now requires checking available upstream integrity metadata; it does not invent or pin a checksum.
- Dependency/SBOM coverage, cross-skill application authorization, and main-branch protection are outside this code patch.

## AI-assisted development governance

- Repository-wide AI-assisted development controls are defined in [`AI_SECURITY_GOVERNANCE.md`](./AI_SECURITY_GOVERNANCE.md).
- The policy covers AI output validation, prompt/context data minimization, agent least privilege, security regression testing, dependency/license/IP review, human approval, evidence retention, and fact/evidence/assumption separation (AI-SEC-01 through AI-SEC-08).
- These controls have different enforcement levels. The current workflow automates Python compilation and unittest discovery only; it does not enforce prompt inspection, agent permissions, dependency/SBOM/license/public-code scanning, or mandatory human approval. Do not describe policy-only controls as automated protections.
- The governance document does not close the input-side TOCTOU risk below.

## Review status

This branch is intended for review and GitHub Actions validation. No changes are made to `main`, and this branch must not be merged until CI and code review are complete.
