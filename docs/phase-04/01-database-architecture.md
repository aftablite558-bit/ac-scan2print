# AC Scan2Print — Phase 04: Database Architecture

**Document ID:** `P4-ARCH-01`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Target Platform:** Supabase PostgreSQL + Supabase Storage + Supabase Edge Functions  
**Phase 01 Preservation:** `P1-DEC-08` remains `PENDING` (zero fabricated hardware inventory/capabilities/completion signals).

---

## 1. Core Architectural Principles

1. **Zero Payment Structures:** No `payment_status`, `upi`, `utr`, `checkout`, or `payment_gateway` tables or columns exist anywhere in PostgreSQL. Quotes are stored strictly as immutable print-charge reference snapshots.
2. **One Super Admin Only:** `admin_identities` enforces `is_super_admin = TRUE` and a partial unique index `ux_single_active_super_admin` allowing strictly **one** active Super Admin row. No Staff role tables exist.
3. **Hardware-Agnostic Discovery Schema (`P1-DEC-08`):** `bridge_devices` and `printers` store discovered Windows printer queues and per-signal verification statuses (`VERIFIED`, `NOT_VERIFIED`, `UNKNOWN`, `NOT_SUPPORTED`) with zero fabricated printer rows.
4. **Defense-in-Depth Trust Boundary:** `anon` and `authenticated` roles are denied direct access across all 17 tables and all 3 private Storage buckets. All operations execute through validated Supabase Edge Functions (`service_role`).
5. **Version-Controlled Migrations:** Ordered, repeatable migrations in `/supabase/migrations/` (`202612110001` through `202612110004`) plus `/supabase/config.toml`.

---

## 2. Entity Domain Groups

| Domain Group | Tables | Responsibility |
|---|---|---|
| **A & B. Customer, Order & Document Management** | `guest_rate_limit_windows`, `guest_customers`, `print_orders`, `order_documents`, `print_jobs`, `order_status_history`, `deletion_manifest_items`, `outbox_events` | Anonymous guest quotas, optional name/phone (`P1-DEC-04`), idempotent orders, validated file metadata, immutable quotes, per-job print attempts, status audit trail, active purge tracking |
| **C. Printer & Bridge Management** | `bridge_devices`, `printers`, `printer_routing_rules` | Paired Windows PC Bridge state, auto-discovered Windows printer queues, verified capability flags, deterministic routing rules |
| **D. Admin, Settings, Pricing & Audit** | `admin_identities`, `shop_settings`, `pricing_rules`, `shop_qr_codes`, `admin_notifications`, `admin_audit_logs` | Single Super Admin allowlist, locked/configurable shop thresholds, exact-paise sheet rates, counter QR targets (`/quick-print`), alerts, immutable audit logs |
