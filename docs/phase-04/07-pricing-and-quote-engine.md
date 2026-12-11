# AC Scan2Print — Phase 04: Pricing & Quote Engine

**Document ID:** `P4-QUOTE-07`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Sources:** `/supabase/migrations/202612110002_phase04_core_tables.sql`, `/supabase/migrations/202612110004_phase04_db_functions_and_triggers.sql`, `/supabase/functions/_shared/pricing.ts`, `/supabase/functions/_shared/handlers.ts`

---

## 1. Exact Integer-Paise Storage & Math

- All unit rates (`pricing_rules.rate_paise_per_sheet`) and computed quotes (`print_orders.quoted_rate_paise`, `print_orders.quoted_total_paise`) are stored strictly as **non-negative integers in Indian paise** (`INTEGER CHECK >= 0`), eliminating floating-point drift and prohibiting whole-rupee rounding (`₹1.55` stays `155` paise, never rounded to `₹2.00`).
- **Locked Physical-Sheet Formula (`P1-DEC-07`):**
  - **Duplex (`DUPLEX`):**
    $$\text{physical\_sheets\_per\_copy} = \lceil \text{total\_pages} / 2 \rceil$$
    $$\text{total\_physical\_sheets} = \text{physical\_sheets\_per\_copy} \times \text{copies}$$
    $$\text{quoted\_total\_paise} = \text{total\_physical\_sheets} \times \text{rate\_paise\_per\_sheet}$$
  - **Single-Sided (`SINGLE`):**
    $$\text{physical\_sheets\_per\_copy} = \text{total\_pages}$$
    $$\text{total\_physical\_sheets} = \text{total\_pages} \times \text{copies}$$
    $$\text{quoted\_total\_paise} = \text{total\_physical\_sheets} \times \text{rate\_paise\_per\_sheet}$$
- Implemented identically in PostgreSQL (`calculate_print_quote_paise` + `submit_print_order_tx`) and TypeScript (`calculatePrintQuote` in `pricing.ts`).

---

## 2. Admin-Configurable Rates & Zero Invented Prices

- `pricing_rules` enforces one active rule per `(paper_size, color_mode, side_mode)` via partial unique index `ux_active_pricing_rule` (`WHERE is_active = TRUE AND effective_until IS NULL`).
- No fabricated or guessed print rates are seeded in migrations (`P1-DEC-07`). The Super Admin configures and updates rates through `/admin/pricing` -> `admin-operations` (`upsert_pricing_rule`), which writes an immutable `admin_audit_logs` entry.
- If a customer requests a combination without an active rule, `calculate-quote` returns `422 PRICING_RULE_UNAVAILABLE` and `submit_print_order_tx` aborts cleanly rather than guessing or substituting a fallback price.

---

## 3. Server-Side Authority & Immutable Snapshots

- Client requests never supply sheet rates or totals; `calculate-quote` and `submit_print_order_tx` compute quotes exclusively from verified `order_documents` page counts (`1..100`), `copies` (`1..50`), and active `pricing_rules`.
- On order submission, `submit_print_order_tx` freezes `quoted_rate_paise`, `quoted_total_paise`, `physical_sheets_per_copy`, `total_physical_sheets`, and `quote_snapshot` (`jsonb`) on `print_orders` so subsequent Admin rate edits never alter already-submitted orders.

---

## 4. Non-Payment Notice Contract

- Every calculated quote includes `quoteNotice = "Quote / print-charge reference only. No payment is collected by this website."` (`QUOTE_NON_PAYMENT_NOTICE`).
- No checkout, payment status, UPI, UTR, or payment gateway fields or endpoints exist anywhere in Phase 04.
