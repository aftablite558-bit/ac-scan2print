# AC Scan2Print — Phase 04: Document Retention & Verified Deletion Engine

**Document ID:** `P4-RET-08`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Sources:** `/supabase/migrations/202612110002_phase04_core_tables.sql`, `/supabase/functions/_shared/lifecycle.ts`, `/supabase/functions/_shared/handlers.ts`

---

## 1. Per-Order Deletion Manifest

Every customer-derived file or transient artifact created during an order is registered in `deletion_manifest_items` (`ORIGINAL_UPLOAD`, `PRINT_READY`, `PREVIEW`, `THUMBNAIL`, `TEMP_FRAGMENT`, `BRIDGE_CACHE`) with its target `storage_bucket`, opaque `storage_object_key`, `outcome` (`PENDING`, `DELETED`, `ALREADY_ABSENT`, `FAILED`, `ESCALATED`), `retry_count`, `next_retry_at`, `verified_absent_at`, and `deleted_at`.

---

## 2. Deletion Triggers & Hard Safeguards

Active storage objects are purged by `maintenance-cleanup` (authenticated strictly by constant-time `MAINTENANCE_WORKER_SECRET` verification) **only** under verified conditions:

1. **Rejected / Failed Validation (`validate-uploaded-document`):** Spoofed MIME/magic bytes, unprocessed `/Encrypt` PDFs (legitimate password-protected PDFs are decrypted locally in the browser and original encrypted buffers are cleared immediately), oversized/corrupt files, or infected scan results trigger immediate object deletion from `print-uploads-raw`.
2. **Abandoned Drafts (`2h`):** `DRAFT`, `READY_TO_SUBMIT`, `QUOTED`, or `VALIDATION_FAILED` orders past `draft_expires_at` (`draft_expiry_minutes = 120`) commit `EXPIRED` + `deletion_status = 'PENDING'` (both via `submit_print_order_tx` and `maintenance-cleanup`) and are purged on cleanup.
3. **Customer Pre-Dispatch Cancel (`CANCELLED`):** Transitioning a pre-claim order to `CANCELLED` marks `deletion_status = 'PENDING'` so its manifest items are purged immediately.
4. **Confirmed Physical Print (`PRINT_COMPLETED`):** `maintenance-cleanup` refuses to delete active files unless at least one job satisfies `isPhysicalCompletionConfirmed(job)` (`qz_ack_only === false && physical_completion_verified === true && status === 'COMPLETED'`). Uncertain or timed-out jobs (`PRINT_OUTCOME_UNCERTAIN` / `NEEDS_RECONCILIATION`) are never auto-deleted.

---

## 3. Verified Absence & Retry Backoff (`P1-DEC-09`)

- **Post-Delete Verification:** After calling `deletePrivateObject`, the worker calls `verifyPrivateObjectAbsent(bucket, key)` (`verify_absent` check). Only if absence is confirmed is `outcome` set to `'DELETED'` with `verified_absent_at` recorded; otherwise `OBJECT_STILL_PRESENT_AFTER_DELETE` triggers the retry path.
- **Finalizing `PURGED` (`canFinalizeOrderPurge`):** `print_orders.deletion_status` moves to `'PURGED'` (`purged_at` stamped) only when the manifest is non-empty and **every** item is `'DELETED'` or `'ALREADY_ABSENT'` with non-null `verified_absent_at`.
- **Bounded Backoff Schedule:** Up to **5** retries (`deletion_max_retries = 5`) at `[1, 5, 15, 60, 240]` minutes (`computeNextDeletionRetry`). On retry exhaustion, the item moves to `'ESCALATED'`, `order.deletion_status` moves to `'FAILED'`, and a `CRITICAL` `REPEATED_DELETION_FAILURE` alert is raised in `admin_notifications`.

---

## 4. Failed / Uncertain Retention & Metadata Purge (`180d`)

- **48-Hour Unresolved Escalation (`failed_uncertain_retention_hours = 48`):** Orders stuck in `PRINT_FAILED`, `PRINT_OUTCOME_UNCERTAIN`, or `PARTIALLY_PRINTED` past `retention_expires_at` raise a `CRITICAL` `RETENTION_DEADLINE_EXPIRED` alert for Super Admin action (no silent file deletion while print outcome is unresolved).
- **180-Day Minimal Metadata Retention (`audit_metadata_retention_days = 180`):** `purgeExpiredAuditMetadata` removes expired minimal operational rows past `metadata_purge_after`.
- **Platform Backup Disclosure:** Purging from live buckets and operational tables removes active customer-accessible and operator-accessible copies immediately; underlying cloud provider PostgreSQL WAL/PITR snapshots expire strictly on the host Supabase project's configured backup retention window.
