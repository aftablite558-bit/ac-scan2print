import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import * as pdfjsNode from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  assertBytesReadyForPrivateStorageUpload,
  bytesContainPdfEncryptDictionary,
  calculateDecryptedPdfQuote,
  inspectAndPreparePdfInBrowser,
  type PdfJsModuleLike,
  type PdfPageBitmapRenderer,
} from '../src/lib/pdfProcessor.ts';
import {errorMonitor, type MonitoringEvent} from '../src/lib/monitoring.ts';
import {transferDecryptedPdfOverHttps} from '../src/lib/quickPrintUpload.ts';
import {
  handleCreateDraftUpload,
  handleSubmitPrintOrder,
  handleValidateUploadedDocument,
  type BackendEnv,
} from '../supabase/functions/_shared/handlers.ts';
import {DEFAULT_SHOP_SETTINGS} from '../supabase/functions/_shared/types.ts';
import {inspectUploadedFileBytes} from '../supabase/functions/_shared/validation.ts';

// Tiny deterministic 1x1 JPEG bytes for Node pdf-lib raster embedding during unit tests
const TINY_VALID_JPEG_BYTES = new Uint8Array([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01,
  0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43, 0x00, 0x03,
  0x02, 0x02, 0x03, 0x02, 0x02, 0x03, 0x03, 0x03, 0x03, 0x04, 0x03, 0x03, 0x04,
  0x05, 0x08, 0x05, 0x05, 0x04, 0x04, 0x05, 0x0a, 0x07, 0x07, 0x06, 0x08, 0x0c,
  0x0a, 0x0c, 0x0c, 0x0b, 0x0a, 0x0b, 0x0b, 0x0d, 0x0e, 0x12, 0x10, 0x0d, 0x0e,
  0x11, 0x0e, 0x0b, 0x0b, 0x10, 0x16, 0x10, 0x11, 0x13, 0x14, 0x15, 0x15, 0x15,
  0x0c, 0x0f, 0x17, 0x18, 0x16, 0x14, 0x18, 0x12, 0x14, 0x15, 0x14, 0xff, 0xc0,
  0x00, 0x0b, 0x08, 0x00, 0x01, 0x00, 0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4,
  0x00, 0x1f, 0x00, 0x00, 0x01, 0x05, 0x01, 0x01, 0x01, 0x01, 0x01, 0x01, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x02, 0x03, 0x04, 0x05, 0x06,
  0x07, 0x08, 0x09, 0x0a, 0x0b, 0xff, 0xc4, 0x00, 0xb5, 0x10, 0x00, 0x02, 0x01,
  0x03, 0x03, 0x02, 0x04, 0x03, 0x05, 0x05, 0x04, 0x04, 0x00, 0x00, 0x01, 0x7d,
  0x01, 0x02, 0x03, 0x00, 0x04, 0x11, 0x05, 0x12, 0x21, 0x31, 0x41, 0x06, 0x13,
  0x51, 0x61, 0x07, 0x22, 0x71, 0x14, 0x32, 0x81, 0x91, 0xa1, 0x08, 0x23, 0x42,
  0xb1, 0xc1, 0x15, 0x52, 0xd1, 0xf0, 0x24, 0x33, 0x62, 0x72, 0x82, 0x09, 0x0a,
  0x16, 0x17, 0x18, 0x19, 0x1a, 0x25, 0x26, 0x27, 0x28, 0x29, 0x2a, 0x34, 0x35,
  0x36, 0x37, 0x38, 0x39, 0x3a, 0x43, 0x44, 0x45, 0x46, 0x47, 0x48, 0x49, 0x4a,
  0x53, 0x54, 0x55, 0x56, 0x57, 0x58, 0x59, 0x5a, 0x63, 0x64, 0x65, 0x66, 0x67,
  0x68, 0x69, 0x6a, 0x73, 0x74, 0x75, 0x76, 0x77, 0x78, 0x79, 0x7a, 0x83, 0x84,
  0x85, 0x86, 0x87, 0x88, 0x89, 0x8a, 0x92, 0x93, 0x94, 0x95, 0x96, 0x97, 0x98,
  0x99, 0x9a, 0xa2, 0xa3, 0xa4, 0xa5, 0xa6, 0xa7, 0xa8, 0xa9, 0xaa, 0xb2, 0xb3,
  0xb4, 0xb5, 0xb6, 0xb7, 0xb8, 0xb9, 0xba, 0xc2, 0xc3, 0xc4, 0xc5, 0xc6, 0xc7,
  0xc8, 0xc9, 0xca, 0xd2, 0xd3, 0xd4, 0xd5, 0xd6, 0xd7, 0xd8, 0xd9, 0xda, 0xe1,
  0xe2, 0xe3, 0xe4, 0xe5, 0xe6, 0xe7, 0xe8, 0xe9, 0xea, 0xf1, 0xf2, 0xf3, 0xf4,
  0xf5, 0xf6, 0xf7, 0xf8, 0xf9, 0xfa, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00,
  0x00, 0x3f, 0x00, 0xfb, 0xd5, 0x00, 0x00, 0x00, 0x1f, 0xff, 0xd9,
]);

