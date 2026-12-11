# AC Scan2Print — Phase 04: Order, Print Job & Deletion Lifecycle

**Document ID:** `P4-LIFE-06`  
**Phase:** PHASE 04 — Database & Backend Foundation  
**Sources:** `/supabase/migrations/202612110001_phase04_extensions_and_enums.sql`, `/supabase/migrations/202612110004_phase04_db_functions_and_triggers.sql`, `/supabase/functions/_shared/types.ts`, `/supabase/functions/_shared/lifecycle.ts`, `/supabase/functions/_shared/routing.ts`, `/supabase/functions/_shared/handlers.ts`

---

## 1. Separated Lifecycle Axes

AC Scan2Print separates customer-visible order progress, physical counter collection, technical print-job execution, and storage deletion across four independent PostgreSQL enums:

1. **Order Lifecycle (`order_status` — 22 states):**
   - Intake & quoting: `DRAFT`, `VALIDATING`, `READY_TO_SUBMIT`, `QUOTED`, `VALIDATION_FAILED`
   - Submission & routing: `SUBMITTED`, `QUEUED`, `ROUTING_BLOCKED`, `BRIDGE_OFFLINE`, `PRINTER_OFFLINE`
   - Execution & exceptions: `DISPATCHED`, `PRINTING`, `PRINT_FAILED`, `PARTIALLY_PRINTED`, `PRINT_OUTCOME_UNCERTAIN`
   - Completion & cleanup: `PRINT_COMPLETED`, `DOCUMENTS_PURGING`, `COMPLETED`, `DELETION_PENDING`, `DELETION_FAILED`, `CANCELLED`, `EXPIRED`
2. **Physical Collection (`collection_status` — 3 states):** `NOT_READY` -> `READY_FOR_COLLECTION` -> `COLLECTED` (`admin-operations` `mark_order_collected`). Physical collection updates never prematurely trigger or mask document deletion states.
3. **Print Job Attempts (`print_job_status` — 12 states):** `CREATED`, `READY`, `QUEUED`, `CLAIMED`, `DISPATCHED_TO_BRIDGE`, `SUBMITTED_TO_QZ`, `PRINTING`, `COMPLETED`, `FAILED`, `TIMED_OUT`, `NEEDS_RECONCILIATION`, `CANCELLED`.
4. **Storage Deletion (`deletion_status` — 7 states):** `NOT_READY`, `PENDING`, `IN_PROGRESS`, `PURGED`, `PARTIAL_FAILURE`, `FAILED`, `RETRY_SCHEDULED`.

---

## 2. Customer Cancellation & Post-Claim Lock

- Implemented in `canCustomerCancelOrder` (`lifecycle.ts`) and enforced by `POST /get-order-status` (`action: 'cancel'`).
- **Allowed Pre-Dispatch:** Orders in `DRAFT`, `VALIDATING`, `READY_TO_SUBMIT`, `QUOTED`, `SUBMITTED`, `QUEUED`, `ROUTING_BLOCKED`, `PRINTER_OFFLINE`, or `BRIDGE_OFFLINE` when **no** associated `print_jobs` row is in `CLAIMED`, `DISPATCHED_TO_BRIDGE`, `SUBMITTED_TO_QZ`, `PRINTING`, or `COMPLETED`.
- **Blocked Post-Claim (`409 CANCELLATION_BLOCKED`):** Once a bridge claims a job (`CLAIMED`+) or printing starts, online cancellation is rejected with plain-language instructions to speak with the Aman Computer counter.

---

## 3. Deterministic Printer Routing & Guardrails (`routing.ts` + `submit_print_order_tx`)

- Matches active `printer_routing_rules` ordered by `priority ASC` for `(paper_size, color_mode, side_mode)` against verified online/enabled `printers`.
- **No Silent Colour Downgrade:** A printer with `supports_color = 'NO'` can never accept a `COLOUR` order.
- **No Guessing on `UNKNOWN`:** Printers reporting `supports_color = 'UNKNOWN'` or `supports_duplex = 'UNKNOWN'` (including unassigned `P1-DEC-08` hardware) are never assigned matching jobs; orders transition cleanly to `ROUTING_BLOCKED` or `PRINTER_OFFLINE` with an explicit `routing_block_reason`.

---

## 4. QZ Tray Ack Non-Proof & `P1-DEC-08` Preservation

- Every `print_jobs` row defaults to `qz_ack_only = TRUE` and `physical_completion_verified = FALSE`.
- `isPhysicalCompletionConfirmed` returns `false` whenever `qz_ack_only = TRUE` or `status !== 'COMPLETED'` (including `SUBMITTED_TO_QZ`).
- Because `P1-DEC-08` physical hardware inventory and printer-side completion signals remain **PENDING**, the backend never deletes active documents automatically on QZ acknowledgment alone; physical completion requires an explicitly verified bridge/spooler signal or Super Admin physical verification (`admin-operations` `reconcile_uncertain_job` with `CONFIRM_PRINTED_PHYSICALLY` + written reason).

---

## 5. Stuck-Job Leases & Retry Policy (`P1-DEC-09`)

- **5-Minute Lease Timeout (`stuck_job_lease_minutes = 5`):** Both SQL RPC `mark_stale_leases_for_reconciliation_tx()` and `handleMaintenanceCleanup` transition expired `CLAIMED` / `DISPATCHED_TO_BRIDGE` / `SUBMITTED_TO_QZ` / `PRINTING` jobs to `NEEDS_RECONCILIATION` (`failure_category = 'LEASE_TIMEOUT'`) and move the parent order to `PRINT_OUTCOME_UNCERTAIN` with a `WARNING` admin alert.
- **Confirmed Failure vs Uncertain Retry Policy (`canAutoRetryPrintJob`):**
  - Confirmed pre-print failure (`FAILED`): max **2** automatic retries (`max_auto_retries_confirmed_failure = 2`).
  - Uncertain/timed-out outcomes (`NEEDS_RECONCILIATION` / `TIMED_OUT`): **0** automatic retries — requires Super Admin inspection (`CONFIRM_PRINTED_PHYSICALLY` or `AUTHORIZE_SAFE_REPRINT`, blocked with `409 DOCUMENTS_ALREADY_PURGED` if documents were already purged).
