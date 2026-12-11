import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canAutoRetryPrintJob,
  canCustomerCancelOrder,
  canFinalizeOrderPurge,
  computeNextDeletionRetry,
  isPhysicalCompletionConfirmed,
} from '../supabase/functions/_shared/lifecycle.ts';
import {
  calculatePrintQuote,
  findActivePricingRule,
  formatPaiseToInr,
} from '../supabase/functions/_shared/pricing.ts';
import {matchDeterministicPrinterRule} from '../supabase/functions/_shared/routing.ts';
import {DEFAULT_SHOP_SETTINGS} from '../supabase/functions/_shared/types.ts';
import {
  buildPrivateStorageObjectKey,
  checkDailyGuestQuota,
  inspectUploadedFileBytes,
  validateOrderAggregateLimits,
} from '../supabase/functions/_shared/validation.ts';

function makeMinimalPdfBytes(
  pagesCount: number,
  encrypted = false,
): Uint8Array {
  const pageObjects = Array.from(
    {length: pagesCount},
    (_, i) => `${i + 3} 0 obj << /Type /Page >> endobj`,
  ).join('\n');
  const encryptPart = encrypted ? '<< /Encrypt 99 0 R >>' : '';
  const raw = `%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n2 0 obj << /Type /Pages /Count ${pagesCount} >> endobj\n${pageObjects}\n${encryptPart}\ntrailer\n%%EOF`;
  return new TextEncoder().encode(raw);
}

test('calculatePrintQuote enforces CEIL(total_pages/2) for odd-page Duplex in exact paise with zero rupee rounding', () => {
  // 3 pages, 2 copies, Duplex at 125 paise/sheet -> CEIL(3/2)*2*125 = 4 * 125 = 500 paise (₹5.00)
  const oddDuplex = calculatePrintQuote({
    paperSize: 'a4',
    colorMode: 'BW',
    sideMode: 'DUPLEX',
    totalPages: 3,
    copies: 2,
    ratePaisePerSheet: 125,
  });
  assert.equal(oddDuplex.paperSize, 'A4');
  assert.equal(oddDuplex.physicalSheetsPerCopy, 2);
  assert.equal(oddDuplex.totalPhysicalSheets, 4);
  assert.equal(oddDuplex.quotedTotalPaise, 500);
  assert.equal(oddDuplex.formattedTotalInr, '₹5.00');

  // Exact paise non-whole-rupee check: 1 page * 1 copy * 155 paise = 155 paise (₹1.55)
  const fractional = calculatePrintQuote({
    paperSize: 'A4',
    colorMode: 'BW',
    sideMode: 'DUPLEX',
    totalPages: 1,
    copies: 1,
    ratePaisePerSheet: 155,
  });
  assert.equal(fractional.physicalSheetsPerCopy, 1);
  assert.equal(fractional.quotedTotalPaise, 155);
  assert.equal(fractional.formattedTotalInr, '₹1.55');

  // Single-sided 5 pages * 3 copies * 75 paise = 15 * 75 = 1125 paise
  const single = calculatePrintQuote({
    paperSize: 'A4',
    colorMode: 'COLOUR',
    sideMode: 'SINGLE',
    totalPages: 5,
    copies: 3,
    ratePaisePerSheet: 75,
  });
  assert.equal(single.physicalSheetsPerCopy, 5);
  assert.equal(single.totalPhysicalSheets, 15);
  assert.equal(single.quotedTotalPaise, 1125);
  assert.equal(formatPaiseToInr(1125), '₹11.25');

  assert.throws(() =>
    calculatePrintQuote({
      paperSize: 'A4',
      colorMode: 'BW',
      sideMode: 'SINGLE',
      totalPages: 101,
      copies: 1,
      ratePaisePerSheet: 100,
    }),
  );
  assert.throws(() =>
    calculatePrintQuote({
      paperSize: 'A4',
      colorMode: 'BW',
      sideMode: 'SINGLE',
      totalPages: 1,
      copies: 51,
      ratePaisePerSheet: 100,
    }),
  );

  const rule = findActivePricingRule(
    [
      {
        id: 'r1',
        paper_size: 'A4',
        color_mode: 'BW',
        side_mode: 'DUPLEX',
        rate_paise_per_sheet: 125,
        is_active: true,
        effective_from: '2026-01-01T00:00:00Z',
        effective_until: null,
      },
    ],
    'a4',
    'BW',
    'DUPLEX',
    new Date('2026-12-11T00:00:00Z'),
  );
  assert.equal(rule?.rate_paise_per_sheet, 125);
});

