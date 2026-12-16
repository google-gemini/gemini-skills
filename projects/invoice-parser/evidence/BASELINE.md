# InvoiceParser GitHub Baseline Evidence

**Mode:** Read-only inspection before branch creation and writes.  
**Repository:** eibethsgm-oss/gemini-skills  
**Authenticated owner:** eibethsgm-oss (matched repository owner)  
**Default branch:** main  
**Inspected main commit:** `11a406cf3d9b92f08e6ec2d10b42dfe2b185f965`  
**Feature branch:** `feature/invoice-parser-architecture-2026-12-17` (created from the inspected main SHA)

## Observed facts
- Repository metadata: public, not archived; authenticated user has Admin/Maintain/Pull/Push/Triage.
- Recursive main tree: 130 entries, not truncated.
- No InvoiceParser/invoice/accounting/OCR/PDF-parser path found; code search for InvoiceParser and invoice parser returned no results.
- No existing InvoiceParser PR found.
- UCS exists under projects/universal-coding-system and is a separate project; no UCS files are modified by this work.
- Existing workflows include UCS CI and security regression; new workflow is scoped to InvoiceParser paths.

## Branch safety
- GitHub branch endpoint reported main protected=false and protection.enabled=false.
- Repository rulesets endpoint returned an empty list at inspection time.
- Thus no GitHub-enforced branch protection/ruleset was observed. This task still uses a separate feature branch and does not write to main. Repository administrators should enable protection separately.
- No commit/file/ref/PR/workflow change was made on main.

## Existing source/policy inspected
README.md; SECURITY_HARDENING.md; SECURITY_REMEDIATION.md; AI_SECURITY_GOVERNANCE.md; projects/universal-coding-system/README.md; SECURITY.md; GITHUB-SYNC.md; package.json; .github/workflows/ucs-ci.yml; .github/workflows/security-regression.yml.

## Existing Git blob identifiers (SHA-1, not SHA-256)
| File | Git blob SHA-1 |
|---|---|
| README.md | 3612fd23546967def5d4d35f353980095fe34eff |
| SECURITY_HARDENING.md | 9604811a4ebf8292fc5e6c158dc6939a0d505336 |
| SECURITY_REMEDIATION.md | 4f46f840f1230631d8cb551c0bf4950e58daf0a0 |
| AI_SECURITY_GOVERNANCE.md | 2e5d1d190f54f50700ffd2c9cbb713f123874d6e |
| projects/universal-coding-system/README.md | 7d21659eaf27eea2fd1a8db80da4db21d5f3c732 |
| projects/universal-coding-system/SECURITY.md | a336918a069571cd73c8cb4428c6e80939dbde18 |
| projects/universal-coding-system/GITHUB-SYNC.md | ed3d7be218896f4c87879bafe4c691e3707b2565 |
| projects/universal-coding-system/package.json | 17a2e0ed2f0e0d5f50ab97e668ab6c74c2e6b931 |
| .github/workflows/ucs-ci.yml | fdb92f60373c2c6d7bdb69070904a5e2a8d8456f |
| .github/workflows/security-regression.yml | 3b514cdb5a8385541a7df81cdaf4603d427b7a26 |

These are Git object SHA-1 IDs, not file SHA-256 digests. The new-artifact SHA-256 manifest is recorded separately.

## Limitations
The Python code supplied in chat was not found as a tracked file in this repository. It is treated as a design input only; no source-file hash, source-line review, runtime test, provider verification or production security assessment is claimed for that pasted snippet.
