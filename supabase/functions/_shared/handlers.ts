/**
 * AC Scan2Print — Phase 04 Edge Function HTTP Handlers & Port Contracts
 * Authority: Architecture MD §4-§14, §19; Phase 01 P1-DEC-04..09
 *
 * Framework-agnostic Web Fetch Request/Response handlers so all routes run in
 * Supabase Deno Edge Functions AND can be unit-tested end-to-end with zero mocks
 * of business logic.
 */

import {
  canCustomerCancelOrder,
  canFinalizeOrderPurge,
  computeNextDeletionRetry,
  isDraftExpired,
  isJobLeaseExpired,
  isPhysicalCompletionConfirmed,
} from './lifecycle.ts';
import {calculatePrintQuote, findActivePricingRule} from './pricing.ts';
import {matchDeterministicPrinterRule} from './routing.ts';
import {
  buildCustomerOrderStatusDTO,
  buildPublicConfigDTO,
  constantTimeEquals,
  generateHighEntropyToken,
  generateOrderReference,
  resolveTrustedClientIp,
  sha256Hex,
  verifyFirebaseAdminJwt,
  verifyTurnstileServerToken,
} from './security.ts';
import {
  ADMIN_MAX_SESSION_SECONDS,
  type AdminIdentityRecord,
  type AdminSessionDTO,
  type DeletionManifestItemRecord,
  type OrderDocumentRecord,
  type OrderRecord,
  type PricingRuleRecord,
  type PrintColorMode,
  type PrintJobRecord,
  type PrintSideMode,
  type PrinterRecord,
  type PrinterRoutingRuleRecord,
  type ShopSettingsConfig,
} from './types.ts';
import {
  buildPrivateStorageObjectKey,
  checkDailyGuestQuota,
  inspectUploadedFileBytes,
  sanitizeDisplayFilename,
  validateOrderAggregateLimits,
} from './validation.ts';

export interface BackendEnv {
  supabaseUrl: string;
  supabaseServiceRoleKey: string;
  maintenanceWorkerSecret: string;
  turnstileSecretKey: string;
  firebaseProjectId: string;
  allowedOrigins: string[];
}

export interface BackendPort {
  getShopSettings(): Promise<ShopSettingsConfig>;
  updateShopSettings(
    patch: Partial<ShopSettingsConfig>,
    adminId: string,
  ): Promise<ShopSettingsConfig>;
  getAdminIdentities(): Promise<AdminIdentityRecord[]>;
  getPrinters(): Promise<PrinterRecord[]>;
  getRoutingRules(): Promise<PrinterRoutingRuleRecord[]>;
  getPricingRules(): Promise<PricingRuleRecord[]>;
  upsertPricingRule(
    rule: Omit<
      PricingRuleRecord,
      'id' | 'effective_from' | 'effective_until'
    > & {
      id?: string;
    },
    adminId: string,
  ): Promise<PricingRuleRecord>;
  upsertRoutingRule(
    rule: Omit<PrinterRoutingRuleRecord, 'id'> & {id?: string},
  ): Promise<PrinterRoutingRuleRecord>;

  getGuestRateLimitWindow(
    subjectHash: string,
    windowDate: string,
  ): Promise<{orders_count: number; uploaded_bytes: number}>;
  incrementGuestRateLimitWindow(
    subjectHash: string,
    windowDate: string,
    addOrders: number,
    addBytes: number,
  ): Promise<void>;

  createDraftOrder(input: {
    orderRef: string;
    draftSessionHash: string;
    draftExpiresAtIso: string;
    qrCodeId?: string | null;
  }): Promise<OrderRecord>;
  getOrderById(orderId: string): Promise<OrderRecord | null>;
  getOrderByDraftSessionHash(hash: string): Promise<OrderRecord | null>;
  getOrderByPublicTokenHash(hash: string): Promise<OrderRecord | null>;
  getOrderByIdempotencyKey(key: string): Promise<OrderRecord | null>;
  updateOrder(
    orderId: string,
    patch: Partial<OrderRecord>,
  ): Promise<OrderRecord>;
  submitOrderAtomic(input: {
    orderId: string;
    idempotencyKey: string;
    publicTokenHash: string;
    orderRef: string;
    paperSize: string;
    colorMode: PrintColorMode;
    sideMode: PrintSideMode;
    copies: number;
    customerName: string | null;
    customerPhone: string | null;
  }): Promise<{
    order: OrderRecord;
    alreadySubmitted: boolean;
  }>;

  listOrderDocuments(orderId: string): Promise<OrderDocumentRecord[]>;
  getOrderDocumentById(documentId: string): Promise<OrderDocumentRecord | null>;
  createOrderDocument(
    doc: Omit<OrderDocumentRecord, 'id'>,
  ): Promise<OrderDocumentRecord>;
  updateOrderDocument(
    documentId: string,
    patch: Partial<OrderDocumentRecord>,
  ): Promise<OrderDocumentRecord>;

  listPrintJobsByOrder(orderId: string): Promise<PrintJobRecord[]>;
  updatePrintJob(
    jobId: string,
    patch: Partial<PrintJobRecord>,
  ): Promise<PrintJobRecord>;
  createPrintJob(job: Omit<PrintJobRecord, 'id'>): Promise<PrintJobRecord>;

  listOrderStatusHistory(
    orderId: string,
  ): Promise<{to_status: string; note: string | null; created_at: string}[]>;
  appendOrderStatusHistory(entry: {
    order_id: string;
    from_status: string | null;
    to_status: string;
    actor_type: 'GUEST' | 'SUPER_ADMIN' | 'BRIDGE_DEVICE' | 'SYSTEM_WORKER';
    actor_ref: string | null;
    note: string | null;
  }): Promise<void>;

  createDeletionManifestItem(
    item: Omit<DeletionManifestItemRecord, 'id'>,
  ): Promise<DeletionManifestItemRecord>;
  listDeletionManifestByOrder(
    orderId: string,
  ): Promise<DeletionManifestItemRecord[]>;
  listRetryableDeletionItems(
    nowIso: string,
  ): Promise<DeletionManifestItemRecord[]>;
  updateDeletionManifestItem(
    itemId: string,
    patch: Partial<DeletionManifestItemRecord>,
  ): Promise<DeletionManifestItemRecord>;

  createAdminNotification(entry: {
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    category: string;
    title: string;
    message: string;
    order_id?: string | null;
    printer_id?: string | null;
  }): Promise<void>;
  appendAdminAuditLog(entry: {
    actor_type: 'GUEST' | 'SUPER_ADMIN' | 'BRIDGE_DEVICE' | 'SYSTEM_WORKER';
    actor_id: string | null;
    action: string;
    target_type: string;
    target_id: string | null;
    reason: string | null;
    before_state?: unknown;
    after_state?: unknown;
  }): Promise<void>;

  recordAdminLoginTx(input: {
    adminId: string;
    isInteractiveLogin: boolean;
    note?: string | null;
  }): Promise<{
    adminId: string;
    email: string;
    displayName: string | null;
    lastLoginAt: string | null;
    tokensValidAfter: string | null;
  }>;
  revokeAdminTokensTx(input: {
    adminId: string;
    action: 'ADMIN_LOGOUT' | 'REVOKE_ADMIN_SESSIONS';
    reason?: string | null;
  }): Promise<{
    adminId: string;
    tokensValidAfter: string;
    tokensValidAfterEpochSec: number;
  }>;

