/**
 * AC Scan2Print — Order, Print Job & Deletion Lifecycle Rules (Phase 04)
 * Authority: Architecture MD §8, §12, §19.3-§19.8; Phase 01 P1-DEC-09
 */

import type {
  DeletionManifestItemRecord,
  OrderStatus,
  PrintJobRecord,
  PrintJobStatus,
  ShopSettingsConfig,
} from './types.ts';

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  DRAFT: [
    'VALIDATING',
    'READY_TO_SUBMIT',
    'QUOTED',
    'VALIDATION_FAILED',
    'CANCELLED',
    'EXPIRED',
  ],
  VALIDATING: [
    'READY_TO_SUBMIT',
    'QUOTED',
    'VALIDATION_FAILED',
    'CANCELLED',
    'EXPIRED',
  ],
  READY_TO_SUBMIT: [
    'QUOTED',
    'SUBMITTED',
    'QUEUED',
    'ROUTING_BLOCKED',
    'PRINTER_OFFLINE',
    'CANCELLED',
    'EXPIRED',
  ],
  QUOTED: [
    'SUBMITTED',
    'QUEUED',
    'ROUTING_BLOCKED',
    'PRINTER_OFFLINE',
    'CANCELLED',
    'EXPIRED',
  ],
  SUBMITTED: [
    'QUEUED',
    'ROUTING_BLOCKED',
    'PRINTER_OFFLINE',
    'BRIDGE_OFFLINE',
    'CANCELLED',
  ],
  QUEUED: [
    'DISPATCHED',
    'ROUTING_BLOCKED',
    'PRINTER_OFFLINE',
    'BRIDGE_OFFLINE',
    'CANCELLED',
  ],
  DISPATCHED: [
    'PRINTING',
    'PRINT_FAILED',
    'PRINT_OUTCOME_UNCERTAIN',
    'PARTIALLY_PRINTED',
    'PRINT_COMPLETED',
  ],
  PRINTING: [
    'PRINT_COMPLETED',
    'PRINT_FAILED',
    'PRINT_OUTCOME_UNCERTAIN',
    'PARTIALLY_PRINTED',
  ],
  PRINT_COMPLETED: ['DOCUMENTS_PURGING', 'DELETION_PENDING'],
  DOCUMENTS_PURGING: ['COMPLETED', 'DELETION_PENDING', 'DELETION_FAILED'],
  COMPLETED: [],
  VALIDATION_FAILED: ['DRAFT', 'EXPIRED', 'CANCELLED'],
  ROUTING_BLOCKED: ['QUEUED', 'CANCELLED', 'EXPIRED'],
  BRIDGE_OFFLINE: ['QUEUED', 'DISPATCHED', 'CANCELLED', 'EXPIRED'],
  PRINTER_OFFLINE: ['QUEUED', 'DISPATCHED', 'CANCELLED', 'EXPIRED'],
  PRINT_FAILED: ['QUEUED', 'CANCELLED', 'EXPIRED'],
  PARTIALLY_PRINTED: ['QUEUED', 'PRINT_COMPLETED', 'CANCELLED', 'EXPIRED'],
  PRINT_OUTCOME_UNCERTAIN: [
    'PRINT_COMPLETED',
    'QUEUED',
    'CANCELLED',
    'EXPIRED',
  ],
  DELETION_PENDING: ['DOCUMENTS_PURGING', 'COMPLETED', 'DELETION_FAILED'],
  DELETION_FAILED: ['DOCUMENTS_PURGING', 'COMPLETED'],
  CANCELLED: ['DOCUMENTS_PURGING', 'DELETION_PENDING'],
  EXPIRED: ['DOCUMENTS_PURGING', 'DELETION_PENDING'],
};

export function canTransitionOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

const CUSTOMER_CANCELLABLE_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  'DRAFT',
  'VALIDATING',
  'READY_TO_SUBMIT',
  'QUOTED',
  'SUBMITTED',
  'QUEUED',
  'ROUTING_BLOCKED',
  'PRINTER_OFFLINE',
  'BRIDGE_OFFLINE',
]);

const DISPATCHED_OR_ACTIVE_JOB_STATUSES: ReadonlySet<PrintJobStatus> = new Set([
  'CLAIMED',
  'DISPATCHED_TO_BRIDGE',
  'SUBMITTED_TO_QZ',
  'PRINTING',
  'COMPLETED',
]);

