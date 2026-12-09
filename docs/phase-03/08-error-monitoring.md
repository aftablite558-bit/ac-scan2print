# AC Scan2Print — Phase 03: Privacy-Safe Error Monitoring Baseline

**Document ID:** `P3-MON-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 08)  
**Status:** Complete & Unit-Tested  
**Authority:** Architecture MD §2.1, §14, §19.3; Phase 01 Deletion Policy; Phase 03 Task 08

---

## 1. Monitoring Boundary Implementation (`/src/lib/monitoring.ts`)

`errorMonitor` provides a single frontend error-reporting contract configured at application startup in `/src/main.tsx` and invoked inside `/src/components/ui/ErrorBoundary.tsx`.

### Privacy & Redaction Guarantees
1. **Text Scrubbing (`redactSensitiveText`):** Automatically replaces URLs (`https://...`), `tok_*` public tokens, `Bearer ...` headers, email addresses, and phone numbers with `[REDACTED]` before any console log or transport dispatch.
2. **Route Masking (`sanitizeRoutePath`):** Strips query strings and hash fragments and masks dynamic customer order URLs (`/order/<token>`) to `/order/[public-token]`.
3. **Metadata Key Filtering (`sanitizeMonitoringContext`):** Redacts any metadata field matching `token|secret|password|key|email|phone|customer|file|document|url|signature|auth|cookie` and truncates non-sensitive string values to 160 characters.
4. **Safe Local No-Op Mode:** When `VITE_ERROR_MONITORING_DSN` is omitted (default in Phase 03), `errorMonitor.getStatus()` reports `{configured: false, mode: 'local-noop'}` and sends zero outbound network requests.

Verified by `/tests/monitoring.test.ts` (3/3 assertions passing).
