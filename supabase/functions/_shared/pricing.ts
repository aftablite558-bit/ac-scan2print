/**
 * AC Scan2Print — Trusted Server-Side Quote & Pricing Engine (Phase 04)
 * Authority: Architecture MD §4.4, §5.8, §15 P1-T5, §19.5; Phase 01 P1-DEC-07
 *
 * Locked Rules:
 * - Duplex billing: CEIL(total_pages / 2) physical sheets per copy * copies * duplex sheet rate.
 * - Single-sided billing: total_pages * copies * single sheet rate.
 * - Exact integer paise only; zero rounding to whole rupees.
 * - Quote is a non-payment print-charge reference only.
 */

import type {
  PricingRuleRecord,
  PrintColorMode,
  PrintSideMode,
} from './types.ts';

export const QUOTE_NON_PAYMENT_NOTICE =
  'Quote / print-charge reference only. No payment is collected by this website.';

export interface QuoteCalculationInput {
  paperSize: string;
  colorMode: PrintColorMode;
  sideMode: PrintSideMode;
  totalPages: number;
  copies: number;
  ratePaisePerSheet: number;
  maxPagesPerOrder?: number;
  maxCopies?: number;
}

export interface QuoteCalculationResult {
  paperSize: string;
  colorMode: PrintColorMode;
  sideMode: PrintSideMode;
  totalPages: number;
  copies: number;
  physicalSheetsPerCopy: number;
  totalPhysicalSheets: number;
  ratePaisePerSheet: number;
  quotedTotalPaise: number;
  formattedTotalInr: string;
  quoteNotice: string;
}

export function formatPaiseToInr(paise: number): string {
  if (!Number.isInteger(paise) || paise < 0) {
    throw new Error(`Invalid paise amount: ${paise}`);
  }
  const rupees = Math.floor(paise / 100);
  const remainderPaise = String(paise % 100).padStart(2, '0');
  return `₹${rupees}.${remainderPaise}`;
}

export function calculatePrintQuote(
  input: QuoteCalculationInput,
): QuoteCalculationResult {
  const maxPages = input.maxPagesPerOrder ?? 100;
  const maxCopies = input.maxCopies ?? 50;
  const normalizedPaper = input.paperSize.trim().toUpperCase();

  if (!normalizedPaper) {
    throw new Error('Paper size is required for quote calculation.');
  }
  if (
    !Number.isInteger(input.totalPages) ||
    input.totalPages < 1 ||
    input.totalPages > maxPages
  ) {
    throw new Error(
      `Total pages (${input.totalPages}) must be an integer between 1 and ${maxPages}.`,
    );
  }
  if (
    !Number.isInteger(input.copies) ||
    input.copies < 1 ||
    input.copies > maxCopies
  ) {
    throw new Error(
      `Copies (${input.copies}) must be an integer between 1 and ${maxCopies}.`,
    );
  }
  if (
    !Number.isInteger(input.ratePaisePerSheet) ||
    input.ratePaisePerSheet < 0
  ) {
    throw new Error(
      `Unit sheet rate (${input.ratePaisePerSheet}) must be a non-negative integer in paise.`,
    );
  }

  const physicalSheetsPerCopy =
    input.sideMode === 'DUPLEX'
      ? Math.ceil(input.totalPages / 2)
      : input.totalPages;

  const totalPhysicalSheets = physicalSheetsPerCopy * input.copies;
  const quotedTotalPaise = totalPhysicalSheets * input.ratePaisePerSheet;

  return {
    paperSize: normalizedPaper,
    colorMode: input.colorMode,
    sideMode: input.sideMode,
    totalPages: input.totalPages,
    copies: input.copies,
    physicalSheetsPerCopy,
    totalPhysicalSheets,
    ratePaisePerSheet: input.ratePaisePerSheet,
    quotedTotalPaise,
    formattedTotalInr: formatPaiseToInr(quotedTotalPaise),
    quoteNotice: QUOTE_NON_PAYMENT_NOTICE,
  };
}

export function findActivePricingRule(
  rules: readonly PricingRuleRecord[],
  paperSize: string,
  colorMode: PrintColorMode,
  sideMode: PrintSideMode,
  now: Date = new Date(),
): PricingRuleRecord | null {
  const normalizedPaper = paperSize.trim().toUpperCase();
  const nowMs = now.getTime();

  return (
    rules.find((rule) => {
      if (!rule.is_active) {
        return false;
      }
      if (
        rule.paper_size.trim().toUpperCase() !== normalizedPaper ||
        rule.color_mode !== colorMode ||
        rule.side_mode !== sideMode
      ) {
        return false;
      }
      const fromMs = Date.parse(rule.effective_from);
      if (Number.isNaN(fromMs) || fromMs > nowMs) {
        return false;
      }
      if (rule.effective_until) {
        const untilMs = Date.parse(rule.effective_until);
        if (!Number.isNaN(untilMs) && untilMs <= nowMs) {
          return false;
        }
      }
      return true;
    }) ?? null
  );
}
