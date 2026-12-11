# AC Scan2Print — Phase 04: Private Supabase Storage Architecture

**Document ID:** `P4-STOR-04`  
**Config & Migration Sources:** `/supabase/config.toml`, `/supabase/migrations/202612110003_phase04_rls_and_storage.sql`, `/supabase/functions/_shared/validation.ts`

---

## 1. Private Storage Buckets

| Bucket ID | Public? | Max Object Size | Allowed MIME Types | Purpose |
|---|---|---|---|---|
| `print-uploads-raw` | `false` | 15 MiB (`15728640`) | `application/pdf`, `image/jpeg`, `image/png` | Short-lived private intake for original uploaded customer documents |
| `print-ready` | `false` | 15 MiB (`15728640`) | `application/pdf`, `image/jpeg`, `image/png` | Transient normalized print-ready payloads if needed prior to dispatch |
| `print-previews` | `false` | 15 MiB (`15728640`) | `application/pdf`, `image/jpeg`, `image/png` | Short-lived preview artifacts purged immediately after confirmed print |

- **Storage RLS:** `deny_anon_storage_objects_ac_scan2print` (`AS RESTRICTIVE`) prevents `anon` and `authenticated` from listing, reading, uploading, or deleting objects in any of the 3 buckets directly.
- **No Permanent Public URLs:** `create-draft-upload` generates short-lived signed upload URLs (`expiresInSeconds: 300`) via `service_role` only after Turnstile & quota checks pass.
- **Opaque Object Keys:** Keys follow `orders/<orderId>/<randomUuid>.<ext>` (`buildPrivateStorageObjectKey`), never exposing customer filenames in object paths.

---

## 2. Server-Side Upload Limits & Validation Pipeline (`P1-DEC-05`)

- Allowed formats locked: **PDF, JPG, PNG** (`%PDF-`, `FF D8 FF`, `89 50 4E 47` magic bytes verified server-side; spoofed extensions and MIME mismatches rejected and deleted immediately).
- **Encrypted / Password-Protected PDFs:** Detected and unlocked locally in the customer's browser via PDF.js (`src/lib/pdfProcessor.ts`); only the clean unencrypted PDF bytes (zero `/Encrypt` marker) are uploaded over HTTPS to `print-uploads-raw`, and passwords are never persisted or transmitted. Any direct/unprocessed raw `/Encrypt` PDF or truncated/corrupt PDF reaching the backend is rejected and purged immediately from `print-uploads-raw`.
- Limits enforced across both database check constraints and Edge Functions:
  - **5 files/order** max
  - **15 MB/file** max
  - **30 MB/order** max
  - **100 pages/order** max
  - **10 orders / 100 MB** daily rolling guest quota (`guest_rate_limit_windows` storing SHA-256 subject hash only)