  // Maintenance & Admin queries
  listExpiredDraftOrders(nowIso: string): Promise<OrderRecord[]>;
  listStaleActiveJobs(nowIso: string): Promise<PrintJobRecord[]>;
  listOrdersPendingPurge(): Promise<OrderRecord[]>;
  listUnresolvedExpiredRetentionOrders(nowIso: string): Promise<OrderRecord[]>;
  listAdminOrders(): Promise<OrderRecord[]>;
  listDeletionExceptions(): Promise<DeletionManifestItemRecord[]>;
  listAdminAuditLogs(): Promise<Record<string, unknown>[]>;
  purgeExpiredAuditMetadata(nowIso: string): Promise<number>;

  // Private Storage operations (never public URLs)
  createSignedUploadUrl(
    bucket: string,
    objectKey: string,
  ): Promise<{signedUrl: string; expiresInSeconds: number}>;
  downloadPrivateObject(bucket: string, objectKey: string): Promise<Uint8Array>;
  deletePrivateObject(bucket: string, objectKey: string): Promise<void>;
  verifyPrivateObjectAbsent(
    bucket: string,
    objectKey: string,
  ): Promise<boolean>;
  scanDocumentForMalware?(
    bucket: string,
    objectKey: string,
    bytes: Uint8Array,
  ): Promise<'CLEAN' | 'INFECTED' | 'NOT_SCANNED'>;
}

export interface HandlerDeps {
  env: BackendEnv;
  port: BackendPort;
  fetchImpl?: typeof fetch;
  now?: () => Date;
}

function buildCorsHeaders(
  req: Request,
  allowedOrigins: readonly string[],
): Record<string, string> {
  const requestOrigin = req.headers.get('origin');
  const fallbackOrigin = allowedOrigins[0] ?? 'https://scan2print-ac.web.app';
  const matchedOrigin =
    requestOrigin && allowedOrigins.includes(requestOrigin)
      ? requestOrigin
      : fallbackOrigin;

  return {
    'Access-Control-Allow-Origin': matchedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers':
      'authorization, content-type, x-client-info, apikey, x-draft-session, x-idempotency-key',
    Vary: 'Origin',
    'X-Content-Type-Options': 'nosniff',
  };
}

function jsonResponse(
  req: Request,
  env: BackendEnv,
  status: number,
  body: unknown,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...buildCorsHeaders(req, env.allowedOrigins),
    },
  });
}

function errorResponse(
  req: Request,
  env: BackendEnv,
  status: number,
  code: string,
  message: string,
): Response {
  return jsonResponse(req, env, status, {error: {code, message}});
}

function handlePreflight(req: Request, env: BackendEnv): Response | null {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: buildCorsHeaders(req, env.allowedOrigins),
    });
  }
  return null;
}

async function parseJsonBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

// ----------------------------------------------------------------------------
// 1. GET /public-config
// ----------------------------------------------------------------------------
export async function handlePublicConfig(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'GET') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use GET.');
  }

  const [settings, printers, pricingRules] = await Promise.all([
    deps.port.getShopSettings(),
    deps.port.getPrinters(),
    deps.port.getPricingRules(),
  ]);

  return jsonResponse(
    req,
    deps.env,
    200,
    buildPublicConfigDTO(settings, printers, pricingRules),
  );
}

