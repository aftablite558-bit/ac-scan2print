/**
 * AC Scan2Print — Server-Side Upload, Magic-Byte & Quota Validation (Phase 04)
 * Authority: Architecture MD §2.1, §4.2, §19.2; Phase 01 P1-DEC-05, RSK-04
 */

import type {ShopSettingsConfig} from './types.ts';

export type SupportedExtension = 'pdf' | 'jpg' | 'png';
export type SupportedMimeType = 'application/pdf' | 'image/jpeg' | 'image/png';

export interface FileInspectionResult {
  valid: boolean;
  detectedExtension: SupportedExtension | null;
  detectedMimeType: SupportedMimeType | null;
  pageCount: number;
  isEncryptedPdf: boolean;
  errorCode: string | null;
  errorMessage: string | null;
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

function startsWithBytes(bytes: Uint8Array, signature: number[]): boolean {
  if (bytes.length < signature.length) {
    return false;
  }
  return signature.every((expected, idx) => bytes[idx] === expected);
}

export function sanitizeDisplayFilename(rawName: string): string {
  const base = rawName.split(/[/\\]/).pop() ?? 'document';
  const cleaned = base.replace(/[^\w.\- ()]/g, '_').trim();
  return cleaned.length > 0 ? cleaned.slice(0, 200) : 'document';
}

export function buildPrivateStorageObjectKey(
  orderId: string,
  extension: SupportedExtension,
  randomId: string,
): string {
  return `orders/${orderId}/${randomId}.${extension}`;
}

export function detectMagicFileType(bytes: Uint8Array): {
  extension: SupportedExtension;
  mimeType: SupportedMimeType;
} | null {
  if (startsWithBytes(bytes, PDF_MAGIC)) {
    return {extension: 'pdf', mimeType: 'application/pdf'};
  }
  if (startsWithBytes(bytes, JPEG_MAGIC)) {
    return {extension: 'jpg', mimeType: 'image/jpeg'};
  }
  if (startsWithBytes(bytes, PNG_MAGIC)) {
    return {extension: 'png', mimeType: 'image/png'};
  }
  return null;
}

export function inspectUploadedFileBytes(
  bytes: Uint8Array,
  declaredMimeType: string,
  settings: ShopSettingsConfig,
): FileInspectionResult {
  if (bytes.byteLength <= 0) {
    return {
      valid: false,
      detectedExtension: null,
      detectedMimeType: null,
      pageCount: 0,
      isEncryptedPdf: false,
      errorCode: 'EMPTY_FILE',
      errorMessage: 'Uploaded file is empty.',
    };
  }

  if (bytes.byteLength > settings.max_file_size_bytes) {
    return {
      valid: false,
      detectedExtension: null,
      detectedMimeType: null,
      pageCount: 0,
      isEncryptedPdf: false,
      errorCode: 'FILE_TOO_LARGE',
      errorMessage: `File exceeds the ${Math.floor(settings.max_file_size_bytes / (1024 * 1024))} MB per-file limit.`,
    };
  }

  const detected = detectMagicFileType(bytes);
  if (!detected) {
    return {
      valid: false,
      detectedExtension: null,
      detectedMimeType: null,
      pageCount: 0,
      isEncryptedPdf: false,
      errorCode: 'UNSUPPORTED_FORMAT',
      errorMessage:
        'Unsupported or corrupted file signature. Only PDF, JPG, and PNG files are allowed.',
    };
  }

  const normalizedDeclared = declaredMimeType.trim().toLowerCase();
  const declaredAccepted =
    normalizedDeclared === detected.mimeType ||
    (detected.mimeType === 'image/jpeg' && normalizedDeclared === 'image/jpg');

  if (normalizedDeclared && !declaredAccepted) {
    return {
      valid: false,
      detectedExtension: detected.extension,
      detectedMimeType: detected.mimeType,
      pageCount: 0,
      isEncryptedPdf: false,
      errorCode: 'MIME_MISMATCH',
      errorMessage: 'File content does not match the declared file type.',
    };
  }

  if (detected.extension === 'jpg' || detected.extension === 'png') {
    return {
      valid: true,
      detectedExtension: detected.extension,
      detectedMimeType: detected.mimeType,
      pageCount: 1,
      isEncryptedPdf: false,
      errorCode: null,
      errorMessage: null,
    };
  }

  // Bounded ASCII scan for PDF /Encrypt dictionary and /Type /Page nodes
  const pdfText = new TextDecoder('latin1').decode(bytes);
  if (!pdfText.includes('%%EOF') && !pdfText.includes('endobj')) {
    return {
      valid: false,
      detectedExtension: 'pdf',
      detectedMimeType: 'application/pdf',
      pageCount: 0,
      isEncryptedPdf: false,
      errorCode: 'CORRUPT_PDF',
      errorMessage: 'Uploaded PDF appears truncated or unreadable.',
    };
  }

  if (/\/Encrypt\b/.test(pdfText)) {
    return {
      valid: false,
      detectedExtension: 'pdf',
      detectedMimeType: 'application/pdf',
      pageCount: 0,
      isEncryptedPdf: true,
      errorCode: 'PASSWORD_PROTECTED_PDF',
      errorMessage:
        'Password-protected PDFs cannot be printed automatically. Remove the password and re-upload.',
    };
  }

  // Count leaf /Type /Page objects (excluding /Type /Pages parent nodes)
  const pageMatches = pdfText.match(/\/Type\s*\/Page(?![a-zA-Z])/g);
  const pageCount = pageMatches ? pageMatches.length : 0;

  if (pageCount < 1) {
    return {
      valid: false,
      detectedExtension: 'pdf',
      detectedMimeType: 'application/pdf',
      pageCount: 0,
      isEncryptedPdf: false,
      errorCode: 'UNREADABLE_PDF_PAGES',
      errorMessage: 'Could not determine valid printable pages in this PDF.',
    };
  }

  if (pageCount > settings.max_pages_per_order) {
    return {
      valid: false,
      detectedExtension: 'pdf',
      detectedMimeType: 'application/pdf',
      pageCount,
      isEncryptedPdf: false,
      errorCode: 'PAGE_LIMIT_EXCEEDED',
      errorMessage: `PDF has ${pageCount} pages, exceeding the ${settings.max_pages_per_order}-page order limit.`,
    };
  }

  return {
    valid: true,
    detectedExtension: 'pdf',
    detectedMimeType: 'application/pdf',
    pageCount,
    isEncryptedPdf: false,
    errorCode: null,
    errorMessage: null,
  };
}

export function validateOrderAggregateLimits(
  existingDocs: readonly {byte_size: number; page_count: number}[],
  incomingFileBytes: number,
  incomingPages: number,
  settings: ShopSettingsConfig,
): {allowed: boolean; errorCode: string | null; errorMessage: string | null} {
  if (!settings.multi_file_enabled && existingDocs.length >= 1) {
    return {
      allowed: false,
      errorCode: 'MULTI_FILE_DISABLED',
      errorMessage: 'Multi-file upload is currently disabled.',
    };
  }
  if (existingDocs.length + 1 > settings.max_files_per_order) {
    return {
      allowed: false,
      errorCode: 'FILE_COUNT_EXCEEDED',
      errorMessage: `Maximum ${settings.max_files_per_order} files allowed per order.`,
    };
  }
  const currentBytes = existingDocs.reduce((sum, d) => sum + d.byte_size, 0);
  if (currentBytes + incomingFileBytes > settings.max_order_size_bytes) {
    return {
      allowed: false,
      errorCode: 'ORDER_SIZE_EXCEEDED',
      errorMessage: `Total order size exceeds the ${Math.floor(settings.max_order_size_bytes / (1024 * 1024))} MB limit.`,
    };
  }
  const currentPages = existingDocs.reduce((sum, d) => sum + d.page_count, 0);
  if (currentPages + incomingPages > settings.max_pages_per_order) {
    return {
      allowed: false,
      errorCode: 'ORDER_PAGES_EXCEEDED',
      errorMessage: `Total pages exceed the ${settings.max_pages_per_order}-page order limit.`,
    };
  }
  return {allowed: true, errorCode: null, errorMessage: null};
}

export function checkDailyGuestQuota(
  currentOrdersCount: number,
  currentUploadedBytes: number,
  incomingBytes: number,
  settings: ShopSettingsConfig,
): {allowed: boolean; errorCode: string | null; errorMessage: string | null} {
  if (currentOrdersCount >= settings.daily_guest_max_orders) {
    return {
      allowed: false,
      errorCode: 'DAILY_ORDER_QUOTA_EXCEEDED',
      errorMessage:
        'Daily guest print order limit reached. Please ask at the shop counter for assistance.',
    };
  }
  if (currentUploadedBytes + incomingBytes > settings.daily_guest_max_bytes) {
    return {
      allowed: false,
      errorCode: 'DAILY_BYTE_QUOTA_EXCEEDED',
      errorMessage:
        'Daily guest upload volume limit reached. Please ask at the shop counter for assistance.',
    };
  }
  return {allowed: true, errorCode: null, errorMessage: null};
}
