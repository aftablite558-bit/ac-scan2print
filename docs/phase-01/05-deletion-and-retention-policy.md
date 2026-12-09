# AC Scan2Print — Phase 01: Immediate Post-Print Purge & Retention Policy

**Document Status:** Approved Configurable Defaults Recorded (`P1-DEC-09`)  
**Phase:** PHASE 01 — Product Discovery and Scope Lock (Task 11)  
**Source Authorities:** Architecture MD §0, §0.1 #7–10, §12, §13, §15 (Phase 01 Task 11, Phase 08, Phase 13), §19.2–19.3, §19.8

---

## 1. Core Privacy Principle

AC Scan2Print is a **transient print pipeline, not a cloud document archive**. All uploaded documents reside in private Supabase Storage under random internal object keys (never raw customer filenames) and are bound to a per-order **Deletion Manifest**.

---

## 2. Deletion Manifest Scope (Every Derived & Source Object)

Every order's Deletion Manifest tracks all objects created during upload, validation, and print preparation:
1. Original uploaded file(s) (`PDF`, `JPG`, `PNG`) in private Supabase Storage.
2. Normalized / converted print-ready PDF or rasterized page files.
3. Generated document previews and thumbnails (if any).
4. Temporary processing fragments or server scratch objects.
5. App-owned temporary cached files inside the Windows Local Print Bridge cache (note: active Windows OS spooler files are managed solely by the Windows Print Spooler and never manually deleted mid-job).

---

## 3. Immediate Post-Print Purge Trigger & Verification

1. **Trusted Trigger:** Purge runs **only** after a verified, non-duplicate `PRINT_COMPLETED` event matching the expected `print_job_id` and authenticated `device_id`.
2. **Idempotent Execution:** Purge worker iterates every object in the Deletion Manifest, deletes each object from active Supabase Storage, and signals the Local Bridge to clean app-owned local cache copies.
3. **Active-Storage Verification:** Worker verifies each object's absence in active Storage before marking the deletion job `PURGED`.
4. **Order Completion Gate:** Order transitions to `COMPLETED` **only after** both `PRINT_COMPLETED` and verified active-storage `PURGED` succeed.
5. **Failure Handling:** If any object fails deletion:
   - Mark `PARTIAL_FAILURE` / `DELETION_FAILED` (`DELETION_PENDING` / `RETRY_SCHEDULED`).
   - Alert Super Admin in `/admin/files` and `/admin/notifications`.
   - Retry automatically up to **5 attempts** with exponential backoff (`1m, 5m, 15m, 1h, 4h`) (`P1-DEC-09`).

---

## 4. Retention Policy Matrix (`P1-DEC-09` Approved Configurable Defaults)

| Data / Object Category | Retention Behaviour | Approved Default (`P1-DEC-09`, Admin-Editable) | Post-Purge Retained Record |
|---|---|---|---|
| **Confirmed Printed Orders (`PRINT_COMPLETED`)** | Immediate purge of all source + derived active-storage objects and Bridge app cache. | Immediate (automated upon `PRINT_COMPLETED`) | Minimal metadata only: order reference, `public_token` hash/ref, print settings, quote snapshot, timestamps, job state, object-level deletion audit (zero bytes/text/previews). |
| **Abandoned Drafts (`DRAFT` / `VALIDATION_FAILED`)** | Automatic expiry and storage purge when guest abandons flow before submission. | **2 hours** | Draft expiry event log only (no file bytes/names). |
| **Failed / Uncertain Print Jobs (`PRINT_FAILED`, `PRINT_OUTCOME_UNCERTAIN`, `NEEDS_RECONCILIATION`)** | **Do not delete prematurely.** Retain privately for safe Admin reconciliation or authorized retry. Once reconciled as printed -> immediate purge. If unresolved past deadline -> follow configured cancellation & purge policy and log outcome. | **48 hours** | Minimal audit record + reconciliation/expiry reason. |
| **Deletion Retry Window** | Bounded automatic retries before Admin escalation. | **Up to 5 retries** with exponential backoff (`1m, 5m, 15m, 1h, 4h`) | Object identifier + error category (never file content). |
| **Raw IP / Rate-Limit Metadata** | Retained only as long as required for abuse throttling. | Rolling rate-limit window only (no long-term raw IP retention; per Arch §19.2) | Aggregated counters only. |
| **Minimal Order Metadata & Audit Logs** | Non-document business/audit record retained for shop order history & operational tracking. | **180 days** | No file bytes, extracted text, thumbnails, or previews. |

---

## 5. Honest Provider & Hardware Backup Limitation Notice (Arch §12, §19.3)

The customer privacy notice and Admin policy must explicitly state:
- Active application storage and app-managed Bridge caches are permanently purged and verified absent after confirmed printing.
- Automated platform database/storage snapshots, disaster-recovery backups (if enabled), Windows Print Spooler OS retention, or internal printer RAM/buffers may retain transient copies until their independent retention cycle overwrites or expires them. The application does not claim instantaneous erasure from external provider backups or printer internal memory.