// ----------------------------------------------------------------------------
// 2. POST /create-draft-upload
// ----------------------------------------------------------------------------
export async function handleCreateDraftUpload(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'POST') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }

  const body = await parseJsonBody<{
    turnstileToken?: string;
    draftSessionToken?: string;
    fileName?: string;
    declaredMimeType?: string;
    declaredByteSize?: number;
  }>(req);

  if (!body || !body.fileName || typeof body.declaredByteSize !== 'number') {
    return errorResponse(
      req,
      deps.env,
      400,
      'INVALID_REQUEST',
      'fileName and numeric declaredByteSize are required.',
    );
  }

  const settings = await deps.port.getShopSettings();
  if (settings.maintenance_mode) {
    return errorResponse(
      req,
      deps.env,
      503,
      'SHOP_MAINTENANCE',
      settings.maintenance_message ??
        'Quick Print is temporarily paused for maintenance.',
    );
  }

  const now = deps.now ? deps.now() : new Date();
  const windowDate = now.toISOString().slice(0, 10);
  const clientIp = resolveTrustedClientIp(req);

  // Existing draft session or fresh draft verified by Cloudflare Turnstile
  let order: OrderRecord | null = null;
  let plainDraftToken = body.draftSessionToken?.trim() ?? '';

  const EDITABLE_DRAFT_STATES = new Set([
    'DRAFT',
    'VALIDATING',
    'READY_TO_SUBMIT',
    'QUOTED',
    'VALIDATION_FAILED',
  ]);

  if (plainDraftToken) {
    const draftHash = await sha256Hex(plainDraftToken);
    order = await deps.port.getOrderByDraftSessionHash(draftHash);
    if (
      !order ||
      !EDITABLE_DRAFT_STATES.has(order.status) ||
      isDraftExpired(order.draft_expires_at, now)
    ) {
      return errorResponse(
        req,
        deps.env,
        401,
        'DRAFT_EXPIRED_OR_INVALID',
        'Draft session is invalid, already submitted, or expired. Please start a new upload.',
      );
    }
  } else {
    if (settings.turnstile_enforced) {
      const turnstile = await verifyTurnstileServerToken(
        body.turnstileToken ?? '',
        clientIp === 'unknown' ? null : clientIp,
        deps.env.turnstileSecretKey,
        deps.fetchImpl,
      );
      if (!turnstile.success) {
        return errorResponse(
          req,
          deps.env,
          403,
          'TURNSTILE_FAILED',
          'Human verification failed. Please retry Turnstile check.',
        );
      }
    }
  }

  if (
    body.declaredByteSize <= 0 ||
    body.declaredByteSize > settings.max_file_size_bytes
  ) {
    return errorResponse(
      req,
      deps.env,
      400,
      'FILE_SIZE_LIMIT_EXCEEDED',
      `File size must be between 1 byte and ${settings.max_file_size_bytes} bytes.`,
    );
  }

  const subjectHash = await sha256Hex(
    clientIp !== 'unknown'
      ? `ip:${clientIp}`
      : `draft:${plainDraftToken || 'new-guest'}`,
  );
  const quotaWindow = await deps.port.getGuestRateLimitWindow(
    subjectHash,
    windowDate,
  );
  const quotaCheck = checkDailyGuestQuota(
    quotaWindow.orders_count,
    quotaWindow.uploaded_bytes,
    body.declaredByteSize,
    settings,
  );
  if (!quotaCheck.allowed) {
    return errorResponse(
      req,
      deps.env,
      429,
      quotaCheck.errorCode ?? 'QUOTA_EXCEEDED',
      quotaCheck.errorMessage ?? 'Daily guest limit exceeded.',
    );
  }

  const declaredMime = (body.declaredMimeType ?? '').trim().toLowerCase();
  const ext =
    declaredMime === 'application/pdf'
      ? 'pdf'
      : declaredMime === 'image/jpeg' || declaredMime === 'image/jpg'
        ? 'jpg'
        : declaredMime === 'image/png'
          ? 'png'
          : null;

  if (!ext) {
    return errorResponse(
      req,
      deps.env,
      400,
      'UNSUPPORTED_FORMAT',
      'Only PDF, JPG, and PNG files are allowed.',
    );
  }

  if (!order) {
    plainDraftToken = generateHighEntropyToken('dft');
    const draftHash = await sha256Hex(plainDraftToken);
    const expiresAt = new Date(
      now.getTime() + settings.draft_expiry_minutes * 60_000,
    ).toISOString();
    order = await deps.port.createDraftOrder({
      orderRef: generateOrderReference(),
      draftSessionHash: draftHash,
      draftExpiresAtIso: expiresAt,
    });
    await deps.port.incrementGuestRateLimitWindow(
      subjectHash,
      windowDate,
      1,
      body.declaredByteSize,
    );
  } else {
    const existingDocs = await deps.port.listOrderDocuments(order.id);
    const aggCheck = validateOrderAggregateLimits(
      existingDocs,
      body.declaredByteSize,
      0,
      settings,
    );
    if (!aggCheck.allowed) {
      return errorResponse(
        req,
        deps.env,
        400,
        aggCheck.errorCode ?? 'ORDER_LIMIT_EXCEEDED',
        aggCheck.errorMessage ?? 'Order file limit exceeded.',
      );
    }
    await deps.port.incrementGuestRateLimitWindow(
      subjectHash,
      windowDate,
      0,
      body.declaredByteSize,
    );
  }

  const randomObjectId = crypto.randomUUID();
  const storageObjectKey = buildPrivateStorageObjectKey(
    order.id,
    ext,
    randomObjectId,
  );

  const document = await deps.port.createOrderDocument({
    order_id: order.id,
    display_name: sanitizeDisplayFilename(body.fileName),
    mime_type:
      ext === 'pdf'
        ? 'application/pdf'
        : ext === 'jpg'
          ? 'image/jpeg'
          : 'image/png',
    extension: ext,
    byte_size: body.declaredByteSize,
    sha256_checksum: null,
    page_count: 0,
    processing_status: 'UPLOAD_INTENT',
    validation_error_code: null,
    validation_error_message: null,
    malware_scan_status: 'PENDING',
    storage_bucket: 'print-uploads-raw',
    storage_object_key: storageObjectKey,
  });

  await deps.port.createDeletionManifestItem({
    order_id: order.id,
    document_id: document.id,
    object_kind: 'ORIGINAL_UPLOAD',
    storage_bucket: 'print-uploads-raw',
    storage_object_key: storageObjectKey,
    byte_size: body.declaredByteSize,
    outcome: 'PENDING',
    retry_count: 0,
    next_retry_at: null,
    last_error_category: null,
    verified_absent_at: null,
    deleted_at: null,
  });

  const signedUpload = await deps.port.createSignedUploadUrl(
    'print-uploads-raw',
    storageObjectKey,
  );

  return jsonResponse(req, deps.env, 200, {
    orderId: order.id,
    orderRef: order.order_ref,
    draftSessionToken: plainDraftToken,
    documentId: document.id,
    storageBucket: 'print-uploads-raw',
    storageObjectKey,
    signedUploadUrl: signedUpload.signedUrl,
    expiresInSeconds: signedUpload.expiresInSeconds,
    draftExpiresAt: order.draft_expires_at,
  });
}

