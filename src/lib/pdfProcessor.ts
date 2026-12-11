/**
 * AC Scan2Print — Browser-Side Encrypted PDF Detection, Decryption & Cleanup
 * Authority: Phase 04 Encrypted PDF Support & P1-DEC-05 / P1-DEC-07
 *
 * Security & Privacy Guarantees:
 * - Detects password-protected PDFs locally in the browser BEFORE any upload.
 * - Prompts for password ONLY when the PDF actually requires one.
 * - Supports wrong-password error reporting and retry without losing the buffer.
 * - Re-serializes unlocked PDFs into clean UNENCRYPTED PDF bytes (zero /Encrypt dictionary).
 * - Immediately wipes & releases original encrypted temporary buffers after decryption.
 * - NEVER stores passwords in localStorage, sessionStorage, URLs, logs, analytics,
 *   Sentry telemetry, IndexedDB, or any backend/Edge Function payload.
 */

import {PDFDocument} from 'pdf-lib';
import type {PDFDocumentProxy} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  calculatePrintQuote,
  type QuoteCalculationResult,
} from '../../supabase/functions/_shared/pricing.ts';

export const DEFAULT_MAX_PDF_BYTES = 15 * 1024 * 1024;
export const DEFAULT_MAX_PDF_PAGES = 100;

export interface PdfJsModuleLike {
  getDocument: (src: {
    data: Uint8Array;
    password?: string;
    isEvalSupported?: boolean;
    useWorkerFetch?: boolean;
    verbosity?: number;
  }) => {
    promise: Promise<PDFDocumentProxy>;
    destroy?: () => Promise<void>;
  };
  PasswordResponses?: {
    NEED_PASSWORD: number;
    INCORRECT_PASSWORD: number;
  };
}

export interface RenderedPageBitmap {
  jpegBytes: Uint8Array;
  widthPoints: number;
  heightPoints: number;
}

export type PdfPageBitmapRenderer = (
  pdfDoc: PDFDocumentProxy,
  pageNumber: number,
  options: {scale: number; jpegQuality: number},
) => Promise<RenderedPageBitmap>;

export interface PreparedPdfResult {
  fileName: string;
  mimeType: 'application/pdf';
  wasEncrypted: boolean;
  decryptedInBrowser: boolean;
  pageCount: number;
  byteSize: number;
  decryptedBytes: Uint8Array;
  originalEncryptedCleared: boolean;
  pdfDocument: PDFDocumentProxy;
  dispose: () => Promise<void>;
}

export type PdfLoadOutcome =
  | {
      status: 'READY';
      prepared: PreparedPdfResult;
    }
  | {
      status: 'NEEDS_PASSWORD';
      session: LockedPdfSession;
    };

export type PasswordUnlockOutcome =
  | {
      status: 'UNLOCKED';
      prepared: PreparedPdfResult;
    }
  | {
      status: 'INCORRECT_PASSWORD';
      message: string;
    }
  | {
      status: 'ERROR';
      code: string;
      message: string;
    };

export interface LockedPdfSession {
  readonly fileName: string;
  readonly isPasswordRequired: true;
  hasActiveEncryptedBuffer: () => boolean;
  unlockWithPassword: (password: string) => Promise<PasswordUnlockOutcome>;
  dispose: () => void;
}

export class PdfProcessingError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'PdfProcessingError';
    this.code = code;
  }
}

export function bytesContainPdfEncryptDictionary(bytes: Uint8Array): boolean {
  const ascii = new TextDecoder('latin1').decode(bytes);
  return /\/Encrypt\b/.test(ascii);
}

export function bytesStartWithPdfHeader(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 5 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46 &&
    bytes[4] === 0x2d
  );
}

function wipeUint8Array(buffer: Uint8Array | null): void {
  if (!buffer) {
    return;
  }
  try {
    buffer.fill(0);
  } catch {
    // Ignore detached buffers that were transferred to a worker
  }
}

