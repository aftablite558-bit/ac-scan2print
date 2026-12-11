/**
 * AC Scan2Print — Deterministic Printer Routing Matcher (Phase 04)
 * Authority: Architecture MD §0.1 #5, §5.6, §10, §19.7; Phase 01 04-printer-inventory-and-hardware.md
 *
 * Non-negotiable rules:
 * - Never silently downgrade COLOUR to BW.
 * - Never silently downgrade DUPLEX to SINGLE unless an Admin-saved explicit rule flag permits it.
 * - Never route COLOUR or DUPLEX to printers whose capability is 'NO' or 'UNKNOWN'.
 */

import type {
  PrintColorMode,
  PrintSideMode,
  PrinterRecord,
  PrinterRoutingRuleRecord,
} from './types.ts';

export interface RoutingMatchResult {
  outcome: 'MATCHED_ONLINE' | 'PRINTER_OFFLINE' | 'ROUTING_BLOCKED';
  printer: PrinterRecord | null;
  rule: PrinterRoutingRuleRecord | null;
  blockReason: string | null;
}

export function isPrinterCompatibleWithRequest(
  printer: PrinterRecord,
  paperSize: string,
  colorMode: PrintColorMode,
  sideMode: PrintSideMode,
): boolean {
  if (!printer.is_enabled) {
    return false;
  }
  const normalizedPaper = paperSize.trim().toUpperCase();
  const supportsPaper = printer.supported_paper_sizes.some(
    (s) => s.trim().toUpperCase() === normalizedPaper,
  );
  if (!supportsPaper) {
    return false;
  }
  if (colorMode === 'COLOUR' && printer.supports_color !== 'YES') {
    return false;
  }
  if (sideMode === 'DUPLEX' && printer.supports_duplex !== 'YES') {
    return false;
  }
  return true;
}

export function matchDeterministicPrinterRule(
  request: {
    paperSize: string;
    colorMode: PrintColorMode;
    sideMode: PrintSideMode;
  },
  rules: readonly PrinterRoutingRuleRecord[],
  printers: readonly PrinterRecord[],
): RoutingMatchResult {
  const normalizedPaper = request.paperSize.trim().toUpperCase();
  const printerMap = new Map(printers.map((p) => [p.id, p]));

  const candidateRules = rules
    .filter(
      (rule) =>
        rule.is_active &&
        rule.paper_size.trim().toUpperCase() === normalizedPaper &&
        rule.color_mode === request.colorMode &&
        rule.side_mode === request.sideMode,
    )
    .sort((a, b) => a.priority - b.priority);

  let offlineCandidate: {
    printer: PrinterRecord;
    rule: PrinterRoutingRuleRecord;
  } | null = null;

  for (const rule of candidateRules) {
    const primary = printerMap.get(rule.primary_printer_id);
    if (
      primary &&
      isPrinterCompatibleWithRequest(
        primary,
        normalizedPaper,
        request.colorMode,
        request.sideMode,
      )
    ) {
      if (primary.is_online) {
        return {
          outcome: 'MATCHED_ONLINE',
          printer: primary,
          rule,
          blockReason: null,
        };
      }
      offlineCandidate ??= {printer: primary, rule};
    }

    if (rule.fallback_printer_id) {
      const fallback = printerMap.get(rule.fallback_printer_id);
      if (
        fallback &&
        isPrinterCompatibleWithRequest(
          fallback,
          normalizedPaper,
          request.colorMode,
          request.sideMode,
        )
      ) {
        if (fallback.is_online) {
          return {
            outcome: 'MATCHED_ONLINE',
            printer: fallback,
            rule,
            blockReason: null,
          };
        }
        offlineCandidate ??= {printer: fallback, rule};
      }
    }
  }

  if (offlineCandidate) {
    return {
      outcome: 'PRINTER_OFFLINE',
      printer: offlineCandidate.printer,
      rule: offlineCandidate.rule,
      blockReason: 'Compatible printer is currently offline.',
    };
  }

  return {
    outcome: 'ROUTING_BLOCKED',
    printer: null,
    rule: null,
    blockReason:
      'No enabled compatible printer rule matches the requested paper, colour, and duplex options.',
  };
}
