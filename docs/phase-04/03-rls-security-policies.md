# AC Scan2Print — Phase 04: Row-Level Security & Access Control Policies

**Document ID:** `P4-RLS-03`  
**Migration Source:** `/supabase/migrations/202612110003_phase04_rls_and_storage.sql`

---

## 1. PostgreSQL RLS Strategy

1. **Privilege Revocation:** `REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;` ensures zero default grants exist for unauthenticated or client-role connections.
2. **Mandatory Forced RLS:** Every one of the 17 tables has both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` enabled.
3. **Explicit Deny-by-Default Policies:** Each table defines `deny_all_anon_<table>` (`FOR ALL TO anon, authenticated USING (false) WITH CHECK (false)`) and `service_role_full_<table>` (`FOR ALL TO service_role USING (true) WITH CHECK (true)`).
4. **RPC Execution Lock:** `SECURITY DEFINER` RPCs (`submit_print_order_tx`, `mark_stale_leases_for_reconciliation_tx`) revoke `EXECUTE` from `PUBLIC`, `anon`, and `authenticated` and grant `EXECUTE` strictly to `service_role`.

---

## 2. Boundary Enforcement Matrix

| Threat Vector | Server-Side Protection | Verified In |
|---|---|---|
| **Cross-customer order snooping** | Direct REST access denied via RLS; `get-order-status` hashes high-entropy `public_token` with SHA-256 (`>= 16` chars required) and strips `assigned_printer_id` / storage keys | `databaseSchema.test.ts`, `edgeFunctions.test.ts` |
| **Cross-draft document tampering** | `validate-uploaded-document` verifies `draft_session_hash` AND `doc.order_id === order.id` before processing | `edgeFunctions.test.ts` |
| **Client quote/price tampering** | `calculate-quote` & `submit_print_order_tx` ignore client amounts and compute exact paise solely from DB `pricing_rules` + validated `order_documents` | `backendLogic.test.ts`, `edgeFunctions.test.ts` |
| **Unauthorized Admin escalation** | `admin-operations` verifies Firebase RS256 JWKS (`aud`/`iss`/`exp`/signature) AND matches `admin_identities` single Super Admin allowlist; non-Admin Firebase users receive `403 Forbidden` | `edgeFunctions.test.ts` |
| **Bot/upload spam** | `create-draft-upload` verifies Cloudflare Turnstile token server-side against `TURNSTILE_SECRET_KEY` and enforces SHA-256 rolling daily guest quotas | `edgeFunctions.test.ts` |
| **Frontend key leakage** | `SUPABASE_SERVICE_ROLE_KEY` and `TURNSTILE_SECRET_KEY` reside exclusively in Supabase Edge Function Secrets; frontend `parseAppEnv` rejects secret keys in `VITE_*` | `env.test.ts` |