function isPasswordError(
  err: unknown,
  passwordResponses?: {NEED_PASSWORD: number; INCORRECT_PASSWORD: number},
): 'NEED_PASSWORD' | 'INCORRECT_PASSWORD' | null {
  if (!err || typeof err !== 'object') {
    return null;
  }
  const maybeErr = err as {name?: unknown; code?: unknown; message?: unknown};
  const needCode = passwordResponses?.NEED_PASSWORD ?? 1;
  const incorrectCode = passwordResponses?.INCORRECT_PASSWORD ?? 2;

  if (maybeErr.name === 'PasswordException') {
    if (maybeErr.code === incorrectCode) {
      return 'INCORRECT_PASSWORD';
    }
    if (maybeErr.code === needCode) {
      return 'NEED_PASSWORD';
    }
    const msg =
      typeof maybeErr.message === 'string'
        ? maybeErr.message.toLowerCase()
        : '';
    return msg.includes('incorrect') ? 'INCORRECT_PASSWORD' : 'NEED_PASSWORD';
  }
  return null;
}

async function dataUrlToUint8Array(dataUrl: string): Promise<Uint8Array> {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export const defaultBrowserPageBitmapRenderer: PdfPageBitmapRenderer = async (
  pdfDoc,
  pageNumber,
  {scale, jpegQuality},
): Promise<RenderedPageBitmap> => {
  if (typeof document === 'undefined') {
    throw new PdfProcessingError(
      'RENDERER_UNAVAILABLE',
      'Browser canvas renderer is unavailable in this environment.',
    );
  }

  const page = await pdfDoc.getPage(pageNumber);
  const baseViewport = page.getViewport({scale: 1});
  const renderViewport = page.getViewport({scale});

  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(renderViewport.width));
  canvas.height = Math.max(1, Math.round(renderViewport.height));

  const context = canvas.getContext('2d', {alpha: false});
  if (!context) {
    throw new PdfProcessingError(
      'CANVAS_CONTEXT_FAILED',
      'Unable to initialize browser canvas for PDF decryption.',
    );
  }

  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: context,
    viewport: renderViewport,
  }).promise;

  let jpegBytes: Uint8Array;
  if (typeof canvas.toBlob === 'function') {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', jpegQuality);
    });
    if (!blob) {
      throw new PdfProcessingError(
        'PDF_EXPORT_FAILED',
        'Failed to encode decrypted PDF page.',
      );
    }
    jpegBytes = new Uint8Array(await blob.arrayBuffer());
  } else {
    jpegBytes = await dataUrlToUint8Array(
      canvas.toDataURL('image/jpeg', jpegQuality),
    );
  }

  // Clear temporary canvas bitmap memory promptly
  canvas.width = 0;
  canvas.height = 0;

  return {
    jpegBytes,
    widthPoints: baseViewport.width,
    heightPoints: baseViewport.height,
  };
};

/**
 * Re-serializes an already-unlocked PDFDocumentProxy into clean UNENCRYPTED PDF bytes
 * using pdf-lib, preserving exact page count and page dimensions while removing all
 * encryption dictionaries so QZ Tray and backend validation can process it directly.
 */