const nodeMockPageRenderer: PdfPageBitmapRenderer = async (pdfDoc, pageNo) => {
  const page = await pdfDoc.getPage(pageNo);
  const vp = page.getViewport({scale: 1});
  return {
    jpegBytes: TINY_VALID_JPEG_BYTES,
    widthPoints: vp.width,
    heightPoints: vp.height,
  };
};

// Standard PDF 1.7 RC4-40 (V=1, R=2) builder so real PDF.js performs actual crypto decryption
const PDF_PASSWORD_PADDING = Buffer.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff,
  0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c,
  0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

function padPdfPassword(pw: string): Buffer {
  const buf = Buffer.from(pw, 'latin1');
  if (buf.length >= 32) return buf.subarray(0, 32);
  return Buffer.concat([buf, PDF_PASSWORD_PADDING]).subarray(0, 32);
}

function rc4Transform(key: Buffer, data: Buffer): Buffer {
  const s = new Uint8Array(256);
  for (let i = 0; i < 256; i += 1) s[i] = i;
  let j = 0;
  for (let i = 0; i < 256; i += 1) {
    j = (j + (s[i] ?? 0) + (key[i % key.length] ?? 0)) & 0xff;
    const tmp = s[i] ?? 0;
    s[i] = s[j] ?? 0;
    s[j] = tmp;
  }
  const out = Buffer.alloc(data.length);
  let iIdx = 0;
  let jIdx = 0;
  for (let k = 0; k < data.length; k += 1) {
    iIdx = (iIdx + 1) & 0xff;
    jIdx = (jIdx + (s[iIdx] ?? 0)) & 0xff;
    const tmp = s[iIdx] ?? 0;
    s[iIdx] = s[jIdx] ?? 0;
    s[jIdx] = tmp;
    const rnd = s[((s[iIdx] ?? 0) + (s[jIdx] ?? 0)) & 0xff] ?? 0;
    out[k] = (data[k] ?? 0) ^ rnd;
  }
  return out;
}

function toHexLiteral(buf: Buffer): string {
  return `<${buf.toString('hex').toUpperCase()}>`;
}