// ----------------------------------------------------------------------------
// 3. POST /validate-uploaded-document
// ----------------------------------------------------------------------------
export async function handleValidateUploadedDocument(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'POST') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }

  const body = await parseJsonBody<{
    draftSessionToken?: string;
    documentId?: string;
  }>(req);

  if (!body?.draftSessionToken || !body.documentId) {
    return errorResponse(
      req,
      deps.env,
      400,
      'INVALID_REQUEST',
      'draftSessionToken and documentId are required.',
    );
  }

  const now = deps.now ? deps.now() : new Date();
  const nowIso = now.toISOString();
  const draftHash = await sha256Hex(body.draftSessionToken.trim());
  const order = await deps.port.getOrderByDraftSessionHash(draftHash);
  if (!order) {
    return errorResponse(
      req,
      deps.env,
      401,
      'UNAUTHORIZED_DRAFT',
      'Invalid draft session.',
    );
  }

  const EDITABLE_DRAFT_STATES = new Set([
    'DRAFT',
    'VALIDATING',
    'READY_TO_SUBMIT',
    'QUOTED',
    'VALIDATION_FAILED',
  ]);
  if (
    !EDITABLE_DRAFT_STATES.has(order.status) ||
    isDraftExpired(order.draft_expires_at, now)
  ) {
    return errorResponse(
      req,
      deps.env,
      409,
      'DRAFT_LOCKED_OR_EXPIRED',
      'Draft order has expired or has already been submitted.',
    );
  }

  const doc = await deps.port.getOrderDocumentById(body.documentId);
  if (!doc || doc.order_id !== order.id) {
    return errorResponse(
      req,
      deps.env,
      404,
      'DOCUMENT_NOT_FOUND',
      'Document does not belong to this draft session.',
    );
  }

  const purgeRejectedDocument = async (reasonCode: string) => {
    await deps.port.deletePrivateObject(
      doc.storage_bucket,
      doc.storage_object_key,
    );
    const absent = await deps.port.verifyPrivateObjectAbsent(
      doc.storage_bucket,
      doc.storage_object_key,
    );
    const manifestItems = await deps.port.listDeletionManifestByOrder(order.id);
    const matchingManifest = manifestItems.find(
      (item) =>
        item.storage_bucket === doc.storage_bucket &&
        item.storage_object_key === doc.storage_object_key,
    );
    if (matchingManifest && absent) {
      await deps.port.updateDeletionManifestItem(matchingManifest.id, {
        outcome: 'DELETED',
        deleted_at: nowIso,
        verified_absent_at: nowIso,
        last_error_category: reasonCode,
      });
    }
  };

  const settings = await deps.port.getShopSettings();
  let fileBytes: Uint8Array;
  try {
    fileBytes = await deps.port.downloadPrivateObject(
      doc.storage_bucket,
      doc.storage_object_key,
    );
  } catch {
    return errorResponse(
      req,
      deps.env,
      404,
      'UPLOADED_OBJECT_MISSING',
      'Uploaded document object could not be found in private storage.',
    );
  }

  if (fileBytes.byteLength > doc.byte_size) {
    await purgeRejectedDocument('ACTUAL_SIZE_EXCEEDS_DECLARED');
    const failedDoc = await deps.port.updateOrderDocument(doc.id, {
      processing_status: 'VALIDATION_FAILED',
      malware_scan_status: 'NOT_SCANNED',
      validation_error_code: 'SIZE_MISMATCH_EXCEEDS_DECLARED',
      validation_error_message:
        'Uploaded file size exceeded the declared quota allocation and has been removed.',
    });
    return jsonResponse(req, deps.env, 422, {
      valid: false,
      malwareScanEngineConfigured: Boolean(deps.port.scanDocumentForMalware),
      document: failedDoc,
    });
  }

  const inspection = inspectUploadedFileBytes(
    fileBytes,
    doc.mime_type,
    settings,
  );

  if (!inspection.valid) {
    await purgeRejectedDocument(inspection.errorCode ?? 'VALIDATION_FAILED');
    const failedDoc = await deps.port.updateOrderDocument(doc.id, {
      processing_status: 'VALIDATION_FAILED',
      malware_scan_status: 'NOT_SCANNED',
      validation_error_code: inspection.errorCode,
      validation_error_message: inspection.errorMessage,
    });
    return jsonResponse(req, deps.env, 422, {
      valid: false,
      malwareScanEngineConfigured: Boolean(deps.port.scanDocumentForMalware),
      document: failedDoc,
    });
  }

  const otherValidDocs = (await deps.port.listOrderDocuments(order.id)).filter(
    (d) =>
      d.id !== doc.id &&
      (d.processing_status === 'VALID' ||
        d.processing_status === 'PRINT_READY'),
  );
  const agg = validateOrderAggregateLimits(
    otherValidDocs,
    fileBytes.byteLength,
    inspection.pageCount,
    settings,
  );

  if (!agg.allowed) {
    await purgeRejectedDocument(agg.errorCode ?? 'ORDER_LIMIT_EXCEEDED');
    const failedDoc = await deps.port.updateOrderDocument(doc.id, {
      processing_status: 'VALIDATION_FAILED',
      malware_scan_status: 'NOT_SCANNED',
      validation_error_code: agg.errorCode,
      validation_error_message: agg.errorMessage,
    });
    return jsonResponse(req, deps.env, 422, {
      valid: false,
      malwareScanEngineConfigured: Boolean(deps.port.scanDocumentForMalware),
      document: failedDoc,
    });
  }

  // Server-side malware scanning only (NEVER trust client self-attestation;
  // never falsely mark unscanned files CLEAN).
  const scannerConfigured = Boolean(deps.port.scanDocumentForMalware);
  const malwareScanOutcome: 'CLEAN' | 'INFECTED' | 'NOT_SCANNED' = deps.port
    .scanDocumentForMalware
    ? await deps.port.scanDocumentForMalware(
        doc.storage_bucket,
        doc.storage_object_key,
        fileBytes,
      )
    : 'NOT_SCANNED';

  if (malwareScanOutcome === 'INFECTED') {
    await purgeRejectedDocument('MALWARE_DETECTED');
    const failedDoc = await deps.port.updateOrderDocument(doc.id, {
      processing_status: 'VALIDATION_FAILED',
      malware_scan_status: 'INFECTED',
      validation_error_code: 'MALWARE_DETECTED',
      validation_error_message:
        'Security scan rejected this file. It has been removed.',
    });
    return jsonResponse(req, deps.env, 422, {
      valid: false,
      malwareScanEngineConfigured: scannerConfigured,
      document: failedDoc,
    });
  }

  const checksumBuffer = await crypto.subtle.digest(
    'SHA-256',
    fileBytes as unknown as BufferSource,
  );
  const sha256 = Array.from(new Uint8Array(checksumBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  const validDoc = await deps.port.updateOrderDocument(doc.id, {
    byte_size: fileBytes.byteLength,
    sha256_checksum: sha256,
    page_count: inspection.pageCount,
    processing_status: 'VALID',
    malware_scan_status: malwareScanOutcome,
    validation_error_code: null,
    validation_error_message: null,
  });

  const allValid = [...otherValidDocs, validDoc];
  await deps.port.updateOrder(order.id, {
    status: 'READY_TO_SUBMIT',
    total_files: allValid.length,
    total_bytes: allValid.reduce((s, d) => s + d.byte_size, 0),
    total_pages: allValid.reduce((s, d) => s + d.page_count, 0),
  });

  return jsonResponse(req, deps.env, 200, {
    valid: true,
    malwareScanEngineConfigured: scannerConfigured,
    malwareScanRequired: settings.require_malware_scan,
    malwareScanPolicy: scannerConfigured ? malwareScanOutcome : 'NOT_SCANNED',
    document: validDoc,
  });
}

// ----------------------------------------------------------------------------
// 4. POST /calculate-quote
// ----------------------------------------------------------------------------
export async function handleCalculateQuote(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'POST') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }

  const body = await parseJsonBody<{
    draftSessionToken?: string;
    paperSize?: string;
    colorMode?: PrintColorMode;
    sideMode?: PrintSideMode;
    copies?: number;
  }>(req);

  if (
    !body?.draftSessionToken ||
    !body.paperSize ||
    !body.colorMode ||
    !body.sideMode ||
    typeof body.copies !== 'number'
  ) {
    return errorResponse(
      req,
      deps.env,
      400,
      'INVALID_REQUEST',
      'draftSessionToken, paperSize, colorMode, sideMode, and copies are required.',
    );
  }

  const now = deps.now ? deps.now() : new Date();
  const draftHash = await sha256Hex(body.draftSessionToken.trim());
  const order = await deps.port.getOrderByDraftSessionHash(draftHash);
  if (!order) {
    return errorResponse(
      req,
      deps.env,
      401,
      'UNAUTHORIZED_DRAFT',
      'Invalid draft session.',
    );
  }

  const QUOTABLE_STATES = new Set(['DRAFT', 'READY_TO_SUBMIT', 'QUOTED']);
  if (
    !QUOTABLE_STATES.has(order.status) ||
    isDraftExpired(order.draft_expires_at, now)
  ) {
    return errorResponse(
      req,
      deps.env,
      409,
      'DRAFT_LOCKED_OR_EXPIRED',
      'Order draft has expired or has already been submitted and can no longer be re-quoted.',
    );
  }

  const [settings, docs, pricingRules, printers, routingRules] =
    await Promise.all([
      deps.port.getShopSettings(),
      deps.port.listOrderDocuments(order.id),
      deps.port.getPricingRules(),
      deps.port.getPrinters(),
      deps.port.getRoutingRules(),
    ]);

  const validDocs = docs.filter(
    (d) =>
      (d.processing_status === 'VALID' ||
        d.processing_status === 'PRINT_READY') &&
      (settings.require_malware_scan
        ? d.malware_scan_status === 'CLEAN'
        : d.malware_scan_status === 'CLEAN' ||
          d.malware_scan_status === 'NOT_SCANNED'),
  );
  if (validDocs.length === 0) {
    return errorResponse(
      req,
      deps.env,
      400,
      'NO_VALID_DOCUMENTS',
      'Upload and validate at least one document before calculating a quote.',
    );
  }

  const totalPages = validDocs.reduce((sum, d) => sum + d.page_count, 0);
  const pricingRule = findActivePricingRule(
    pricingRules,
    body.paperSize,
    body.colorMode,
    body.sideMode,
    now,
  );
  if (!pricingRule) {
    return errorResponse(
      req,
      deps.env,
      422,
      'PRICING_RULE_UNAVAILABLE',
      'No active pricing rate is configured for the selected print options.',
    );
  }

  const routingCheck = matchDeterministicPrinterRule(
    {
      paperSize: body.paperSize,
      colorMode: body.colorMode,
      sideMode: body.sideMode,
    },
    routingRules,
    printers,
  );

  try {
    const quote = calculatePrintQuote({
      paperSize: body.paperSize,
      colorMode: body.colorMode,
      sideMode: body.sideMode,
      totalPages,
      copies: body.copies,
      ratePaisePerSheet: pricingRule.rate_paise_per_sheet,
      maxPagesPerOrder: settings.max_pages_per_order,
      maxCopies: settings.max_copies,
    });

    await deps.port.updateOrder(order.id, {
      status: 'QUOTED',
      paper_size: quote.paperSize,
      color_mode: quote.colorMode,
      side_mode: quote.sideMode,
      copies: quote.copies,
      total_pages: quote.totalPages,
      physical_sheets_per_copy: quote.physicalSheetsPerCopy,
      total_physical_sheets: quote.totalPhysicalSheets,
      quoted_rate_paise: quote.ratePaisePerSheet,
      quoted_total_paise: quote.quotedTotalPaise,
      quote_snapshot: quote as unknown as Record<string, unknown>,
    });

    return jsonResponse(req, deps.env, 200, {
      quote,
      optionAvailable: routingCheck.outcome !== 'ROUTING_BLOCKED',
    });
  } catch (err) {
    return errorResponse(
      req,
      deps.env,
      400,
      'QUOTE_VALIDATION_ERROR',
      err instanceof Error ? err.message : 'Invalid quote parameters.',
    );
  }
}