export async function buildUnencryptedPdfBytesFromUnlockedDocument(
  pdfDoc: PDFDocumentProxy,
  options?: {
    maxBytes?: number;
    maxPages?: number;
    renderPage?: PdfPageBitmapRenderer;
  },
): Promise<Uint8Array> {
  const maxBytes = options?.maxBytes ?? DEFAULT_MAX_PDF_BYTES;
  const maxPages = options?.maxPages ?? DEFAULT_MAX_PDF_PAGES;
  const renderPage = options?.renderPage ?? defaultBrowserPageBitmapRenderer;

  if (pdfDoc.numPages < 1) {
    throw new PdfProcessingError(
      'UNREADABLE_PDF_PAGES',
      'Decrypted PDF contains zero printable pages.',
    );
  }
  if (pdfDoc.numPages > maxPages) {
    throw new PdfProcessingError(
      'PAGE_LIMIT_EXCEEDED',
      `PDF has ${pdfDoc.numPages} pages, exceeding the ${maxPages}-page order limit.`,
    );
  }

  // Adaptive quality tiers so multi-page unlocked PDFs stay sharp while fitting under 15 MiB
  const qualityProfiles = [
    {scale: 2.0, jpegQuality: 0.9},
    {scale: 1.6, jpegQuality: 0.84},
    {scale: 1.25, jpegQuality: 0.75},
  ];

  for (const profile of qualityProfiles) {
    const outDoc = await PDFDocument.create();
    for (let pageNo = 1; pageNo <= pdfDoc.numPages; pageNo += 1) {
      const rendered = await renderPage(pdfDoc, pageNo, profile);
      const embeddedImage = await outDoc.embedJpg(rendered.jpegBytes);
      const pdfPage = outDoc.addPage([
        rendered.widthPoints,
        rendered.heightPoints,
      ]);
      pdfPage.drawImage(embeddedImage, {
        x: 0,
        y: 0,
        width: rendered.widthPoints,
        height: rendered.heightPoints,
      });
    }

    const bytes = await outDoc.save({useObjectStreams: false});
    if (bytes.byteLength <= maxBytes) {
      if (bytesContainPdfEncryptDictionary(bytes)) {
        throw new PdfProcessingError(
          'DECRYPTION_VERIFICATION_FAILED',
          'Decrypted output must not contain encryption metadata.',
        );
      }
      return bytes;
    }
  }

  throw new PdfProcessingError(
    'FILE_TOO_LARGE',
    `Decrypted PDF exceeds the ${Math.floor(maxBytes / (1024 * 1024))} MB per-file limit.`,
  );
}

/**
 * Inspects PDF bytes locally in the browser:
 * - If unencrypted, prepares immediately with zero password prompt and keeps original bytes.
 * - If password-protected, pauses and returns a LockedPdfSession for password entry.
 */
