# AC Scan2Print — Phase 04: Database Schema & Migration Reference

**Document ID:** `P4-SCHEMA-02`  
**Migrations Directory:** `/supabase/migrations/`

---

## 1. Ordered Migration Files

1. `202612110001_phase04_extensions_and_enums.sql` — Installs `pgcrypto` and creates all 14 PostgreSQL enums (`order_status`, `collection_status`, `print_job_status`, `deletion_status`, `document_processing_status`, `capability_support`, `verification_signal_status`, `print_color_mode`, `print_side_mode`, `bridge_device_status`, `notification_severity`, `actor_type`, `storage_object_kind`, `deletion_outcome`).
2. `202612110002_phase04_core_tables.sql` — Creates all 17 tables, foreign keys, check constraints, unique partial indexes, and performance indexes, and seeds the singleton `shop_settings` row with locked Phase 01 defaults.
3. `202612110003_phase04_rls_and_storage.sql` — Revokes public privileges, enables & forces RLS on all 17 tables, applies deny-all policies for `anon`/`authenticated`, provisions 3 private Storage buckets, and locks `storage.objects`.
4. `202612110004_phase04_db_functions_and_triggers.sql` — Creates `set_updated_at()`, `prevent_audit_log_mutation()`, `calculate_print_quote_paise()`, `submit_print_order_tx()`, and `mark_stale_leases_for_reconciliation_tx()`.
5. `202612110005_phase04_security_and_scan_hardening.sql` — Adds `'NOT_SCANNED'` status constraint on `order_documents`, adds `shop_settings.require_malware_scan BOOLEAN NOT NULL DEFAULT FALSE` (owner final no-AV policy), enforces order-scoped `idempotency_key`, and updates `submit_print_order_tx()` to commit `EXPIRED` + `deletion_status = 'PENDING'` + `order_status_history` cleanly without rolling back via `RAISE EXCEPTION`.

---

## 2. Key Tables & Enforced Constraints

- **`admin_identities`:** `firebase_uid` (UNIQUE), `email` (UNIQUE), `is_super_admin` (`CHECK (is_super_admin = TRUE)`), partial unique index `ux_single_active_super_admin`.
- **`shop_settings`:** Singleton (`id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE)`), `allowed_formats = ['PDF','JPG','PNG']`, `max_files_per_order = 5`, `max_file_size_bytes = 15728640`, `max_order_size_bytes = 31457280`, `max_pages_per_order = 100`, `max_copies = 50`, `daily_guest_max_orders = 10`, `daily_guest_max_bytes = 104857600`, `draft_expiry_minutes = 120`, `failed_uncertain_retention_hours = 48`, `stuck_job_lease_minutes = 5`, `max_auto_retries_confirmed_failure = 2`, `deletion_max_retries = 5`, `deletion_backoff_minutes = [1,5,15,60,240]`, `audit_metadata_retention_days = 180`, `require_malware_scan = FALSE` (`0005`). Contact columns remain `NULL` (`P1-DEC-10`).
- **`pricing_rules`:** Exact integer `rate_paise_per_sheet >= 0`; unique active rule index `ux_active_pricing_rule`. Zero pre-seeded fake rates.
- **`printers` & `printer_routing_rules`:** Default `supports_color = 'UNKNOWN'`, `supports_duplex = 'UNKNOWN'`, `physical_completion_signal = 'NOT_VERIFIED'`, `ux_single_default_printer` partial unique index, `idx_routing_rules_lookup`.
- **`print_orders` & `order_documents`:** High-entropy `public_token_hash` & `draft_session_hash` (SHA-256), `idempotency_key` (UNIQUE, order-scoped in `0005`), truthful `malware_scan_status` (`'NOT_SCANNED'` when unscanned), MIME & size checks (`<= 15728640` per file, `<= 31457280` per order), page checks (`<= 100`), copy checks (`1..50`).
- **`print_jobs`:** `qz_ack_only` defaults `TRUE`, `physical_completion_verified` defaults `FALSE`, `auto_retry_count` constrained `0..2`.
- **`deletion_manifest_items`:** Tracks every object kind (`ORIGINAL_UPLOAD`, `PRINT_READY`, `PREVIEW`, `THUMBNAIL`, `TEMP_FRAGMENT`, `BRIDGE_CACHE`), `retry_count` `0..5`, `verified_absent_at`.
- **`admin_audit_logs`:** Protected by `BEFORE UPDATE OR DELETE` trigger `trg_immutable_admin_audit_logs`.