// ----------------------------------------------------------------------------
// 5. POST /submit-print-order
// ----------------------------------------------------------------------------
export async function handleSubmitPrintOrder(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'POST') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }

  const body = await parseJsonBody<{
    draftSessionToken?: string;
    idempotencyKey?: string;
    paperSize?: string;
    colorMode?: PrintColorMode;
    sideMode?: PrintSideMode;
    copies?: number;
    customerName?: string;
    customerPhone?: string;
  }>(req);

  const headerIdempotency = req.headers.get('x-idempotency-key')?.trim();
  const idempotencyKey = body?.idempotencyKey?.trim() || headerIdempotency;

  if (
    !body?.draftSessionToken ||
    !idempotencyKey ||
    !body.paperSize ||
    !body.colorMode ||
    !body.sideMode ||
    typeof body.copies !== 'number'
  ) {
    return errorResponse(
      req,
      deps.env,
      400,
      'INVALID_REQUEST',
      'draftSessionToken, idempotencyKey, paperSize, colorMode, sideMode, and copies are required.',
    );
  }

  const draftHash = await sha256Hex(body.draftSessionToken.trim());
  const order = await deps.port.getOrderByDraftSessionHash(draftHash);
  if (!order) {
    return errorResponse(
      req,
      deps.env,
      401,
      'UNAUTHORIZED_DRAFT',
      'Invalid draft session.',
    );
  }

  // Generate fresh public tracking token & store ONLY its SHA-256 hash in DB
  const publicToken = generateHighEntropyToken('tok');
  const publicTokenHash = await sha256Hex(publicToken);

  try {
    const result = await deps.port.submitOrderAtomic({
      orderId: order.id,
      idempotencyKey,
      publicTokenHash,
      orderRef: order.order_ref,
      paperSize: body.paperSize,
      colorMode: body.colorMode,
      sideMode: body.sideMode,
      copies: body.copies,
      customerName: body.customerName?.trim() || null,
      customerPhone: body.customerPhone?.trim() || null,
    });

    if (result.order.status === 'EXPIRED') {
      return errorResponse(
        req,
        deps.env,
        410,
        'DRAFT_EXPIRED',
        'Draft order has expired and cannot be submitted. Please start a new upload.',
      );
    }

    return jsonResponse(req, deps.env, 200, {
      orderRef: result.order.order_ref,
      status: result.order.status,
      quotedTotalPaise: result.order.quoted_total_paise,
      alreadySubmitted: result.alreadySubmitted,
      publicToken: result.alreadySubmitted ? undefined : publicToken,
      trackingPath: result.alreadySubmitted
        ? undefined
        : `/order/${publicToken}`,
    });
  } catch (err) {
    return errorResponse(
      req,
      deps.env,
      422,
      'ORDER_SUBMISSION_FAILED',
      err instanceof Error ? err.message : 'Unable to submit print order.',
    );
  }
}

// ----------------------------------------------------------------------------
// 6. GET / POST /get-order-status
// ----------------------------------------------------------------------------
export async function handleGetOrderStatus(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;

  const url = new URL(req.url);
  let publicToken = url.searchParams.get('token')?.trim() ?? '';
  let action: string | null = null;

  if (req.method === 'POST') {
    const body = await parseJsonBody<{publicToken?: string; action?: string}>(
      req,
    );
    publicToken = body?.publicToken?.trim() ?? publicToken;
    action = body?.action ?? null;
  } else if (req.method !== 'GET') {
    return errorResponse(
      req,
      deps.env,
      405,
      'METHOD_NOT_ALLOWED',
      'Use GET or POST.',
    );
  }

  if (!publicToken || publicToken.length < 16) {
    return errorResponse(
      req,
      deps.env,
      401,
      'INVALID_ORDER_TOKEN',
      'Valid public order token is required.',
    );
  }

  const tokenHash = await sha256Hex(publicToken);
  const order = await deps.port.getOrderByPublicTokenHash(tokenHash);
  if (!order) {
    return errorResponse(
      req,
      deps.env,
      404,
      'ORDER_NOT_FOUND',
      'No order matched this tracking token.',
    );
  }

  const [docs, jobs, timeline] = await Promise.all([
    deps.port.listOrderDocuments(order.id),
    deps.port.listPrintJobsByOrder(order.id),
    deps.port.listOrderStatusHistory(order.id),
  ]);

  const cancelEligibility = canCustomerCancelOrder(order.status, jobs);

  if (req.method === 'POST' && action === 'cancel') {
    if (!cancelEligibility.allowed) {
      return errorResponse(
        req,
        deps.env,
        409,
        'CANCELLATION_BLOCKED',
        cancelEligibility.reason ?? 'Order can no longer be cancelled.',
      );
    }

    const updated = await deps.port.updateOrder(order.id, {
      status: 'CANCELLED',
      deletion_status: 'PENDING',
    });
    for (const job of jobs) {
      if (
        job.status === 'QUEUED' ||
        job.status === 'CREATED' ||
        job.status === 'READY'
      ) {
        await deps.port.updatePrintJob(job.id, {status: 'CANCELLED'});
      }
    }
    await deps.port.appendOrderStatusHistory({
      order_id: order.id,
      from_status: order.status,
      to_status: 'CANCELLED',
      actor_type: 'GUEST',
      actor_ref: order.order_ref,
      note: 'Order cancelled by customer prior to bridge dispatch',
    });

    const refreshedTimeline = await deps.port.listOrderStatusHistory(order.id);
    return jsonResponse(
      req,
      deps.env,
      200,
      buildCustomerOrderStatusDTO(updated, docs, refreshedTimeline, false),
    );
  }

  return jsonResponse(
    req,
    deps.env,
    200,
    buildCustomerOrderStatusDTO(
      order,
      docs,
      timeline,
      cancelEligibility.allowed,
    ),
  );
}