export async function inspectAndPreparePdfInBrowser(input: {
  fileName: string;
  rawBytes: Uint8Array;
  pdfjs: PdfJsModuleLike;
  maxBytes?: number;
  maxPages?: number;
  renderPage?: PdfPageBitmapRenderer;
}): Promise<PdfLoadOutcome> {
  const maxBytes = input.maxBytes ?? DEFAULT_MAX_PDF_BYTES;
  const maxPages = input.maxPages ?? DEFAULT_MAX_PDF_PAGES;

  if (input.rawBytes.byteLength <= 0) {
    throw new PdfProcessingError('EMPTY_FILE', 'Selected file is empty.');
  }
  if (!bytesStartWithPdfHeader(input.rawBytes)) {
    throw new PdfProcessingError(
      'UNSUPPORTED_FORMAT',
      'File signature is not a valid PDF document.',
    );
  }
  if (input.rawBytes.byteLength > maxBytes) {
    throw new PdfProcessingError(
      'FILE_TOO_LARGE',
      `File exceeds the ${Math.floor(maxBytes / (1024 * 1024))} MB per-file limit.`,
    );
  }

  // Copy bytes into an isolated temporary buffer owned by this session
  let encryptedSourceRef: Uint8Array | null = new Uint8Array(input.rawBytes);
  let unlocked = false;
  let activeTask: ReturnType<PdfJsModuleLike['getDocument']> | null = null;

  const tryOpenPdf = async (password?: string): Promise<PDFDocumentProxy> => {
    if (!encryptedSourceRef) {
      throw new PdfProcessingError(
        'SESSION_DISPOSED',
        'PDF session was already cleared.',
      );
    }
    if (activeTask?.destroy) {
      await activeTask.destroy().catch(() => undefined);
    }
    // Always pass a fresh byte copy because PDF.js transfers the ArrayBuffer to its worker
    const attemptCopy = new Uint8Array(encryptedSourceRef);
    const loadingTask = input.pdfjs.getDocument({
      data: attemptCopy,
      password,
      isEvalSupported: false,
      verbosity: 0,
    });
    activeTask = loadingTask;
    return await loadingTask.promise;
  };

  const cleanupPdfResources = async (pdfDoc?: PDFDocumentProxy | null) => {
    try {
      await (
        pdfDoc as {cleanup?: () => Promise<void> | void} | null
      )?.cleanup?.();
    } catch {
      // Ignore cleanup errors on already-closed documents
    }
    try {
      await activeTask?.destroy?.();
    } catch {
      // Ignore already-destroyed loading tasks
    }
    activeTask = null;
  };

  try {
    const pdfDoc = await tryOpenPdf();
    if (pdfDoc.numPages < 1) {
      await cleanupPdfResources(pdfDoc);
      throw new PdfProcessingError(
        'UNREADABLE_PDF_PAGES',
        'Could not detect any printable pages in this PDF.',
      );
    }
    if (pdfDoc.numPages > maxPages) {
      await cleanupPdfResources(pdfDoc);
      throw new PdfProcessingError(
        'PAGE_LIMIT_EXCEEDED',
        `PDF has ${pdfDoc.numPages} pages, exceeding the ${maxPages}-page order limit.`,
      );
    }

    // Even if PDF.js opened an owner-password-only PDF without a user password,
    // verify whether raw bytes contain /Encrypt; if so, materialize clean unencrypted bytes.
    const hadEncryptMarker =
      bytesContainPdfEncryptDictionary(encryptedSourceRef);
    const finalBytes = hadEncryptMarker
      ? await buildUnencryptedPdfBytesFromUnlockedDocument(pdfDoc, {
          maxBytes,
          maxPages,
          renderPage: input.renderPage,
        })
      : new Uint8Array(encryptedSourceRef);

    // Clear encrypted/duplicate temporary source immediately
    wipeUint8Array(encryptedSourceRef);
    encryptedSourceRef = null;
    unlocked = true;

    return {
      status: 'READY',
      prepared: {
        fileName: input.fileName,
        mimeType: 'application/pdf',
        wasEncrypted: hadEncryptMarker,
        decryptedInBrowser: hadEncryptMarker,
        pageCount: pdfDoc.numPages,
        byteSize: finalBytes.byteLength,
        decryptedBytes: finalBytes,
        originalEncryptedCleared: true,
        pdfDocument: pdfDoc,
        dispose: async () => {
          wipeUint8Array(finalBytes);
          await cleanupPdfResources(pdfDoc);
        },
      },
    };
  } catch (err) {
    const passwordState = isPasswordError(err, input.pdfjs.PasswordResponses);
    if (passwordState !== 'NEED_PASSWORD') {
      wipeUint8Array(encryptedSourceRef);
      encryptedSourceRef = null;
      if (err instanceof PdfProcessingError) {
        throw err;
      }
      throw new PdfProcessingError(
        'CORRUPT_PDF',
        'Unable to read this PDF file. Please confirm it is not damaged.',
      );
    }
  }

  const session: LockedPdfSession = {
    fileName: input.fileName,
    isPasswordRequired: true,
    hasActiveEncryptedBuffer: () => encryptedSourceRef !== null,
    unlockWithPassword: async (rawPassword: string) => {
      if (unlocked || !encryptedSourceRef) {
        return {
          status: 'ERROR',
          code: 'SESSION_DISPOSED',
          message: 'Encrypted source buffer has already been cleared.',
        };
      }
      if (!rawPassword) {
        return {
          status: 'INCORRECT_PASSWORD',
          message: 'Enter the PDF password to unlock this document.',
        };
      }

      try {
        // Password stays strictly in stack memory for this call; never persisted anywhere
        const pdfDoc = await tryOpenPdf(rawPassword);
        const decryptedBytes =
          await buildUnencryptedPdfBytesFromUnlockedDocument(pdfDoc, {
            maxBytes,
            maxPages,
            renderPage: input.renderPage,
          });

        // Wipe and release original encrypted temporary buffer right after decryption succeeds
        wipeUint8Array(encryptedSourceRef);
        encryptedSourceRef = null;
        unlocked = true;

        return {
          status: 'UNLOCKED',
          prepared: {
            fileName: input.fileName,
            mimeType: 'application/pdf',
            wasEncrypted: true,
            decryptedInBrowser: true,
            pageCount: pdfDoc.numPages,
            byteSize: decryptedBytes.byteLength,
            decryptedBytes,
            originalEncryptedCleared: true,
            pdfDocument: pdfDoc,
            dispose: async () => {
              wipeUint8Array(decryptedBytes);
              await cleanupPdfResources(pdfDoc);
            },
          },
        };
      } catch (unlockErr) {
        const pwErr = isPasswordError(unlockErr, input.pdfjs.PasswordResponses);
        if (pwErr === 'INCORRECT_PASSWORD' || pwErr === 'NEED_PASSWORD') {
          return {
            status: 'INCORRECT_PASSWORD',
            message: 'Incorrect PDF password. Please check and try again.',
          };
        }
        if (unlockErr instanceof PdfProcessingError) {
          return {
            status: 'ERROR',
            code: unlockErr.code,
            message: unlockErr.message,
          };
        }
        return {
          status: 'ERROR',
          code: 'DECRYPTION_FAILED',
          message: 'Could not decrypt this PDF document.',
        };
      }
    },
    dispose: () => {
      wipeUint8Array(encryptedSourceRef);
      encryptedSourceRef = null;
      void activeTask?.destroy?.().catch(() => undefined);
      activeTask = null;
    },
  };

  return {
    status: 'NEEDS_PASSWORD',
    session,
  };
}