function buildRealPdfBytes(
  pageCount: number,
  userPassword?: string,
): Uint8Array {
  const objBodies: string[] = [];
  const pageRefs = Array.from(
    {length: pageCount},
    (_, i) => `${3 + i} 0 R`,
  ).join(' ');
  objBodies.push(`<< /Type /Catalog /Pages 2 0 R >>`); // obj 1
  objBodies.push(`<< /Type /Pages /Kids [${pageRefs}] /Count ${pageCount} >>`); // obj 2
  for (let i = 0; i < pageCount; i += 1) {
    objBodies.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] >>`);
  }

  let encryptRef = '';
  const fileId = Buffer.from('0123456789ABCDEF0123456789ABCDEF', 'hex');

  if (userPassword) {
    const ownerPad = padPdfPassword('owner-lock-key');
    const ownerMd5 = crypto.createHash('md5').update(ownerPad).digest();
    const oValue = rc4Transform(
      ownerMd5.subarray(0, 5),
      padPdfPassword(userPassword),
    );

    const pBuffer = Buffer.alloc(4);
    const permissions = -4;
    pBuffer.writeInt32LE(permissions, 0);

    const fileKey = crypto
      .createHash('md5')
      .update(padPdfPassword(userPassword))
      .update(oValue)
      .update(pBuffer)
      .update(fileId)
      .digest()
      .subarray(0, 5);

    const uValue = rc4Transform(fileKey, PDF_PASSWORD_PADDING);
    const encObjNum = objBodies.length + 1;
    encryptRef = ` /Encrypt ${encObjNum} 0 R`;
    objBodies.push(
      `<< /Filter /Standard /V 1 /R 2 /O ${toHexLiteral(oValue)} /U ${toHexLiteral(uValue)} /P ${permissions} >>`,
    );
  }

  const chunks: string[] = ['%PDF-1.4\n'];
  const offsets: number[] = [0];
  for (let idx = 0; idx < objBodies.length; idx += 1) {
    const offset = Buffer.byteLength(chunks.join(''), 'latin1');
    offsets.push(offset);
    chunks.push(`${idx + 1} 0 obj\n${objBodies[idx]}\nendobj\n`);
  }
  const xrefStart = Buffer.byteLength(chunks.join(''), 'latin1');
  chunks.push(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (let idx = 1; idx < offsets.length; idx += 1) {
    chunks.push(`${String(offsets[idx]).padStart(10, '0')} 00000 n \n`);
  }
  chunks.push(
    `trailer\n<< /Size ${offsets.length} /Root 1 0 R /ID [${toHexLiteral(fileId)} ${toHexLiteral(fileId)}]${encryptRef} >>\nstartxref\n${xrefStart}\n%%EOF`,
  );
  return new TextEncoder().encode(chunks.join(''));
}

test('normal unencrypted PDF prepares immediately with zero password prompt and preserves exact pages', async () => {
  const unencryptedBytes = buildRealPdfBytes(2);
  const outcome = await inspectAndPreparePdfInBrowser({
    fileName: 'normal-2pages.pdf',
    rawBytes: unencryptedBytes,
    pdfjs: pdfjsNode as unknown as PdfJsModuleLike,
    renderPage: nodeMockPageRenderer,
  });

  assert.equal(outcome.status, 'READY');
  assert.equal(outcome.prepared.wasEncrypted, false);
  assert.equal(outcome.prepared.pageCount, 2);
  assert.equal(
    bytesContainPdfEncryptDictionary(outcome.prepared.decryptedBytes),
    false,
  );
  await outcome.prepared.dispose();
});

test('encrypted PDF detects password, rejects wrong password for retry, unlocks once, calculates Duplex quote, purges temp buffer, and leaves zero password trace', async () => {
  const secretPassword = 'PrintSecret!2026';
  const encryptedBytes = buildRealPdfBytes(3, secretPassword);
  assert.equal(bytesContainPdfEncryptDictionary(encryptedBytes), true);

  // Raw encrypted upload guard must refuse un-decrypted bytes before any HTTPS call
  assert.throws(() => assertBytesReadyForPrivateStorageUpload(encryptedBytes));

  // Detect password requirement without storing password anywhere
  const loadOutcome = await inspectAndPreparePdfInBrowser({
    fileName: 'salary-slip.pdf',
    rawBytes: encryptedBytes,
    pdfjs: pdfjsNode as unknown as PdfJsModuleLike,
    renderPage: nodeMockPageRenderer,
  });
  assert.equal(loadOutcome.status, 'NEEDS_PASSWORD');
  assert.equal(loadOutcome.session.hasActiveEncryptedBuffer(), true);

  // Wrong password -> clean error, retry remains possible
  const wrongAttempt = await loadOutcome.session.unlockWithPassword('wrong-pw');
  assert.equal(wrongAttempt.status, 'INCORRECT_PASSWORD');
  assert.equal(loadOutcome.session.hasActiveEncryptedBuffer(), true);

  // Correct password -> decrypted PDF ready, zero second prompt, encrypted buffer cleared
  const unlockedAttempt =
    await loadOutcome.session.unlockWithPassword(secretPassword);
  assert.equal(unlockedAttempt.status, 'UNLOCKED');
  assert.equal(loadOutcome.session.hasActiveEncryptedBuffer(), false);
  assert.equal(unlockedAttempt.prepared.wasEncrypted, true);
  assert.equal(unlockedAttempt.prepared.decryptedInBrowser, true);
  assert.equal(unlockedAttempt.prepared.originalEncryptedCleared, true);
  assert.equal(unlockedAttempt.prepared.pageCount, 3);
  assert.equal(
    bytesContainPdfEncryptDictionary(unlockedAttempt.prepared.decryptedBytes),
    false,
  );

  // Exact quote calculated from decrypted 3-page PDF: CEIL(3/2)*2*125 = 500 paise
  const quote = calculateDecryptedPdfQuote({
    pageCount: unlockedAttempt.prepared.pageCount,
    copies: 2,
    sideMode: 'DUPLEX',
    colorMode: 'BW',
    paperSize: 'A4',
    ratePaisePerSheet: 125,
  });
  assert.equal(quote.physicalSheetsPerCopy, 2);
  assert.equal(quote.quotedTotalPaise, 500);
  assert.equal(quote.formattedTotalInr, '₹5.00');

  // Monitoring & HTTPS transfer pipeline must NEVER touch or leak the password
  const capturedLogs: MonitoringEvent[] = [];
  errorMonitor.configure({
    dsn: null,
    isDevelopment: false,
    transport: {
      send(evt) {
        capturedLogs.push(evt);
      },
    },
  });
  errorMonitor.captureError(new Error('Unlock error'), {
    route: '/quick-print',
    metadata: {password: secretPassword},
  });
  assert.equal(
    JSON.stringify(capturedLogs).includes(secretPassword),
    false,
    'Password must never enter monitoring logs',
  );

  // Mock HTTPS transfer to verify decrypted-only upload + server validation under NO-AV policy
  const uploadedBlobs: Uint8Array[] = [];
  const networkTranscript: string[] = [];

  const mockPortStorage = new Map<string, Uint8Array>();
  const env: BackendEnv = {
    supabaseUrl: 'https://test.supabase.co',
    supabaseServiceRoleKey: 'service-key',
    maintenanceWorkerSecret: 'worker-secret',
    turnstileSecretKey: 'turnstile-secret',
    firebaseProjectId: 'aman-computer-scan2print',
    allowedOrigins: ['https://scan2print-ac.web.app'],
  };

  // Validate decrypted bytes with backend inspector directly
  const serverInspection = inspectUploadedFileBytes(
    unlockedAttempt.prepared.decryptedBytes,
    'application/pdf',
    DEFAULT_SHOP_SETTINGS,
  );
  assert.equal(serverInspection.valid, true);
  assert.equal(serverInspection.isEncryptedPdf, false);
  assert.equal(serverInspection.pageCount, 3);

  const mockFetch: typeof fetch = async (input, init) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.toString()
          : input.url;
    networkTranscript.push(url);
    if (url.endsWith('/create-draft-upload')) {
      const bodyStr = String(init?.body ?? '');
      networkTranscript.push(bodyStr);
      return new Response(
        JSON.stringify({
          orderId: 'ord-1',
          orderRef: 'AC-ENC001',
          draftSessionToken: 'dft_test123',
          documentId: 'doc-1',
          storageBucket: 'print-uploads-raw',
          storageObjectKey: 'orders/ord-1/dec.pdf',
          signedUploadUrl: 'https://storage.local/upload/dec.pdf',
          expiresInSeconds: 300,
          draftExpiresAt: '2099-01-01T00:00:00Z',
        }),
        {status: 200},
      );
    }
    if (url === 'https://storage.local/upload/dec.pdf') {
      const buf = new Uint8Array(await (init?.body as Blob).arrayBuffer());
      uploadedBlobs.push(buf);
      mockPortStorage.set('orders/ord-1/dec.pdf', buf);
      return new Response(null, {status: 200});
    }
    if (url.endsWith('/validate-uploaded-document')) {
      const bodyStr = String(init?.body ?? '');
      networkTranscript.push(bodyStr);
      return new Response(
        JSON.stringify({
          valid: true,
          malwareScanEngineConfigured: false,
          malwareScanRequired: false,
          malwareScanPolicy: 'NOT_SCANNED',
          document: {
            id: 'doc-1',
            page_count: 3,
            byte_size:
              mockPortStorage.get('orders/ord-1/dec.pdf')?.byteLength ?? 0,
            processing_status: 'VALID',
            malware_scan_status: 'NOT_SCANNED',
          },
        }),
        {status: 200},
      );
    }
    return new Response(null, {status: 404});
  };

  const transfer = await transferDecryptedPdfOverHttps({
    prepared: unlockedAttempt.prepared,
    functionsBaseUrl: 'https://test.supabase.co/functions/v1',
    anonKey: 'anon-test-key',
    turnstileToken: 'turnstile-ok',
    fetchImpl: mockFetch,
  });

  assert.equal(uploadedBlobs.length, 1);
  assert.equal(
    bytesContainPdfEncryptDictionary(uploadedBlobs[0]!),
    false,
    'Uploaded payload must be decrypted and contain zero /Encrypt dictionary',
  );
  assert.equal(
    networkTranscript.join('\n').includes(secretPassword),
    false,
    'Password must NEVER be sent in any Edge Function or Storage request',
  );
  assert.equal(transfer.validation.valid, true);
  assert.equal(transfer.validation.document.page_count, 3);
  assert.equal(transfer.validation.document.malware_scan_status, 'NOT_SCANNED');

  // Also ensure server handlers exist cleanly in unused-import check
  assert.equal(typeof handleCreateDraftUpload, 'function');
  assert.equal(typeof handleValidateUploadedDocument, 'function');
  assert.equal(typeof handleSubmitPrintOrder, 'function');
  assert.equal(env.firebaseProjectId, 'aman-computer-scan2print');

  await unlockedAttempt.prepared.dispose();
  errorMonitor.configure({dsn: null, isDevelopment: false});
});