// ----------------------------------------------------------------------------
// 7. POST /admin-operations (Firebase ID Token + Super Admin Allowlist)
// ----------------------------------------------------------------------------
export async function handleAdminOperations(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'POST') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }

  const allowlist = await deps.port.getAdminIdentities();
  const nowSec = Math.floor(
    (deps.now ? deps.now() : new Date()).getTime() / 1000,
  );
  const authResult = await verifyFirebaseAdminJwt(
    req.headers.get('authorization'),
    deps.env.firebaseProjectId,
    allowlist,
    deps.fetchImpl,
    nowSec,
  );

  if (!authResult.ok) {
    if (authResult.status === 403) {
      try {
        await deps.port.appendAdminAuditLog({
          actor_type: 'SUPER_ADMIN',
          actor_id: authResult.deniedUid ?? null,
          action: 'ADMIN_ACCESS_DENIED',
          target_type: 'admin_identities',
          target_id: authResult.deniedUid ?? null,
          reason: authResult.error,
        });
      } catch {
        // Never leak internal audit failure or weaken 403 authorization rejection
      }
    }
    return errorResponse(
      req,
      deps.env,
      authResult.status,
      authResult.code,
      authResult.error,
    );
  }

  const body = await parseJsonBody<{
    operation?: string;
    payload?: Record<string, unknown>;
  }>(req);

  if (!body?.operation) {
    return errorResponse(
      req,
      deps.env,
      400,
      'MISSING_OPERATION',
      'Admin operation name is required.',
    );
  }

  const adminId = authResult.admin.id;
  const payload = body.payload ?? {};

  switch (body.operation) {
    case 'verify_admin_session': {
      const trigger = payload.trigger === 'login' ? 'login' : 'resume';
      const note = typeof payload.note === 'string' ? payload.note : null;
      try {
        const tx = await deps.port.recordAdminLoginTx({
          adminId,
          isInteractiveLogin: trigger === 'login',
          note,
        });
        const sessionExpiresAt = new Date(
          (authResult.claims.authTimeSeconds + ADMIN_MAX_SESSION_SECONDS) *
            1000,
        ).toISOString();
        const session: AdminSessionDTO = {
          adminId: tx.adminId,
          email: tx.email,
          displayName: tx.displayName,
          authTimeSeconds: authResult.claims.authTimeSeconds,
          sessionExpiresAt,
          lastLoginAt: tx.lastLoginAt,
          tokensValidAfter: tx.tokensValidAfter,
        };
        return jsonResponse(req, deps.env, 200, {session});
      } catch {
        return errorResponse(
          req,
          deps.env,
          500,
          'ADMIN_SESSION_TX_FAILED',
          'Failed to verify and record Super Admin session state.',
        );
      }
    }

    case 'record_admin_logout': {
      const reason = typeof payload.reason === 'string' ? payload.reason : null;
      try {
        const revoked = await deps.port.revokeAdminTokensTx({
          adminId,
          action: 'ADMIN_LOGOUT',
          reason,
        });
        return jsonResponse(req, deps.env, 200, {
          loggedOut: true,
          tokensValidAfter: revoked.tokensValidAfter,
          tokensValidAfterEpochSec: revoked.tokensValidAfterEpochSec,
        });
      } catch {
        return errorResponse(
          req,
          deps.env,
          500,
          'ADMIN_LOGOUT_TX_FAILED',
          'Server-side session revocation could not be committed.',
        );
      }
    }

    case 'revoke_admin_sessions': {
      const reason = typeof payload.reason === 'string' ? payload.reason : null;
      try {
        const revoked = await deps.port.revokeAdminTokensTx({
          adminId,
          action: 'REVOKE_ADMIN_SESSIONS',
          reason,
        });
        return jsonResponse(req, deps.env, 200, {
          revoked: true,
          tokensValidAfter: revoked.tokensValidAfter,
          tokensValidAfterEpochSec: revoked.tokensValidAfterEpochSec,
        });
      } catch {
        return errorResponse(
          req,
          deps.env,
          500,
          'ADMIN_REVOKE_TX_FAILED',
          'Server-side session revocation could not be committed.',
        );
      }
    }

    case 'list_orders': {
      const orders = await deps.port.listAdminOrders();
      return jsonResponse(req, deps.env, 200, {orders});
    }

    case 'list_deletion_exceptions': {
      const items = await deps.port.listDeletionExceptions();
      return jsonResponse(req, deps.env, 200, {items});
    }

    case 'list_printers_and_rules': {
      const [printers, rules] = await Promise.all([
        deps.port.getPrinters(),
        deps.port.getRoutingRules(),
      ]);
      return jsonResponse(req, deps.env, 200, {printers, rules});
    }

    case 'upsert_pricing_rule': {
      const paperSize = String(payload.paperSize ?? '')
        .trim()
        .toUpperCase();
      const colorMode = payload.colorMode as PrintColorMode;
      const sideMode = payload.sideMode as PrintSideMode;
      const ratePaise = Number(payload.ratePaisePerSheet);
      const isActive =
        payload.isActive === undefined ? true : Boolean(payload.isActive);

      if (
        !paperSize ||
        (colorMode !== 'BW' && colorMode !== 'COLOUR') ||
        (sideMode !== 'SINGLE' && sideMode !== 'DUPLEX') ||
        !Number.isInteger(ratePaise) ||
        ratePaise < 0
      ) {
        return errorResponse(
          req,
          deps.env,
          400,
          'INVALID_PRICING_RULE',
          'Valid paperSize, colorMode, sideMode, and non-negative integer ratePaisePerSheet are required.',
        );
      }

      const saved = await deps.port.upsertPricingRule(
        {
          id: typeof payload.id === 'string' ? payload.id : undefined,
          paper_size: paperSize,
          color_mode: colorMode,
          side_mode: sideMode,
          rate_paise_per_sheet: ratePaise,
          is_active: isActive,
        },
        adminId,
      );
      await deps.port.appendAdminAuditLog({
        actor_type: 'SUPER_ADMIN',
        actor_id: adminId,
        action: 'UPSERT_PRICING_RULE',
        target_type: 'pricing_rules',
        target_id: saved.id,
        reason:
          typeof payload.reason === 'string'
            ? payload.reason
            : 'Admin rate update',
        after_state: saved,
      });
      return jsonResponse(req, deps.env, 200, {rule: saved});
    }

    case 'update_shop_settings': {
      const before = await deps.port.getShopSettings();
      const allowedPatch: Partial<ShopSettingsConfig> = {};
      if (typeof payload.maintenance_mode === 'boolean') {
        allowedPatch.maintenance_mode = payload.maintenance_mode;
      }
      if (
        typeof payload.maintenance_message === 'string' ||
        payload.maintenance_message === null
      ) {
        allowedPatch.maintenance_message = payload.maintenance_message;
      }
      if (typeof payload.optional_customer_name_enabled === 'boolean') {
        allowedPatch.optional_customer_name_enabled =
          payload.optional_customer_name_enabled;
      }
      if (typeof payload.optional_customer_phone_enabled === 'boolean') {
        allowedPatch.optional_customer_phone_enabled =
          payload.optional_customer_phone_enabled;
      }
      const after = await deps.port.updateShopSettings(allowedPatch, adminId);
      await deps.port.appendAdminAuditLog({
        actor_type: 'SUPER_ADMIN',
        actor_id: adminId,
        action: 'UPDATE_SHOP_SETTINGS',
        target_type: 'shop_settings',
        target_id: 'singleton',
        reason:
          typeof payload.reason === 'string'
            ? payload.reason
            : 'Admin settings update',
        before_state: before,
        after_state: after,
      });
      return jsonResponse(req, deps.env, 200, {settings: after});
    }

    case 'reconcile_uncertain_job': {
      const orderId = String(payload.orderId ?? '');
      const resolution = String(payload.resolution ?? '');
      const reason = String(payload.reason ?? '').trim();

      if (!orderId || !reason) {
        return errorResponse(
          req,
          deps.env,
          400,
          'RECONCILIATION_REASON_REQUIRED',
          'orderId and explicit reconciliation reason are required.',
        );
      }

      const order = await deps.port.getOrderById(orderId);
      if (!order) {
        return errorResponse(
          req,
          deps.env,
          404,
          'ORDER_NOT_FOUND',
          'Order not found.',
        );
      }

      if (resolution === 'CONFIRM_PRINTED_PHYSICALLY') {
        const jobs = await deps.port.listPrintJobsByOrder(order.id);
        for (const job of jobs) {
          if (
            job.status === 'NEEDS_RECONCILIATION' ||
            job.status === 'TIMED_OUT'
          ) {
            await deps.port.updatePrintJob(job.id, {
              status: 'COMPLETED',
              qz_ack_only: false,
              physical_completion_verified: true,
            });
          }
        }
        const updatedOrder = await deps.port.updateOrder(order.id, {
          status: 'PRINT_COMPLETED',
          collection_status: 'READY_FOR_COLLECTION',
          deletion_status: 'PENDING',
          print_completed_at: (deps.now
            ? deps.now()
            : new Date()
          ).toISOString(),
        });
        await deps.port.appendOrderStatusHistory({
          order_id: order.id,
          from_status: order.status,
          to_status: 'PRINT_COMPLETED',
          actor_type: 'SUPER_ADMIN',
          actor_ref: adminId,
          note: `Physical print verified by Super Admin: ${reason}`,
        });
        await deps.port.appendAdminAuditLog({
          actor_type: 'SUPER_ADMIN',
          actor_id: adminId,
          action: 'RECONCILE_CONFIRM_PRINTED',
          target_type: 'print_orders',
          target_id: order.id,
          reason,
        });
        return jsonResponse(req, deps.env, 200, {order: updatedOrder});
      }

      if (resolution === 'AUTHORIZE_SAFE_REPRINT') {
        if (order.deletion_status === 'PURGED') {
          return errorResponse(
            req,
            deps.env,
            409,
            'DOCUMENTS_ALREADY_PURGED',
            'Cannot reprint order after documents have been purged.',
          );
        }
        const newJob = await deps.port.createPrintJob({
          order_id: order.id,
          printer_id: order.assigned_printer_id,
          bridge_device_id: null,
          status: 'QUEUED',
          attempt_number: 2,
          auto_retry_count: 0,
          is_admin_reprint: true,
          reprint_reason: reason,
          lease_expires_at: null,
          qz_submitted_at: null,
          qz_ack_only: true,
          physical_completion_verified: false,
          failure_category: null,
          failure_detail: null,
        });
        const updatedOrder = await deps.port.updateOrder(order.id, {
          status: 'QUEUED',
        });
        await deps.port.appendAdminAuditLog({
          actor_type: 'SUPER_ADMIN',
          actor_id: adminId,
          action: 'AUTHORIZE_REPRINT',
          target_type: 'print_jobs',
          target_id: newJob.id,
          reason,
        });
        return jsonResponse(req, deps.env, 200, {
          order: updatedOrder,
          job: newJob,
        });
      }

      return errorResponse(
        req,
        deps.env,
        400,
        'INVALID_RESOLUTION',
        'Supported resolutions: CONFIRM_PRINTED_PHYSICALLY or AUTHORIZE_SAFE_REPRINT.',
      );
    }

    case 'mark_order_collected': {
      const orderId = String(payload.orderId ?? '');
      const order = await deps.port.getOrderById(orderId);
      if (!order) {
        return errorResponse(
          req,
          deps.env,
          404,
          'ORDER_NOT_FOUND',
          'Order not found.',
        );
      }
      if (order.collection_status === 'NOT_READY') {
        return errorResponse(
          req,
          deps.env,
          409,
          'ORDER_NOT_READY_FOR_COLLECTION',
          'Physical print must be confirmed before marking collected.',
        );
      }
      const updated = await deps.port.updateOrder(order.id, {
        collection_status: 'COLLECTED',
        collected_at: (deps.now ? deps.now() : new Date()).toISOString(),
      });
      await deps.port.appendAdminAuditLog({
        actor_type: 'SUPER_ADMIN',
        actor_id: adminId,
        action: 'MARK_ORDER_COLLECTED',
        target_type: 'print_orders',
        target_id: order.id,
        reason: 'Customer collected physical printout at counter',
      });
      return jsonResponse(req, deps.env, 200, {order: updated});
    }

    default:
      return errorResponse(
        req,
        deps.env,
        400,
        'UNSUPPORTED_ADMIN_OPERATION',
        `Unsupported operation "${body.operation}".`,
      );
  }
}

