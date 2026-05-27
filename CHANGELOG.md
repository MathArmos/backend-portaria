# CHANGELOG

## [Unreleased]

### Security

#### 2026-05-27 — security-audit-round-2/B1/fixes (TM-OP-15)

**Resolved HIGH CVEs via `npm audit fix` (non-breaking):**
- `fast-uri <=3.1.1` — path traversal (GHSA-q3j6-qgpj-74h6) + host confusion (GHSA-v39h-62p7-jpjc) → fixed at 3.1.2
- `fast-xml-builder <=1.1.6` — attribute bypass (GHSA-5wm8-gmm8-39j9) → fixed at 1.2.0
- `tmp <0.2.6` — path traversal (GHSA-ph9p-34f9-6g65) → fixed at 0.2.7
- `bullmq` — uuid vulnerability resolved as side effect of bullmq upgrade to 5.77.6

**Deferred — requires breaking change (`npm audit fix --force`):**

| CVE | Package | Advisory | Reason for deferral |
|-----|---------|----------|---------------------|
| GHSA-w5hq-g745-h8pq | `uuid` via `ngrok` | Missing buffer bounds check in uuid v3/v5/v6 | Fix installs `ngrok@2.2.3` (breaking downgrade). `ngrok` is a dev/ops tool not used in production code paths — risk is effectively zero. Deferred to a separate PR with explicit regression testing of any ngrok usage. |

**Tracking:** `npm audit --audit-level=moderate` continues to show `uuid/ngrok` for visibility.
Running `npm audit --audit-level=high` returns exit 0 (no HIGH or Critical advisories).