/**
 * Renders a single preview page from an already-unlocked PDFDocumentProxy
 * with zero additional password prompts.
 */
export async function renderUnlockedPdfPageToCanvas(
  prepared: Pick<PreparedPdfResult, 'pdfDocument'>,
  pageNumber: number,
  canvas: HTMLCanvasElement,
  scale = 1.25,
): Promise<{width: number; height: number}> {
  const clampedPage = Math.max(
    1,
    Math.min(pageNumber, prepared.pdfDocument.numPages),
  );
  const page = await prepared.pdfDocument.getPage(clampedPage);
  const viewport = page.getViewport({scale});
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));

  const context = canvas.getContext('2d', {alpha: false});
  if (!context) {
    throw new PdfProcessingError(
      'CANVAS_CONTEXT_FAILED',
      'Canvas rendering context unavailable.',
    );
  }
  context.fillStyle = '#ffffff';
  context.fillRect(0, 0, canvas.width, canvas.height);

  await page.render({
    canvas,
    canvasContext: context,
    viewport,
  }).promise;

  return {width: canvas.width, height: canvas.height};
}

/**
 * Computes exact integer-paise quote preview from decrypted page count
 * (authoritative server pricing rule: CEIL(pages/2) * copies * rate_paise for Duplex).
 */
export function calculateDecryptedPdfQuote(input: {
  pageCount: number;
  copies: number;
  sideMode: 'SINGLE' | 'DUPLEX';
  colorMode: 'BW' | 'COLOUR';
  paperSize: string;
  ratePaisePerSheet: number;
}): QuoteCalculationResult {
  return calculatePrintQuote({
    paperSize: input.paperSize,
    colorMode: input.colorMode,
    sideMode: input.sideMode,
    totalPages: input.pageCount,
    copies: input.copies,
    ratePaisePerSheet: input.ratePaisePerSheet,
  });
}

/**
 * Hard security guard run immediately before HTTPS transfer to private Supabase Storage:
 * guarantees ONLY unencrypted PDF bytes are transferred (never raw encrypted PDFs).
 */
export function assertBytesReadyForPrivateStorageUpload(
  bytes: Uint8Array,
): void {
  if (!bytesStartWithPdfHeader(bytes)) {
    throw new PdfProcessingError(
      'INVALID_PDF_BYTES',
      'Upload payload is not a valid PDF.',
    );
  }
  if (bytesContainPdfEncryptDictionary(bytes)) {
    throw new PdfProcessingError(
      'ENCRYPTED_UPLOAD_BLOCKED',
      'Encrypted PDF bytes must be decrypted locally before upload.',
    );
  }
}