// ----------------------------------------------------------------------------
// 8. POST /maintenance-cleanup (Dedicated Worker Secret + Safe Dry-Run Mode)
// ----------------------------------------------------------------------------
export async function handleMaintenanceCleanup(
  req: Request,
  deps: HandlerDeps,
): Promise<Response> {
  const preflight = handlePreflight(req, deps.env);
  if (preflight) return preflight;
  if (req.method !== 'POST') {
    return errorResponse(req, deps.env, 405, 'METHOD_NOT_ALLOWED', 'Use POST.');
  }

  const expectedSecret = deps.env.maintenanceWorkerSecret?.trim() ?? '';
  if (!expectedSecret) {
    return errorResponse(
      req,
      deps.env,
      500,
      'WORKER_SECRET_NOT_CONFIGURED',
      'Maintenance worker secret is not configured.',
    );
  }

  const authHeader = req.headers.get('authorization')?.trim() ?? '';
  const headerSecret = req.headers.get('x-maintenance-secret')?.trim() ?? '';
  const expectedBearer = `Bearer ${expectedSecret}`;
  const authorized =
    constantTimeEquals(authHeader, expectedBearer) ||
    constantTimeEquals(headerSecret, expectedSecret);

  if (!authorized) {
    return errorResponse(
      req,
      deps.env,
      401,
      'UNAUTHORIZED_WORKER',
      'Valid maintenance worker secret is required.',
    );
  }

  const url = new URL(req.url);
  const body = await parseJsonBody<{dryRun?: boolean}>(req);
  const dryRun =
    url.searchParams.get('dryRun') === 'true' || body?.dryRun === true;

  const now = deps.now ? deps.now() : new Date();
  const nowIso = now.toISOString();
  const settings = await deps.port.getShopSettings();

  // 1. Expire abandoned DRAFT / VALIDATION_FAILED orders (> 2h) & schedule purge
  const expiredDrafts = await deps.port.listExpiredDraftOrders(nowIso);
  if (!dryRun) {
    for (const draft of expiredDrafts) {
      await deps.port.updateOrder(draft.id, {
        status: 'EXPIRED',
        deletion_status: 'PENDING',
      });
      await deps.port.appendOrderStatusHistory({
        order_id: draft.id,
        from_status: draft.status,
        to_status: 'EXPIRED',
        actor_type: 'SYSTEM_WORKER',
        actor_ref: 'maintenance-cleanup',
        note: 'Abandoned draft expired past 2-hour window',
      });
    }
  }

  // 2. Stuck-job lease monitor (> 5m) -> NEEDS_RECONCILIATION with ZERO auto-retries
  const staleJobs = await deps.port.listStaleActiveJobs(nowIso);
  let reconciledCount = 0;
  for (const job of staleJobs) {
    if (!isJobLeaseExpired(job.lease_expires_at, now)) {
      continue;
    }
    if (!dryRun) {
      await deps.port.updatePrintJob(job.id, {
        status: 'NEEDS_RECONCILIATION',
        failure_category: 'LEASE_TIMEOUT',
        failure_detail: 'Lease expired without verified physical completion',
      });
      await deps.port.updateOrder(job.order_id, {
        status: 'PRINT_OUTCOME_UNCERTAIN',
      });
      await deps.port.createAdminNotification({
        severity: 'WARNING',
        category: 'PRINT_OUTCOME_UNCERTAIN',
        title: 'Stuck print job requires reconciliation',
        message:
          'A print job exceeded its 5-minute lease timeout. Check physical printer output; auto-retry and deletion are blocked.',
        order_id: job.order_id,
      });
    }
    reconciledCount += 1;
  }

  // 3. Execute verified active-storage deletions (strictly ONLY when physical completion or cancel/expiry allows it)
  const retryItems = await deps.port.listRetryableDeletionItems(nowIso);
  let deletedCount = 0;
  let deletionFailedCount = 0;

  for (const item of retryItems) {
    const order = await deps.port.getOrderById(item.order_id);
    if (!order) continue;

    // Critical safeguard: never delete active files unless cancelled, expired, or physically confirmed printed
    if (
      order.status !== 'CANCELLED' &&
      order.status !== 'EXPIRED' &&
      order.status !== 'PRINT_COMPLETED' &&
      order.status !== 'DOCUMENTS_PURGING' &&
      order.status !== 'DELETION_PENDING' &&
      order.status !== 'DELETION_FAILED'
    ) {
      continue;
    }

    if (order.status === 'PRINT_COMPLETED') {
      const jobs = await deps.port.listPrintJobsByOrder(order.id);
      const anyConfirmed = jobs.some((j) => isPhysicalCompletionConfirmed(j));
      if (!anyConfirmed) {
        continue;
      }
    }

    if (dryRun) {
      deletedCount += 1;
      continue;
    }

    try {
      await deps.port.deletePrivateObject(
        item.storage_bucket,
        item.storage_object_key,
      );
      const absent = await deps.port.verifyPrivateObjectAbsent(
        item.storage_bucket,
        item.storage_object_key,
      );
      if (!absent) {
        throw new Error('OBJECT_STILL_PRESENT_AFTER_DELETE');
      }
      await deps.port.updateDeletionManifestItem(item.id, {
        outcome: 'DELETED',
        deleted_at: nowIso,
        verified_absent_at: nowIso,
        last_error_category: null,
      });
      deletedCount += 1;
    } catch (err) {
      const next = computeNextDeletionRetry(item.retry_count, settings, now);
      await deps.port.updateDeletionManifestItem(item.id, {
        outcome: next.exhausted ? 'ESCALATED' : 'FAILED',
        retry_count: next.nextRetryCount,
        next_retry_at: next.nextRetryAtIso,
        last_error_category:
          err instanceof Error ? err.message.slice(0, 64) : 'DELETE_ERROR',
      });
      await deps.port.updateOrder(order.id, {
        status: 'DELETION_FAILED',
        deletion_status: next.exhausted ? 'FAILED' : 'RETRY_SCHEDULED',
      });
      await deps.port.createAdminNotification({
        severity: 'CRITICAL',
        category: next.exhausted
          ? 'REPEATED_DELETION_FAILURE'
          : 'DELETION_FAILED',
        title: 'Document deletion retry required',
        message: `Object cleanup failed (${next.nextRetryCount}/${settings.deletion_max_retries}).`,
        order_id: order.id,
      });
      deletionFailedCount += 1;
    }
  }

  // 4. Finalize orders whose full Deletion Manifest is verified absent
  const pendingPurgeOrders = await deps.port.listOrdersPendingPurge();
  let finalizedOrders = 0;
  for (const order of pendingPurgeOrders) {
    const manifest = await deps.port.listDeletionManifestByOrder(order.id);
    if (canFinalizeOrderPurge(order.status, manifest)) {
      if (!dryRun) {
        await deps.port.updateOrder(order.id, {
          status:
            order.status === 'CANCELLED' || order.status === 'EXPIRED'
              ? order.status
              : 'COMPLETED',
          deletion_status: 'PURGED',
          purged_at: nowIso,
        });
      }
      finalizedOrders += 1;
    }
  }

  // 5. Flag 48h unresolved PRINT_FAILED / PRINT_OUTCOME_UNCERTAIN orders for Admin escalation (no blind purge)
  const expiredUnresolved =
    await deps.port.listUnresolvedExpiredRetentionOrders(nowIso);
  if (!dryRun) {
    for (const order of expiredUnresolved) {
      await deps.port.createAdminNotification({
        severity: 'CRITICAL',
        category: 'RETENTION_DEADLINE_EXPIRED',
        title: 'Unresolved order exceeded 48h retention deadline',
        message:
          'Order has exceeded the 48-hour failed/uncertain retention deadline and requires Admin cancellation or resolution.',
        order_id: order.id,
      });
    }
  }

  const purgedAuditMetadata = dryRun
    ? 0
    : await deps.port.purgeExpiredAuditMetadata(nowIso);

  return jsonResponse(req, deps.env, 200, {
    dryRun,
    expiredDrafts: expiredDrafts.length,
    reconciledStaleJobs: reconciledCount,
    deletedObjects: deletedCount,
    failedDeletions: deletionFailedCount,
    finalizedPurgedOrders: finalizedOrders,
    flaggedRetentionOrders: expiredUnresolved.length,
    purgedAuditMetadata,
  });
}