export function canCustomerCancelOrder(
  orderStatus: OrderStatus,
  jobs: readonly Pick<PrintJobRecord, 'status'>[],
): {allowed: boolean; reason: string | null} {
  if (!CUSTOMER_CANCELLABLE_ORDER_STATUSES.has(orderStatus)) {
    return {
      allowed: false,
      reason:
        'Order has already been sent for printing or finalized and can no longer be cancelled online.',
    };
  }
  const hasClaimedJob = jobs.some((j) =>
    DISPATCHED_OR_ACTIVE_JOB_STATUSES.has(j.status),
  );
  if (hasClaimedJob) {
    return {
      allowed: false,
      reason:
        'Print job has already been claimed by the shop print bridge — please speak with the Aman Computer counter.',
    };
  }
  return {allowed: true, reason: null};
}

/**
 * Critical Physical Completion Gate (Arch §0.1 #11, P1-DEC-08):
 * A submitted QZ Tray job (`qzAckOnly === true` or `SUBMITTED_TO_QZ`) is NEVER proof
 * of physical printing and MUST NEVER trigger document deletion.
 */
export function isPhysicalCompletionConfirmed(job: {
  qz_ack_only: boolean;
  physical_completion_verified: boolean;
  status: PrintJobStatus;
}): boolean {
  if (job.qz_ack_only) {
    return false;
  }
  return (
    job.physical_completion_verified === true && job.status === 'COMPLETED'
  );
}

/**
 * Retry Policy (P1-DEC-09):
 * - Maximum 2 automatic retries ONLY for confirmed non-printed failures (`FAILED`).
 * - ZERO automatic retries for uncertain/timed-out outcomes (`NEEDS_RECONCILIATION` / `TIMED_OUT`).
 */
export function canAutoRetryPrintJob(
  job: Pick<PrintJobRecord, 'status' | 'auto_retry_count'>,
  settings: ShopSettingsConfig,
): boolean {
  if (job.status !== 'FAILED') {
    return false;
  }
  return job.auto_retry_count < settings.max_auto_retries_confirmed_failure;
}

export function isDraftExpired(
  draftExpiresAtIso: string,
  now: Date = new Date(),
): boolean {
  return Date.parse(draftExpiresAtIso) <= now.getTime();
}

export function isJobLeaseExpired(
  leaseExpiresAtIso: string | null,
  now: Date = new Date(),
): boolean {
  if (!leaseExpiresAtIso) {
    return false;
  }
  return Date.parse(leaseExpiresAtIso) <= now.getTime();
}

export function isUnresolvedRetentionExpired(
  retentionExpiresAtIso: string | null,
  now: Date = new Date(),
): boolean {
  if (!retentionExpiresAtIso) {
    return false;
  }
  return Date.parse(retentionExpiresAtIso) <= now.getTime();
}

/**
 * Exponential Backoff Schedule (P1-DEC-09):
 * Up to 5 deletion retries with backoff [1m, 5m, 15m, 60m, 240m].
 */
export function computeNextDeletionRetry(
  currentRetryCount: number,
  settings: ShopSettingsConfig,
  now: Date = new Date(),
): {
  exhausted: boolean;
  nextRetryCount: number;
  nextRetryAtIso: string | null;
} {
  const nextRetryCount = currentRetryCount + 1;
  if (nextRetryCount > settings.deletion_max_retries) {
    return {
      exhausted: true,
      nextRetryCount: currentRetryCount,
      nextRetryAtIso: null,
    };
  }
  const schedule = settings.deletion_backoff_minutes;
  const idx = Math.min(nextRetryCount - 1, schedule.length - 1);
  const delayMinutes = schedule[idx] ?? 240;
  const nextDate = new Date(now.getTime() + delayMinutes * 60_000);
  return {
    exhausted: false,
    nextRetryCount,
    nextRetryAtIso: nextDate.toISOString(),
  };
}

export function canFinalizeOrderPurge(
  orderStatus: OrderStatus,
  manifestItems: readonly Pick<
    DeletionManifestItemRecord,
    'outcome' | 'verified_absent_at'
  >[],
): boolean {
  const purgePermittedStates: ReadonlySet<OrderStatus> = new Set([
    'PRINT_COMPLETED',
    'DOCUMENTS_PURGING',
    'DELETION_PENDING',
    'DELETION_FAILED',
    'CANCELLED',
    'EXPIRED',
  ]);

  if (!purgePermittedStates.has(orderStatus)) {
    return false;
  }
  if (manifestItems.length === 0) {
    return false;
  }
  return manifestItems.every(
    (item) =>
      (item.outcome === 'DELETED' || item.outcome === 'ALREADY_ABSENT') &&
      Boolean(item.verified_absent_at),
  );
}
