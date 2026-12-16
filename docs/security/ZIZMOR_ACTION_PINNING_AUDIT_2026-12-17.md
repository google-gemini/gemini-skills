# Zizmor Action Pinning Remediation Evidence

- Date: 2026-12-17 (Asia/Bangkok)
- Repository: `eibethsgm-oss/gemini-skills`
- Base branch: `main`
- Base commit inspected: `c106f9ee5939b11d967ad046f3f258228c26aa36`
- Working branch: `fix/zizmor-pin-actions-2026-12-17`
- Trigger evidence: GitHub Actions log dated 2026-12-16T18:14:47Z; zizmor 1.25.2; exit code 14; 9 mandatory `zizmor/unpinned-uses` findings.
- Scope: pin all nine third-party action references in the four affected workflow files. No policy bypass, suppression, permission expansion, or application runtime changes.

## Finding-to-fix traceability

| Workflow | Original finding lines | Action | Immutable commit | Release |
|---|---:|---|---|---|
| `.github/workflows/gemini-security-regression.yml` | 21, 24 | `actions/checkout` | `11bd71901bbe5b1630ceea73d27597364c9af683` | v4.2.2 |
| same | 24 | `actions/setup-python` | `a26af69be951a213d495a4c3e4e4022e16d87065` | v5.6.0 |
| `.github/workflows/security-regression.yml` | 15 | `actions/checkout` | `11bd71901bbe5b1630ceea73d27597364c9af683` | v4.2.2 |
| same | 16 | `actions/setup-python` | `a26af69be951a213d495a4c3e4e4022e16d87065` | v5.6.0 |
| `.github/workflows/ucs-ci.yml` | 27 | `actions/checkout` | `11bd71901bbe5b1630ceea73d27597364c9af683` | v4.2.2 |
| same | 30 | `actions/setup-node` | `49933ea5288caeca8642d1e84afbd3f7d6820020` | v4.4.0 |
| `.github/workflows/ucs-manifest.yml` | 18 | `actions/checkout` | `11bd71901bbe5b1630ceea73d27597364c9af683` | v4.2.2 |
| same | 21 | `actions/setup-node` | `49933ea5288caeca8642d1e84afbd3f7d6820020` | v4.4.0 |
| same | 25 | `actions/upload-artifact` | `ea165f8d65b6e75b540449e92b4886f43607fa02` | v4.6.2 |

The release tags were resolved through the corresponding official `actions/*` Git refs API. Workflow references use the resulting full 40-character commit IDs and retain the human-readable release in comments.

## Changed-file Git blob identifiers

These are Git blob object IDs returned by GitHub after each workflow update (Git SHA-1 object IDs; not SHA-256 digests):

| File | Git blob SHA |
|---|---|
| `.github/workflows/gemini-security-regression.yml` | `8e3b98fec18624453a4c79997783889507b405f4` |
| `.github/workflows/security-regression.yml` | `3b514cdb5a8385541a7df81cdaf4603d427b7a26` |
| `.github/workflows/ucs-ci.yml` | `fdb92f60373c2c6d7bdb69070904a5e2a8d8456f` |
| `.github/workflows/ucs-manifest.yml` | `aaae1762989027494960490ba44bca5823f4b5a9` |

## Validation and acceptance

- [x] Repository and default branch inspected before modification.
- [x] All four affected workflow files inspected on `main`.
- [x] Separate feature branch created from the inspected `main` commit.
- [x] All nine reported action references pinned to official immutable commit SHAs.
- [x] Existing workflow permissions, triggers, test commands, and runtime code preserved.
- [ ] Zizmor CI must complete with no mandatory findings and no Medium/High findings.
- [ ] Python security regression workflow must pass.
- [ ] UCS 3 OS × 3 Node-version matrix (9 jobs) must pass.
- [ ] UCS manifest workflow must pass.

CI results are intentionally marked pending until GitHub executes the branch workflows. This report does not claim tests passed locally or remotely. Do not merge until all required checks and human review pass.

## Security boundary

This remediation addresses the nine reported `unpinned-uses` findings only. It does not assert that every other possible zizmor rule, workflow risk, or repository security control has been independently certified.