test('inspectUploadedFileBytes validates PDF/JPG/PNG magic bytes, blocks spoofed/encrypted/oversize files, and counts pages', () => {
  const validPdf = inspectUploadedFileBytes(
    makeMinimalPdfBytes(4, false),
    'application/pdf',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(validPdf.valid, true);
  assert.equal(validPdf.pageCount, 4);

  const encryptedPdf = inspectUploadedFileBytes(
    makeMinimalPdfBytes(2, true),
    'application/pdf',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(encryptedPdf.valid, false);
  assert.equal(encryptedPdf.errorCode, 'PASSWORD_PROTECTED_PDF');

  const spoofed = inspectUploadedFileBytes(
    new TextEncoder().encode('MZ fake executable pretending to be pdf'),
    'application/pdf',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(spoofed.valid, false);
  assert.equal(spoofed.errorCode, 'UNSUPPORTED_FORMAT');

  const jpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const validJpg = inspectUploadedFileBytes(
    jpegBytes,
    'image/jpeg',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(validJpg.valid, true);
  assert.equal(validJpg.pageCount, 1);

  const mimeMismatch = inspectUploadedFileBytes(
    jpegBytes,
    'application/pdf',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(mimeMismatch.valid, false);
  assert.equal(mimeMismatch.errorCode, 'MIME_MISMATCH');

  const pngBytes = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const validPng = inspectUploadedFileBytes(
    pngBytes,
    'image/png',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(validPng.valid, true);

  // Aggregate & guest quota limits
  const aggFail = validateOrderAggregateLimits(
    [
      {byte_size: 10_000_000, page_count: 25},
      {byte_size: 10_000_000, page_count: 25},
      {byte_size: 10_000_000, page_count: 25},
    ],
    5_000_000,
    10,
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(aggFail.allowed, false);
  assert.equal(aggFail.errorCode, 'ORDER_SIZE_EXCEEDED');

  const quotaFail = checkDailyGuestQuota(10, 1000, 1000, DEFAULT_SHOP_SETTINGS);
  assert.equal(quotaFail.allowed, false);
  assert.equal(quotaFail.errorCode, 'DAILY_ORDER_QUOTA_EXCEEDED');

  const objKey = buildPrivateStorageObjectKey('order-123', 'pdf', 'uuid-999');
  assert.equal(objKey, 'orders/order-123/uuid-999.pdf');
});

test('matchDeterministicPrinterRule refuses silent COLOUR->BW downgrade and UNKNOWN capabilities', () => {
  const bwOnlyPrinter = {
    id: 'p-bw',
    bridge_device_id: 'b1',
    admin_display_name: 'Counter Laser',
    windows_printer_name: 'QUEUE_BW',
    driver_name: 'Generic',
    connection_type: 'USB' as const,
    supported_paper_sizes: ['A4'],
    supports_color: 'NO' as const,
    supports_duplex: 'UNKNOWN' as const,
    is_default: true,
    is_enabled: true,
    is_online: true,
    physical_completion_signal: 'NOT_VERIFIED' as const,
  };

  const blocked = matchDeterministicPrinterRule(
    {paperSize: 'A4', colorMode: 'COLOUR', sideMode: 'SINGLE'},
    [
      {
        id: 'rule-1',
        priority: 1,
        paper_size: 'A4',
        color_mode: 'COLOUR',
        side_mode: 'SINGLE',
        primary_printer_id: 'p-bw',
        fallback_printer_id: null,
        allow_duplex_fallback_to_single: false,
        is_active: true,
      },
    ],
    [bwOnlyPrinter],
  );
  assert.equal(blocked.outcome, 'ROUTING_BLOCKED');

  const matched = matchDeterministicPrinterRule(
    {paperSize: 'A4', colorMode: 'BW', sideMode: 'SINGLE'},
    [
      {
        id: 'rule-2',
        priority: 1,
        paper_size: 'A4',
        color_mode: 'BW',
        side_mode: 'SINGLE',
        primary_printer_id: 'p-bw',
        fallback_printer_id: null,
        allow_duplex_fallback_to_single: false,
        is_active: true,
      },
    ],
    [bwOnlyPrinter],
  );
  assert.equal(matched.outcome, 'MATCHED_ONLINE');
  assert.equal(matched.printer?.id, 'p-bw');
});

test('lifecycle enforces QZ ack non-proof, zero retry on uncertain outcomes, backoff schedule, and verified purge', () => {
  // QZ submitted / ack only is NEVER completion proof
  assert.equal(
    isPhysicalCompletionConfirmed({
      qz_ack_only: true,
      physical_completion_verified: true,
      status: 'COMPLETED',
    }),
    false,
  );
  assert.equal(
    isPhysicalCompletionConfirmed({
      qz_ack_only: false,
      physical_completion_verified: true,
      status: 'SUBMITTED_TO_QZ',
    }),
    false,
  );
  assert.equal(
    isPhysicalCompletionConfirmed({
      qz_ack_only: false,
      physical_completion_verified: true,
      status: 'COMPLETED',
    }),
    true,
  );

  // Max 2 auto-retries on confirmed FAILED; 0 on NEEDS_RECONCILIATION
  assert.equal(
    canAutoRetryPrintJob(
      {status: 'FAILED', auto_retry_count: 1},
      DEFAULT_SHOP_SETTINGS,
    ),
    true,
  );
  assert.equal(
    canAutoRetryPrintJob(
      {status: 'FAILED', auto_retry_count: 2},
      DEFAULT_SHOP_SETTINGS,
    ),
    false,
  );
  assert.equal(
    canAutoRetryPrintJob(
      {status: 'NEEDS_RECONCILIATION', auto_retry_count: 0},
      DEFAULT_SHOP_SETTINGS,
    ),
    false,
  );

  // Customer cancellation allowed pre-dispatch, blocked post-claim
  assert.equal(
    canCustomerCancelOrder('QUEUED', [{status: 'QUEUED'}]).allowed,
    true,
  );
  assert.equal(
    canCustomerCancelOrder('QUEUED', [{status: 'CLAIMED'}]).allowed,
    false,
  );

  // Backoff [1, 5, 15, 60, 240] and max 5 retries
  const base = new Date('2026-12-11T10:00:00.000Z');
  const r1 = computeNextDeletionRetry(0, DEFAULT_SHOP_SETTINGS, base);
  assert.equal(r1.exhausted, false);
  assert.equal(r1.nextRetryCount, 1);
  assert.equal(r1.nextRetryAtIso, '2026-12-11T10:01:00.000Z');

  const r5 = computeNextDeletionRetry(4, DEFAULT_SHOP_SETTINGS, base);
  assert.equal(r5.exhausted, false);
  assert.equal(r5.nextRetryAtIso, '2026-12-11T14:00:00.000Z');

  const r6 = computeNextDeletionRetry(5, DEFAULT_SHOP_SETTINGS, base);
  assert.equal(r6.exhausted, true);

  // Finalizing purge requires verified absence on ALL manifest items
  assert.equal(
    canFinalizeOrderPurge('PRINT_COMPLETED', [
      {outcome: 'DELETED', verified_absent_at: '2026-12-11T10:00:00Z'},
      {outcome: 'FAILED', verified_absent_at: null},
    ]),
    false,
  );
  assert.equal(
    canFinalizeOrderPurge('PRINT_COMPLETED', [
      {outcome: 'DELETED', verified_absent_at: '2026-12-11T10:00:00Z'},
    ]),
    true,
  );
});
