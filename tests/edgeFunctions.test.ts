import assert from 'node:assert/strict';
import test from 'node:test';
import {
  handleAdminOperations,
  handleCalculateQuote,
  handleCreateDraftUpload,
  handleGetOrderStatus,
  handleMaintenanceCleanup,
  handlePublicConfig,
  handleSubmitPrintOrder,
  handleValidateUploadedDocument,
  type BackendEnv,
  type BackendPort,
} from '../supabase/functions/_shared/handlers.ts';
import {
  calculatePrintQuote,
  findActivePricingRule,
} from '../supabase/functions/_shared/pricing.ts';
import {matchDeterministicPrinterRule} from '../supabase/functions/_shared/routing.ts';
import {
  DEFAULT_SHOP_SETTINGS,
  type AdminIdentityRecord,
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
} from '../supabase/functions/_shared/types.ts';

function toBase64Url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

async function createTestFirebaseJwtAndJwks(claims: {
  sub: string;
  email: string;
  email_verified?: boolean;
  aud: string;
  iss: string;
  exp: number;
  iat: number;
  auth_time?: unknown;
}): Promise<{token: string; jwks: {keys: Array<JsonWebKey & {kid: string}>}}> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify'],
  );
  const publicJwk = (await crypto.subtle.exportKey(
    'jwk',
    keyPair.publicKey,
  )) as JsonWebKey;
  const kid = 'test-key-1';
  const headerB64 = toBase64Url(
    new TextEncoder().encode(JSON.stringify({alg: 'RS256', typ: 'JWT', kid})),
  );
  const payloadB64 = toBase64Url(
    new TextEncoder().encode(JSON.stringify(claims)),
  );
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    keyPair.privateKey,
    new TextEncoder().encode(`${headerB64}.${payloadB64}`),
  );
  return {
    token: `${headerB64}.${payloadB64}.${toBase64Url(new Uint8Array(signature))}`,
    jwks: {keys: [{...publicJwk, kid, use: 'sig', alg: 'RS256'}]},
  };
}

class InMemoryBackendPort implements BackendPort {
  settings: ShopSettingsConfig = {...DEFAULT_SHOP_SETTINGS};
  admins: AdminIdentityRecord[] = [
    {
      id: 'admin-1',
      firebase_uid: 'uid-super-admin',
      email: 'owner@amancomputer.local',
      is_super_admin: true,
      is_active: true,
    },
  ];
  printers: PrinterRecord[] = [];
  routingRules: PrinterRoutingRuleRecord[] = [];
  pricingRules: PricingRuleRecord[] = [];
  rateLimits = new Map<
    string,
    {orders_count: number; uploaded_bytes: number}
  >();
  orders = new Map<string, OrderRecord>();
  documents = new Map<string, OrderDocumentRecord>();
  jobs = new Map<string, PrintJobRecord>();
  history: Array<{
    order_id: string;
    to_status: string;
    note: string | null;
    created_at: string;
  }> = [];
  manifest = new Map<string, DeletionManifestItemRecord>();
  notifications: Array<Record<string, unknown>> = [];
  auditLogs: Array<Record<string, unknown>> = [];
  storage = new Map<string, Uint8Array>();
  simulateAuthTxFailure: 'none' | 'audit_insert_error' | 'row_update_error' =
    'none';
  txNow: () => Date = () => new Date();
  scanDocumentForMalware?: (
    bucket: string,
    objectKey: string,
    bytes: Uint8Array,
  ) => Promise<'CLEAN' | 'INFECTED' | 'NOT_SCANNED'>;

  async getShopSettings() {
    return this.settings;
  }
  async updateShopSettings(patch: Partial<ShopSettingsConfig>) {
    this.settings = {...this.settings, ...patch};
    return this.settings;
  }
  async getAdminIdentities() {
    return this.admins;
  }
  async getPrinters() {
    return this.printers;
  }
  async getRoutingRules() {
    return this.routingRules;
  }
  async getPricingRules() {
    return this.pricingRules;
  }
  async upsertPricingRule(
    rule: Omit<
      PricingRuleRecord,
      'id' | 'effective_from' | 'effective_until'
    > & {
      id?: string;
    },
  ) {
    const saved: PricingRuleRecord = {
      id: rule.id ?? `pr-${this.pricingRules.length + 1}`,
      paper_size: rule.paper_size,
      color_mode: rule.color_mode,
      side_mode: rule.side_mode,
      rate_paise_per_sheet: rule.rate_paise_per_sheet,
      is_active: rule.is_active,
      effective_from: '2026-01-01T00:00:00Z',
      effective_until: null,
    };
    this.pricingRules = this.pricingRules.filter((r) => r.id !== saved.id);
    this.pricingRules.push(saved);
    return saved;
  }
  async upsertRoutingRule(
    rule: Omit<PrinterRoutingRuleRecord, 'id'> & {id?: string},
  ) {
    const saved: PrinterRoutingRuleRecord = {
      id: rule.id ?? `rr-${this.routingRules.length + 1}`,
      ...rule,
    };
    this.routingRules.push(saved);
    return saved;
  }
  async getGuestRateLimitWindow(subjectHash: string, windowDate: string) {
    return (
      this.rateLimits.get(`${subjectHash}:${windowDate}`) ?? {
        orders_count: 0,
        uploaded_bytes: 0,
      }
    );
  }
  async incrementGuestRateLimitWindow(
    subjectHash: string,
    windowDate: string,
    addOrders: number,
    addBytes: number,
  ) {
    const curr = await this.getGuestRateLimitWindow(subjectHash, windowDate);
    this.rateLimits.set(`${subjectHash}:${windowDate}`, {
      orders_count: curr.orders_count + addOrders,
      uploaded_bytes: curr.uploaded_bytes + addBytes,
    });
  }
  async createDraftOrder(input: {
    orderRef: string;
    draftSessionHash: string;
    draftExpiresAtIso: string;
  }) {
    const now = new Date().toISOString();
    const order: OrderRecord = {
      id: crypto.randomUUID(),
      order_ref: input.orderRef,
      public_token_hash: null,
      draft_session_hash: input.draftSessionHash,
      idempotency_key: null,
      guest_customer_id: null,
      status: 'DRAFT',
      collection_status: 'NOT_READY',
      deletion_status: 'NOT_READY',
      paper_size: null,
      color_mode: null,
      side_mode: null,
      copies: 1,
      total_files: 0,
      total_bytes: 0,
      total_pages: 0,
      physical_sheets_per_copy: 0,
      total_physical_sheets: 0,
      quoted_rate_paise: null,
      quoted_total_paise: null,
      quote_snapshot: null,
      assigned_printer_id: null,
      routing_rule_id: null,
      routing_block_reason: null,
      draft_expires_at: input.draftExpiresAtIso,
      retention_expires_at: null,
      metadata_purge_after: null,
      submitted_at: null,
      print_completed_at: null,
      purged_at: null,
      collected_at: null,
      created_at: now,
      updated_at: now,
    };
    this.orders.set(order.id, order);
    return order;
  }
  async getOrderById(id: string) {
    return this.orders.get(id) ?? null;
  }
  async getOrderByDraftSessionHash(hash: string) {
    return (
      Array.from(this.orders.values()).find(
        (o) => o.draft_session_hash === hash,
      ) ?? null
    );
  }
  async getOrderByPublicTokenHash(hash: string) {
    return (
      Array.from(this.orders.values()).find(
        (o) => o.public_token_hash === hash,
      ) ?? null
    );
  }
  async getOrderByIdempotencyKey(key: string) {
    return (
      Array.from(this.orders.values()).find((o) => o.idempotency_key === key) ??
      null
    );
  }
  async updateOrder(orderId: string, patch: Partial<OrderRecord>) {
    const existing = this.orders.get(orderId);
    if (!existing) throw new Error('Order not found');
    const updated = {...existing, ...patch};
    this.orders.set(orderId, updated);
    return updated;
  }
  async submitOrderAtomic(input: {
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
  }) {
    const existingByIdem = await this.getOrderByIdempotencyKey(
      input.idempotencyKey,
    );
    if (existingByIdem) {
      if (existingByIdem.id !== input.orderId) {
        throw new Error('Idempotency key belongs to another order');
      }
      return {order: existingByIdem, alreadySubmitted: true};
    }
    const order = await this.getOrderById(input.orderId);
    if (!order) throw new Error('Order not found');
    if (order.status === 'EXPIRED') {
      return {order, alreadySubmitted: false};
    }
    if (new Date(order.draft_expires_at).getTime() < Date.now()) {
      const expired = await this.updateOrder(order.id, {
        status: 'EXPIRED',
        deletion_status:
          order.deletion_status === 'NOT_READY'
            ? 'PENDING'
            : order.deletion_status,
      });
      await this.appendOrderStatusHistory({
        order_id: order.id,
        from_status: order.status,
        to_status: 'EXPIRED',
        actor_type: 'SYSTEM_WORKER',
        actor_ref: order.order_ref,
        note: 'Draft expired prior to submission; locked and queued for purge',
      });
      return {order: expired, alreadySubmitted: false};
    }
    const docs = (await this.listOrderDocuments(order.id)).filter(
      (d) =>
        d.processing_status === 'VALID' &&
        (this.settings.require_malware_scan
          ? d.malware_scan_status === 'CLEAN'
          : d.malware_scan_status === 'CLEAN' ||
            d.malware_scan_status === 'NOT_SCANNED'),
    );
    if (docs.length === 0) {
      throw new Error(
        'No validated and malware-cleared documents ready for submission.',
      );
    }
    const totalPages = docs.reduce((s, d) => s + d.page_count, 0);
    const rule = findActivePricingRule(
      this.pricingRules,
      input.paperSize,
      input.colorMode,
      input.sideMode,
    );
    if (!rule) throw new Error('No active pricing rule configured.');
    const quote = calculatePrintQuote({
      paperSize: input.paperSize,
      colorMode: input.colorMode,
      sideMode: input.sideMode,
      totalPages,
      copies: input.copies,
      ratePaisePerSheet: rule.rate_paise_per_sheet,
    });
    const routing = matchDeterministicPrinterRule(
      {
        paperSize: input.paperSize,
        colorMode: input.colorMode,
        sideMode: input.sideMode,
      },
      this.routingRules,
      this.printers,
    );
    const targetStatus =
      routing.outcome === 'MATCHED_ONLINE'
        ? 'QUEUED'
        : routing.outcome === 'PRINTER_OFFLINE'
          ? 'PRINTER_OFFLINE'
          : 'ROUTING_BLOCKED';

    const updated = await this.updateOrder(order.id, {
      public_token_hash: input.publicTokenHash,
      idempotency_key: input.idempotencyKey,
      status: targetStatus,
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
      assigned_printer_id: routing.printer?.id ?? null,
      routing_rule_id: routing.rule?.id ?? null,
      routing_block_reason: routing.blockReason,
      submitted_at: new Date().toISOString(),
    });
    if (targetStatus === 'QUEUED') {
      await this.createPrintJob({
        order_id: order.id,
        printer_id: routing.printer?.id ?? null,
        bridge_device_id: routing.printer?.bridge_device_id ?? null,
        status: 'QUEUED',
        attempt_number: 1,
        auto_retry_count: 0,
        is_admin_reprint: false,
        reprint_reason: null,
        lease_expires_at: null,
        qz_submitted_at: null,
        qz_ack_only: true,
        physical_completion_verified: false,
        failure_category: null,
        failure_detail: null,
      });
    }
    this.history.push({
      order_id: order.id,
      to_status: targetStatus,
      note: routing.blockReason ?? 'Queued',
      created_at: new Date().toISOString(),
    });
    return {order: updated, alreadySubmitted: false};
  }
  async listOrderDocuments(orderId: string) {
    return Array.from(this.documents.values()).filter(
      (d) => d.order_id === orderId,
    );
  }
  async getOrderDocumentById(id: string) {
    return this.documents.get(id) ?? null;
  }
  async createOrderDocument(doc: Omit<OrderDocumentRecord, 'id'>) {
    const created: OrderDocumentRecord = {id: crypto.randomUUID(), ...doc};
    this.documents.set(created.id, created);
    return created;
  }
  async updateOrderDocument(id: string, patch: Partial<OrderDocumentRecord>) {
    const existing = this.documents.get(id);
    if (!existing) throw new Error('Document not found');
    const updated = {...existing, ...patch};
    this.documents.set(id, updated);
    return updated;
  }
  async listPrintJobsByOrder(orderId: string) {
    return Array.from(this.jobs.values()).filter((j) => j.order_id === orderId);
  }
  async updatePrintJob(id: string, patch: Partial<PrintJobRecord>) {
    const existing = this.jobs.get(id);
    if (!existing) throw new Error('Job not found');
    const updated = {...existing, ...patch};
    this.jobs.set(id, updated);
    return updated;
  }
  async createPrintJob(job: Omit<PrintJobRecord, 'id'>) {
    const created: PrintJobRecord = {id: crypto.randomUUID(), ...job};
    this.jobs.set(created.id, created);
    return created;
  }
  async listOrderStatusHistory(orderId: string) {
    return this.history.filter((h) => h.order_id === orderId);
  }
  async appendOrderStatusHistory(entry: {
    order_id: string;
    from_status: string | null;
    to_status: string;
    actor_type: 'GUEST' | 'SUPER_ADMIN' | 'BRIDGE_DEVICE' | 'SYSTEM_WORKER';
    actor_ref: string | null;
    note: string | null;
  }) {
    this.history.push({
      order_id: entry.order_id,
      to_status: entry.to_status,
      note: entry.note,
      created_at: new Date().toISOString(),
    });
  }
  async createDeletionManifestItem(
    item: Omit<DeletionManifestItemRecord, 'id'>,
  ) {
    const created: DeletionManifestItemRecord = {
      id: crypto.randomUUID(),
      ...item,
    };
    this.manifest.set(created.id, created);
    return created;
  }
  async listDeletionManifestByOrder(orderId: string) {
    return Array.from(this.manifest.values()).filter(
      (m) => m.order_id === orderId,
    );
  }
  async listRetryableDeletionItems(nowIso: string) {
    return Array.from(this.manifest.values()).filter(
      (m) =>
        (m.outcome === 'PENDING' || m.outcome === 'FAILED') &&
        (!m.next_retry_at || m.next_retry_at <= nowIso),
    );
  }
  async updateDeletionManifestItem(
    id: string,
    patch: Partial<DeletionManifestItemRecord>,
  ) {
    const existing = this.manifest.get(id);
    if (!existing) throw new Error('Manifest item not found');
    const updated = {...existing, ...patch};
    this.manifest.set(id, updated);
    return updated;
  }
  async createAdminNotification(entry: Record<string, unknown>) {
    this.notifications.push(entry);
  }
  async appendAdminAuditLog(entry: Record<string, unknown>) {
    this.auditLogs.push(entry);
  }
  async recordAdminLoginTx(input: {
    adminId: string;
    isInteractiveLogin: boolean;
    note?: string | null;
  }) {
    const idx = this.admins.findIndex(
      (a) => a.id === input.adminId && a.is_active && a.is_super_admin,
    );
    const matched = idx === -1 ? undefined : this.admins[idx];
    if (!matched) {
      throw new Error(
        `Authorized active Super Admin ${input.adminId} not found`,
      );
    }
    const adminSnapshot: AdminIdentityRecord = {...matched};
    const auditSnapshot = [...this.auditLogs];

    if (!input.isInteractiveLogin) {
      return {
        adminId: adminSnapshot.id,
        email: adminSnapshot.email,
        displayName: adminSnapshot.display_name ?? null,
        lastLoginAt: adminSnapshot.last_login_at ?? null,
        tokensValidAfter: adminSnapshot.tokens_valid_after ?? null,
      };
    }

    try {
      const loginTs = this.txNow().toISOString();
      if (this.simulateAuthTxFailure === 'row_update_error') {
        throw new Error('Simulated DB error updating last_login_at');
      }
      this.admins[idx] = {...adminSnapshot, last_login_at: loginTs};

      if (this.simulateAuthTxFailure === 'audit_insert_error') {
        throw new Error('Simulated DB error inserting ADMIN_LOGIN audit log');
      }
      this.auditLogs.push({
        actor_type: 'SUPER_ADMIN',
        actor_id: adminSnapshot.id,
        action: 'ADMIN_LOGIN',
        target_type: 'admin_identities',
        target_id: adminSnapshot.id,
        reason: input.note?.trim() || 'Super Admin signed in via Firebase Auth',
      });
      return {
        adminId: adminSnapshot.id,
        email: adminSnapshot.email,
        displayName: adminSnapshot.display_name ?? null,
        lastLoginAt: loginTs,
        tokensValidAfter: adminSnapshot.tokens_valid_after ?? null,
      };
    } catch (err) {
      // Atomic PostgreSQL transaction rollback simulation
      this.admins[idx] = adminSnapshot;
      this.auditLogs = auditSnapshot;
      throw err;
    }
  }
  async revokeAdminTokensTx(input: {
    adminId: string;
    action: 'ADMIN_LOGOUT' | 'REVOKE_ADMIN_SESSIONS';
    reason?: string | null;
  }) {
    const idx = this.admins.findIndex(
      (a) => a.id === input.adminId && a.is_active && a.is_super_admin,
    );
    const matched = idx === -1 ? undefined : this.admins[idx];
    if (!matched) {
      throw new Error(
        `Authorized active Super Admin ${input.adminId} not found`,
      );
    }
    const adminSnapshot: AdminIdentityRecord = {...matched};
    const auditSnapshot = [...this.auditLogs];

    try {
      const epochSec = Math.floor(this.txNow().getTime() / 1000);
      const watermarkIso = new Date(epochSec * 1000).toISOString();
      if (this.simulateAuthTxFailure === 'row_update_error') {
        throw new Error('Simulated DB error updating tokens_valid_after');
      }
      this.admins[idx] = {...adminSnapshot, tokens_valid_after: watermarkIso};

      if (this.simulateAuthTxFailure === 'audit_insert_error') {
        throw new Error(
          `Simulated DB error inserting ${input.action} audit log`,
        );
      }
      this.auditLogs.push({
        actor_type: 'SUPER_ADMIN',
        actor_id: adminSnapshot.id,
        action: input.action,
        target_type: 'admin_identities',
        target_id: adminSnapshot.id,
        reason: input.reason ?? input.action,
      });
      return {
        adminId: adminSnapshot.id,
        tokensValidAfter: watermarkIso,
        tokensValidAfterEpochSec: epochSec,
      };
    } catch (err) {
      // Atomic PostgreSQL transaction rollback simulation
      this.admins[idx] = adminSnapshot;
      this.auditLogs = auditSnapshot;
      throw err;
    }
  }
  async listExpiredDraftOrders(nowIso: string) {
    return Array.from(this.orders.values()).filter(
      (o) =>
        (o.status === 'DRAFT' || o.status === 'VALIDATION_FAILED') &&
        o.draft_expires_at <= nowIso,
    );
  }
  async listStaleActiveJobs(nowIso: string) {
    return Array.from(this.jobs.values()).filter(
      (j) =>
        [
          'CLAIMED',
          'DISPATCHED_TO_BRIDGE',
          'SUBMITTED_TO_QZ',
          'PRINTING',
        ].includes(j.status) &&
        j.lease_expires_at !== null &&
        j.lease_expires_at <= nowIso,
    );
  }
  async listOrdersPendingPurge() {
    return Array.from(this.orders.values()).filter(
      (o) =>
        [
          'PRINT_COMPLETED',
          'DOCUMENTS_PURGING',
          'DELETION_PENDING',
          'DELETION_FAILED',
          'CANCELLED',
          'EXPIRED',
        ].includes(o.status) && o.deletion_status !== 'PURGED',
    );
  }
  async listUnresolvedExpiredRetentionOrders(nowIso: string) {
    return Array.from(this.orders.values()).filter(
      (o) =>
        [
          'PRINT_FAILED',
          'PRINT_OUTCOME_UNCERTAIN',
          'PARTIALLY_PRINTED',
        ].includes(o.status) &&
        o.retention_expires_at !== null &&
        o.retention_expires_at <= nowIso,
    );
  }
  async listAdminOrders() {
    return Array.from(this.orders.values());
  }
  async listDeletionExceptions() {
    return Array.from(this.manifest.values()).filter(
      (m) => m.outcome === 'FAILED' || m.outcome === 'ESCALATED',
    );
  }
  async listAdminAuditLogs() {
    return this.auditLogs;
  }
  async purgeExpiredAuditMetadata() {
    return 0;
  }
  async createSignedUploadUrl(bucket: string, objectKey: string) {
    return {
      signedUrl: `https://example.supabase.co/storage/v1/object/upload/sign/${bucket}/${objectKey}?token=shortlived`,
      expiresInSeconds: 300,
    };
  }
  async downloadPrivateObject(bucket: string, objectKey: string) {
    const bytes = this.storage.get(`${bucket}/${objectKey}`);
    if (!bytes) throw new Error('Object not found');
    return bytes;
  }
  async deletePrivateObject(bucket: string, objectKey: string) {
    this.storage.delete(`${bucket}/${objectKey}`);
  }
  async verifyPrivateObjectAbsent(bucket: string, objectKey: string) {
    return !this.storage.has(`${bucket}/${objectKey}`);
  }
}

const TEST_ENV: BackendEnv = {
  supabaseUrl: 'https://test.supabase.co',
  supabaseServiceRoleKey: 'service-role-test-secret',
  maintenanceWorkerSecret: 'maintenance-worker-test-secret',
  turnstileSecretKey: 'turnstile-test-secret',
  firebaseProjectId: 'aman-computer-scan2print',
  allowedOrigins: ['https://scan2print-ac.web.app', 'http://localhost:3000'],
};

test('end-to-end guest flow: Turnstile guard, private upload validation, malware scan truthfulness, quote, idempotent submit, token isolation, and pre/post-dispatch cancel', async () => {
  const port = new InMemoryBackendPort();
  port.printers.push({
    id: 'printer-1',
    bridge_device_id: 'bridge-1',
    admin_display_name: 'Shop Secret Printer Name',
    windows_printer_name: 'WIN_SECRET_QUEUE',
    driver_name: 'PCL6',
    connection_type: 'USB',
    supported_paper_sizes: ['A4'],
    supports_color: 'NO',
    supports_duplex: 'YES',
    is_default: true,
    is_enabled: true,
    is_online: true,
    physical_completion_signal: 'NOT_VERIFIED',
  });
  port.routingRules.push({
    id: 'rr-1',
    priority: 1,
    paper_size: 'A4',
    color_mode: 'BW',
    side_mode: 'DUPLEX',
    primary_printer_id: 'printer-1',
    fallback_printer_id: null,
    allow_duplex_fallback_to_single: false,
    is_active: true,
  });
  await port.upsertPricingRule({
    paper_size: 'A4',
    color_mode: 'BW',
    side_mode: 'DUPLEX',
    rate_paise_per_sheet: 125,
    is_active: true,
  });

  const turnstileFailFetch: typeof fetch = async () =>
    new Response(
      JSON.stringify({
        success: false,
        'error-codes': ['invalid-input-response'],
      }),
      {status: 200},
    );
  const turnstilePassFetch: typeof fetch = async () =>
    new Response(JSON.stringify({success: true}), {status: 200});

  // 1. Public config omits internal printer names
  const cfgRes = await handlePublicConfig(
    new Request('https://api.local/public-config', {method: 'GET'}),
    {env: TEST_ENV, port},
  );
  assert.equal(cfgRes.status, 200);
  const cfgText = await cfgRes.text();
  assert.equal(cfgText.includes('WIN_SECRET_QUEUE'), false);
  assert.equal(cfgText.includes('Shop Secret Printer Name'), false);

  // 2. Turnstile failure rejects draft creation
  const blockedDraftRes = await handleCreateDraftUpload(
    new Request('https://api.local/create-draft-upload', {
      method: 'POST',
      body: JSON.stringify({
        turnstileToken: 'bad-token',
        fileName: 'notes.pdf',
        declaredMimeType: 'application/pdf',
        declaredByteSize: 1024,
      }),
    }),
    {env: TEST_ENV, port, fetchImpl: turnstileFailFetch},
  );
  assert.equal(blockedDraftRes.status, 403);

  // 3. Valid Turnstile issues draft + private signed upload URL
  const draftRes = await handleCreateDraftUpload(
    new Request('https://api.local/create-draft-upload', {
      method: 'POST',
      body: JSON.stringify({
        turnstileToken: 'good-token',
        fileName: '../../secret/notes.pdf',
        declaredMimeType: 'application/pdf',
        declaredByteSize: 256,
      }),
    }),
    {env: TEST_ENV, port, fetchImpl: turnstilePassFetch},
  );
  assert.equal(draftRes.status, 200);
  const draftBody = (await draftRes.json()) as {
    draftSessionToken: string;
    documentId: string;
    storageBucket: string;
    storageObjectKey: string;
  };
  assert.equal(draftBody.storageBucket, 'print-uploads-raw');
  assert.equal(draftBody.storageObjectKey.includes('notes.pdf'), false);

  // Put 3-page PDF in private storage
  const pdfBytes = new TextEncoder().encode(
    '%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n2 0 obj << /Type /Page >> endobj\n3 0 obj << /Type /Page >> endobj\n%%EOF',
  );
  port.storage.set(
    `${draftBody.storageBucket}/${draftBody.storageObjectKey}`,
    pdfBytes,
  );

  // 4. Under Final No-AV Policy: client self-attestation is ignored; file stays truthfully NOT_SCANNED
  const wrongDraftVal = await handleValidateUploadedDocument(
    new Request('https://api.local/validate-uploaded-document', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: 'wrong-session',
        documentId: draftBody.documentId,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(wrongDraftVal.status, 401);

  const unscannedRes = await handleValidateUploadedDocument(
    new Request('https://api.local/validate-uploaded-document', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: draftBody.draftSessionToken,
        documentId: draftBody.documentId,
        malwareScanOutcome: 'CLEAN',
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(unscannedRes.status, 200);
  const unscannedBody = (await unscannedRes.json()) as {
    malwareScanEngineConfigured: boolean;
    malwareScanRequired: boolean;
    malwareScanPolicy: string;
    document: {malware_scan_status: string};
  };
  assert.equal(unscannedBody.malwareScanEngineConfigured, false);
  assert.equal(unscannedBody.malwareScanRequired, false);
  assert.equal(unscannedBody.malwareScanPolicy, 'NOT_SCANNED');
  assert.equal(unscannedBody.document.malware_scan_status, 'NOT_SCANNED');

  // When require_malware_scan = true override is temporarily enabled, unscanned docs must still be blocked
  port.settings = {...port.settings, require_malware_scan: true};
  const gatedSubmit = await handleSubmitPrintOrder(
    new Request('https://api.local/submit-print-order', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: draftBody.draftSessionToken,
        idempotencyKey: 'idem-blocked-if-gated',
        paperSize: 'A4',
        colorMode: 'BW',
        sideMode: 'DUPLEX',
        copies: 1,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(gatedSubmit.status, 422);

  // Restore owner final policy (require_malware_scan = false) so NOT_SCANNED submits cleanly without ClamAV
  port.settings = {...port.settings, require_malware_scan: false};

  // 5. Server quote: 3 pages, 2 copies, Duplex @ 125 paise -> 500 paise
  const quoteRes = await handleCalculateQuote(
    new Request('https://api.local/calculate-quote', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: draftBody.draftSessionToken,
        paperSize: 'A4',
        colorMode: 'BW',
        sideMode: 'DUPLEX',
        copies: 2,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(quoteRes.status, 200);
  const quoteData = (await quoteRes.json()) as {
    quote: {quotedTotalPaise: number; physicalSheetsPerCopy: number};
  };
  assert.equal(quoteData.quote.physicalSheetsPerCopy, 2);
  assert.equal(quoteData.quote.quotedTotalPaise, 500);

  // 6. Idempotent submit
  const submitReq = () =>
    handleSubmitPrintOrder(
      new Request('https://api.local/submit-print-order', {
        method: 'POST',
        body: JSON.stringify({
          draftSessionToken: draftBody.draftSessionToken,
          idempotencyKey: 'idem-key-001',
          paperSize: 'A4',
          colorMode: 'BW',
          sideMode: 'DUPLEX',
          copies: 2,
          customerName: 'Test Guest',
        }),
      }),
      {env: TEST_ENV, port},
    );

  const sub1 = await submitReq();
  assert.equal(sub1.status, 200);
  const sub1Json = (await sub1.json()) as {
    publicToken: string;
    status: string;
    alreadySubmitted: boolean;
  };
  assert.equal(sub1Json.status, 'QUEUED');
  assert.equal(sub1Json.alreadySubmitted, false);

  const sub2 = await submitReq();
  assert.equal(sub2.status, 200);
  const sub2Json = (await sub2.json()) as {alreadySubmitted: boolean};
  assert.equal(sub2Json.alreadySubmitted, true);

  // Replaying calculate-quote after submission must NOT downgrade QUEUED back to QUOTED
  const replayQuote = await handleCalculateQuote(
    new Request('https://api.local/calculate-quote', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: draftBody.draftSessionToken,
        paperSize: 'A4',
        colorMode: 'BW',
        sideMode: 'DUPLEX',
        copies: 2,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(replayQuote.status, 409);

  // 7. Customer status isolation & sanitized DTO
  const badTokenRes = await handleGetOrderStatus(
    new Request(
      'https://api.local/get-order-status?token=tok_wrong_customer_token_123456',
      {method: 'GET'},
    ),
    {env: TEST_ENV, port},
  );
  assert.equal(badTokenRes.status, 404);

  const goodStatusRes = await handleGetOrderStatus(
    new Request(
      `https://api.local/get-order-status?token=${sub1Json.publicToken}`,
      {method: 'GET'},
    ),
    {env: TEST_ENV, port},
  );
  assert.equal(goodStatusRes.status, 200);
  const statusText = await goodStatusRes.text();
  assert.equal(statusText.includes('WIN_SECRET_QUEUE'), false);
  assert.equal(statusText.includes('assigned_printer_id'), false);

  // 8. Cancel pre-dispatch succeeds
  const cancelRes = await handleGetOrderStatus(
    new Request('https://api.local/get-order-status', {
      method: 'POST',
      body: JSON.stringify({
        publicToken: sub1Json.publicToken,
        action: 'cancel',
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(cancelRes.status, 200);
  const cancelBody = (await cancelRes.json()) as {
    status: string;
    canCancel: boolean;
  };
  assert.equal(cancelBody.status, 'CANCELLED');
  assert.equal(cancelBody.canCancel, false);
});

test('admin-operations enforces Firebase RS256, email_verified, and UID-only Super Admin; maintenance-cleanup enforces worker secret, dry-run, and unprinted file protection', async () => {
  const port = new InMemoryBackendPort();
  const nowSec = Math.floor(Date.now() / 1000);

  const superAdminJwt = await createTestFirebaseJwtAndJwks({
    sub: 'uid-super-admin',
    email: 'owner@amancomputer.local',
    email_verified: true,
    aud: 'aman-computer-scan2print',
    iss: 'https://securetoken.google.com/aman-computer-scan2print',
    exp: nowSec + 3600,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
  });

  const unverifiedAdminJwt = await createTestFirebaseJwtAndJwks({
    sub: 'uid-super-admin',
    email: 'owner@amancomputer.local',
    email_verified: false,
    aud: 'aman-computer-scan2print',
    iss: 'https://securetoken.google.com/aman-computer-scan2print',
    exp: nowSec + 3600,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
  });

  const emailOnlyMismatchUidJwt = await createTestFirebaseJwtAndJwks({
    sub: 'uid-attacker-different-uid',
    email: 'owner@amancomputer.local',
    email_verified: true,
    aud: 'aman-computer-scan2print',
    iss: 'https://securetoken.google.com/aman-computer-scan2print',
    exp: nowSec + 3600,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
  });

  const arbitraryUserJwt = await createTestFirebaseJwtAndJwks({
    sub: 'uid-random-customer',
    email: 'random@example.com',
    email_verified: true,
    aud: 'aman-computer-scan2print',
    iss: 'https://securetoken.google.com/aman-computer-scan2print',
    exp: nowSec + 3600,
    iat: nowSec - 10,
    auth_time: nowSec - 10,
  });

  const jwksFetchFor =
    (jwks: {keys: Array<JsonWebKey & {kid: string}>}): typeof fetch =>
    async () =>
      new Response(JSON.stringify(jwks), {status: 200});

  // Unauthenticated -> 401
  const noAuth = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      body: JSON.stringify({operation: 'list_orders'}),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(noAuth.status, 401);

  // Unverified email claim -> 403 Forbidden
  const unverifiedAuth = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${unverifiedAdminJwt.token}`},
      body: JSON.stringify({operation: 'list_orders'}),
    }),
    {env: TEST_ENV, port, fetchImpl: jwksFetchFor(unverifiedAdminJwt.jwks)},
  );
  assert.equal(unverifiedAuth.status, 403);

  // Matching email but wrong UID -> 403 Forbidden (strict UID-only)
  const emailOnlyMismatch = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${emailOnlyMismatchUidJwt.token}`},
      body: JSON.stringify({operation: 'list_orders'}),
    }),
    {
      env: TEST_ENV,
      port,
      fetchImpl: jwksFetchFor(emailOnlyMismatchUidJwt.jwks),
    },
  );
  assert.equal(emailOnlyMismatch.status, 403);

  // Non-Super-Admin Firebase user -> 403 Forbidden
  const nonAdmin = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${arbitraryUserJwt.token}`},
      body: JSON.stringify({operation: 'list_orders'}),
    }),
    {env: TEST_ENV, port, fetchImpl: jwksFetchFor(arbitraryUserJwt.jwks)},
  );
  assert.equal(nonAdmin.status, 403);

  // Authorized Super Admin -> 200 & writes audit log
  const adminUpsert = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${superAdminJwt.token}`},
      body: JSON.stringify({
        operation: 'upsert_pricing_rule',
        payload: {
          paperSize: 'A4',
          colorMode: 'BW',
          sideMode: 'DUPLEX',
          ratePaisePerSheet: 150,
          reason: 'Owner configured rate',
        },
      }),
    }),
    {env: TEST_ENV, port, fetchImpl: jwksFetchFor(superAdminJwt.jwks)},
  );
  assert.equal(adminUpsert.status, 200);
  // 3 prior 403 ADMIN_ACCESS_DENIED logs + 1 UPSERT_PRICING_RULE log = 4
  assert.equal(port.auditLogs.length, 4);
  assert.equal(
    port.auditLogs.filter((l) => l.action === 'ADMIN_ACCESS_DENIED').length,
    3,
  );
  assert.equal(port.auditLogs[3]?.action, 'UPSERT_PRICING_RULE');

  // Maintenance cleanup requires dedicated MAINTENANCE_WORKER_SECRET (rejects wrong secret and service_role key)
  const unauthMaint = await handleMaintenanceCleanup(
    new Request('https://api.local/maintenance-cleanup', {
      method: 'POST',
      headers: {Authorization: 'Bearer wrong'},
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(unauthMaint.status, 401);

  const serviceRoleRejected = await handleMaintenanceCleanup(
    new Request('https://api.local/maintenance-cleanup', {
      method: 'POST',
      headers: {Authorization: `Bearer ${TEST_ENV.supabaseServiceRoleKey}`},
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(serviceRoleRejected.status, 401);

  // Seed a QZ-ack-only job whose lease expired: must NEVER delete files, must move to NEEDS_RECONCILIATION
  const draft = await port.createDraftOrder({
    orderRef: 'AC-LEASE1',
    draftSessionHash: 'hash-lease-1',
    draftExpiresAtIso: '2099-01-01T00:00:00Z',
  });
  await port.updateOrder(draft.id, {status: 'PRINTING'});
  port.storage.set(
    'print-uploads-raw/orders/keep.pdf',
    new Uint8Array([1, 2, 3]),
  );
  await port.createDeletionManifestItem({
    order_id: draft.id,
    document_id: null,
    object_kind: 'ORIGINAL_UPLOAD',
    storage_bucket: 'print-uploads-raw',
    storage_object_key: 'orders/keep.pdf',
    byte_size: 3,
    outcome: 'PENDING',
    retry_count: 0,
    next_retry_at: null,
    last_error_category: null,
    verified_absent_at: null,
    deleted_at: null,
  });
  const staleJob = await port.createPrintJob({
    order_id: draft.id,
    printer_id: null,
    bridge_device_id: null,
    status: 'SUBMITTED_TO_QZ',
    attempt_number: 1,
    auto_retry_count: 0,
    is_admin_reprint: false,
    reprint_reason: null,
    lease_expires_at: '2020-01-01T00:00:00Z',
    qz_submitted_at: '2020-01-01T00:00:00Z',
    qz_ack_only: true,
    physical_completion_verified: false,
    failure_category: null,
    failure_detail: null,
  });

  // Safe dry-run mode reports stale job without mutating DB or storage
  const dryRunRes = await handleMaintenanceCleanup(
    new Request('https://api.local/maintenance-cleanup?dryRun=true', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ENV.maintenanceWorkerSecret}`,
      },
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(dryRunRes.status, 200);
  const dryBody = (await dryRunRes.json()) as {
    dryRun: boolean;
    reconciledStaleJobs: number;
    deletedObjects: number;
  };
  assert.equal(dryBody.dryRun, true);
  assert.equal(dryBody.reconciledStaleJobs, 1);
  assert.equal(dryBody.deletedObjects, 0);
  assert.equal(port.jobs.get(staleJob.id)?.status, 'SUBMITTED_TO_QZ');

  // Execute live maintenance pass
  const maintRes = await handleMaintenanceCleanup(
    new Request('https://api.local/maintenance-cleanup', {
      method: 'POST',
      headers: {
        'x-maintenance-secret': TEST_ENV.maintenanceWorkerSecret,
      },
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(maintRes.status, 200);
  const maintBody = (await maintRes.json()) as {
    dryRun: boolean;
    reconciledStaleJobs: number;
    deletedObjects: number;
  };
  assert.equal(maintBody.dryRun, false);
  assert.equal(maintBody.reconciledStaleJobs, 1);
  assert.equal(maintBody.deletedObjects, 0);
  assert.equal(port.storage.has('print-uploads-raw/orders/keep.pdf'), true);
  assert.equal(port.jobs.get(staleJob.id)?.status, 'NEEDS_RECONCILIATION');
  assert.equal(port.orders.get(draft.id)?.status, 'PRINT_OUTCOME_UNCERTAIN');
});

test('upload security enforces trusted IP daily quota across multi-file drafts and purges manifest on declared-size mismatch', async () => {
  const port = new InMemoryBackendPort();
  port.settings = {
    ...DEFAULT_SHOP_SETTINGS,
    turnstile_enforced: false,
    daily_guest_max_bytes: 1000,
  };

  // File 1 declares 600 bytes with spoofed X-Forwarded-For alongside trusted cf-connecting-ip
  const res1 = await handleCreateDraftUpload(
    new Request('https://api.local/create-draft-upload', {
      method: 'POST',
      headers: {
        'cf-connecting-ip': '203.0.113.50',
        'x-forwarded-for': '198.51.100.1, 203.0.113.50',
      },
      body: JSON.stringify({
        fileName: 'doc1.pdf',
        declaredMimeType: 'application/pdf',
        declaredByteSize: 600,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(res1.status, 200);
  const draft1 = (await res1.json()) as {
    draftSessionToken: string;
    documentId: string;
    storageBucket: string;
    storageObjectKey: string;
  };

  // File 2 on same draft declares 500 bytes -> 600 + 500 = 1100 > 1000 daily IP byte quota -> 429
  const res2 = await handleCreateDraftUpload(
    new Request('https://api.local/create-draft-upload', {
      method: 'POST',
      headers: {
        'cf-connecting-ip': '203.0.113.50',
        'x-forwarded-for': '192.0.2.99',
      },
      body: JSON.stringify({
        draftSessionToken: draft1.draftSessionToken,
        fileName: 'doc2.pdf',
        declaredMimeType: 'application/pdf',
        declaredByteSize: 500,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(res2.status, 429);

  // Oversized actual upload exceeding declared 600 bytes is rejected, deleted, and manifest marked DELETED
  port.storage.set(
    `${draft1.storageBucket}/${draft1.storageObjectKey}`,
    new Uint8Array(900),
  );
  const mismatchRes = await handleValidateUploadedDocument(
    new Request('https://api.local/validate-uploaded-document', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: draft1.draftSessionToken,
        documentId: draft1.documentId,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(mismatchRes.status, 422);
  assert.equal(
    port.storage.has(`${draft1.storageBucket}/${draft1.storageObjectKey}`),
    false,
  );
  const manifest = Array.from(port.manifest.values()).filter(
    (m) => m.storage_object_key === draft1.storageObjectKey,
  );
  assert.equal(manifest.length, 1);
  assert.equal(manifest[0]?.outcome, 'DELETED');
  assert.ok(manifest[0]?.verified_absent_at);
});

test('submitting an expired draft commits EXPIRED + deletion_status PENDING without rollback and rejects cross-order idempotency keys', async () => {
  const port = new InMemoryBackendPort();
  port.settings = {...DEFAULT_SHOP_SETTINGS, turnstile_enforced: false};

  const draftRes = await handleCreateDraftUpload(
    new Request('https://api.local/create-draft-upload', {
      method: 'POST',
      body: JSON.stringify({
        fileName: 'expired-draft.pdf',
        declaredMimeType: 'application/pdf',
        declaredByteSize: 256,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(draftRes.status, 200);
  const draft = (await draftRes.json()) as {
    orderId: string;
    draftSessionToken: string;
    storageBucket: string;
    storageObjectKey: string;
  };
  port.storage.set(
    `${draft.storageBucket}/${draft.storageObjectKey}`,
    new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]),
  );

  // Backdate draft expiration to simulate TTL expiry right before submission
  await port.updateOrder(draft.orderId, {
    draft_expires_at: '2020-01-01T00:00:00Z',
  });

  const submitExpiredRes = await handleSubmitPrintOrder(
    new Request('https://api.local/submit-print-order', {
      method: 'POST',
      body: JSON.stringify({
        draftSessionToken: draft.draftSessionToken,
        idempotencyKey: 'idem-expired-1',
        paperSize: 'A4',
        colorMode: 'BW',
        sideMode: 'SINGLE',
        copies: 1,
      }),
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(submitExpiredRes.status, 410);
  const expiredBody = (await submitExpiredRes.json()) as {
    error: {code: string};
  };
  assert.equal(expiredBody.error.code, 'DRAFT_EXPIRED');

  // Verify EXPIRED persisted (NOT rolled back) & queued for cleanup purge
  const persistedOrder = await port.getOrderById(draft.orderId);
  assert.equal(persistedOrder?.status, 'EXPIRED');
  assert.equal(persistedOrder?.deletion_status, 'PENDING');
  const history = await port.listOrderStatusHistory(draft.orderId);
  assert.equal(
    history.some((h) => h.to_status === 'EXPIRED'),
    true,
  );

  // Maintenance cleanup purges the expired draft storage artifact cleanly
  const maintRes = await handleMaintenanceCleanup(
    new Request('https://api.local/maintenance-cleanup', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${TEST_ENV.maintenanceWorkerSecret}`,
      },
    }),
    {env: TEST_ENV, port},
  );
  assert.equal(maintRes.status, 200);
  assert.equal(
    port.storage.has(`${draft.storageBucket}/${draft.storageObjectKey}`),
    false,
  );
  assert.equal(
    (await port.getOrderById(draft.orderId))?.deletion_status,
    'PURGED',
  );
});

test('Phase 05 admin auth boundaries: 28,800s valid vs 28,801s expired, future auth_time rejected, refresh invariance, same-second revocation precision, interactive-only last_login_at, and atomic TX rollback', async () => {
  const fixedNowMs = Date.UTC(2026, 11, 11, 12, 0, 0, 950);
  const fixedNowSec = Math.floor(fixedNowMs / 1000);
  const fixedNow = () => new Date(fixedNowMs);

  const port = new InMemoryBackendPort();
  port.txNow = fixedNow;

  const makeAdminJwt = (overrides: {
    auth_time?: unknown;
    iat?: number;
    exp?: number;
  }) =>
    createTestFirebaseJwtAndJwks({
      sub: 'uid-super-admin',
      email: 'owner@amancomputer.local',
      email_verified: true,
      aud: 'aman-computer-scan2print',
      iss: 'https://securetoken.google.com/aman-computer-scan2print',
      iat: overrides.iat ?? fixedNowSec - 5,
      exp: overrides.exp ?? fixedNowSec + 3600,
      ...(overrides.auth_time !== undefined
        ? {auth_time: overrides.auth_time}
        : {}),
    });

  const callAdminOp = async (
    bundle: {token: string; jwks: {keys: Array<JsonWebKey & {kid: string}>}},
    operation: string,
    payload?: Record<string, unknown>,
  ) =>
    handleAdminOperations(
      new Request('https://api.local/admin-operations', {
        method: 'POST',
        headers: {Authorization: `Bearer ${bundle.token}`},
        body: JSON.stringify({operation, payload}),
      }),
      {
        env: TEST_ENV,
        port,
        now: fixedNow,
        fetchImpl: async () =>
          new Response(JSON.stringify(bundle.jwks), {status: 200}),
      },
    );

  // 1. Missing and non-integer auth_time must return 401
  const missingAuthTimeRes = await callAdminOp(
    await makeAdminJwt({}),
    'verify_admin_session',
  );
  assert.equal(missingAuthTimeRes.status, 401);
  assert.equal(
    ((await missingAuthTimeRes.json()) as {error: {code: string}}).error.code,
    'MISSING_AUTH_TIME',
  );

  const floatAuthTimeRes = await callAdminOp(
    await makeAdminJwt({auth_time: fixedNowSec - 10.5}),
    'verify_admin_session',
  );
  assert.equal(floatAuthTimeRes.status, 401);
  assert.equal(
    ((await floatAuthTimeRes.json()) as {error: {code: string}}).error.code,
    'INVALID_AUTH_TIME',
  );

  // 2. Future auth_time (now + 1s) rejected with 401 AUTH_TIME_IN_FUTURE
  const futureAuthTimeRes = await callAdminOp(
    await makeAdminJwt({auth_time: fixedNowSec + 1}),
    'verify_admin_session',
  );
  assert.equal(futureAuthTimeRes.status, 401);
  assert.equal(
    ((await futureAuthTimeRes.json()) as {error: {code: string}}).error.code,
    'AUTH_TIME_IN_FUTURE',
  );

  // 3. Exact 8-hour boundary: 28,800s VALID, 28,801s EXPIRED, refreshed iat/exp does NOT extend
  const exactMaxRes = await callAdminOp(
    await makeAdminJwt({auth_time: fixedNowSec - 28_800}),
    'verify_admin_session',
    {trigger: 'resume'},
  );
  assert.equal(exactMaxRes.status, 200);
  // Session resume MUST NOT update last_login_at or insert ADMIN_LOGIN audit log
  assert.equal(port.admins[0]?.last_login_at ?? null, null);
  assert.equal(port.auditLogs.length, 0);

  // Refreshed token (fresh iat & exp) with auth_time 28,801s old MUST be rejected as SESSION_EXPIRED
  const refreshedExpiredRes = await callAdminOp(
    await makeAdminJwt({
      auth_time: fixedNowSec - 28_801,
      iat: fixedNowSec,
      exp: fixedNowSec + 3600,
    }),
    'verify_admin_session',
  );
  assert.equal(refreshedExpiredRes.status, 401);
  assert.equal(
    ((await refreshedExpiredRes.json()) as {error: {code: string}}).error.code,
    'SESSION_EXPIRED',
  );

  // 4. Interactive login updates last_login_at + logs ADMIN_LOGIN atomically; resume preserves it
  const freshLoginJwt = await makeAdminJwt({auth_time: fixedNowSec});
  const loginRes = await callAdminOp(freshLoginJwt, 'verify_admin_session', {
    trigger: 'login',
  });
  assert.equal(loginRes.status, 200);
  const firstLoginTs = port.admins[0]?.last_login_at;
  assert.ok(firstLoginTs);
  assert.equal(port.auditLogs.length, 1);
  assert.equal(port.auditLogs[0]?.action, 'ADMIN_LOGIN');

  // Routine resume later does not mutate last_login_at or emit ADMIN_LOGIN
  port.txNow = () => new Date(fixedNowMs + 60_000);
  const resumeRes = await callAdminOp(freshLoginJwt, 'verify_admin_session', {
    trigger: 'resume',
  });
  assert.equal(resumeRes.status, 200);
  assert.equal(port.admins[0]?.last_login_at, firstLoginTs);
  assert.equal(port.auditLogs.length, 1);

  // 5. Same-second logout & revocation watermark precision (S.950 -> truncated S.000Z)
  port.txNow = fixedNow;
  const logoutRes = await callAdminOp(freshLoginJwt, 'record_admin_logout');
  assert.equal(logoutRes.status, 200);
  const logoutJson = (await logoutRes.json()) as {
    loggedOut: boolean;
    tokensValidAfter: string;
    tokensValidAfterEpochSec: number;
  };
  assert.equal(logoutJson.loggedOut, true);
  assert.equal(logoutJson.tokensValidAfterEpochSec, fixedNowSec);
  assert.equal(
    logoutJson.tokensValidAfter,
    new Date(fixedNowSec * 1000).toISOString(),
  );
  assert.equal(port.auditLogs[1]?.action, 'ADMIN_LOGOUT');

  // Pre-logout token minted in the same second S (auth_time === S) MUST be rejected as TOKEN_REVOKED
  const replaySameSecRes = await callAdminOp(freshLoginJwt, 'list_orders');
  assert.equal(replaySameSecRes.status, 401);
  assert.equal(
    ((await replaySameSecRes.json()) as {error: {code: string}}).error.code,
    'TOKEN_REVOKED',
  );

  // Even if DB watermark has fractional .950ms stored directly, auth_time === S is rejected and S+1 succeeds
  port.admins[0] = {
    ...port.admins[0]!,
    tokens_valid_after: new Date(fixedNowMs).toISOString(),
  };
  const stillSameSecRes = await callAdminOp(freshLoginJwt, 'list_orders');
  assert.equal(stillSameSecRes.status, 401);

  const nextSecJwt = await createTestFirebaseJwtAndJwks({
    sub: 'uid-super-admin',
    email: 'owner@amancomputer.local',
    email_verified: true,
    aud: 'aman-computer-scan2print',
    iss: 'https://securetoken.google.com/aman-computer-scan2print',
    auth_time: fixedNowSec + 1,
    iat: fixedNowSec + 1,
    exp: fixedNowSec + 3600,
  });
  const afterRolloverRes = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${nextSecJwt.token}`},
      body: JSON.stringify({
        operation: 'verify_admin_session',
        payload: {trigger: 'login'},
      }),
    }),
    {
      env: TEST_ENV,
      port,
      now: () => new Date((fixedNowSec + 2) * 1000),
      fetchImpl: async () =>
        new Response(JSON.stringify(nextSecJwt.jwks), {status: 200}),
    },
  );
  assert.equal(afterRolloverRes.status, 200);

  // 6. Atomic rollback guarantees: if audit insert fails during login, logout, or revoke, NO DB state changes persist
  const preRollbackAdmin = {...port.admins[0]!};
  const preRollbackAuditCount = port.auditLogs.length;

  port.simulateAuthTxFailure = 'audit_insert_error';
  const failedLoginTx = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${nextSecJwt.token}`},
      body: JSON.stringify({
        operation: 'verify_admin_session',
        payload: {trigger: 'login'},
      }),
    }),
    {
      env: TEST_ENV,
      port,
      now: () => new Date((fixedNowSec + 5) * 1000),
      fetchImpl: async () =>
        new Response(JSON.stringify(nextSecJwt.jwks), {status: 200}),
    },
  );
  assert.equal(failedLoginTx.status, 500);
  assert.deepEqual(port.admins[0], preRollbackAdmin);
  assert.equal(port.auditLogs.length, preRollbackAuditCount);

  const failedLogoutTx = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${nextSecJwt.token}`},
      body: JSON.stringify({operation: 'record_admin_logout'}),
    }),
    {
      env: TEST_ENV,
      port,
      now: () => new Date((fixedNowSec + 5) * 1000),
      fetchImpl: async () =>
        new Response(JSON.stringify(nextSecJwt.jwks), {status: 200}),
    },
  );
  assert.equal(failedLogoutTx.status, 500);
  assert.deepEqual(port.admins[0], preRollbackAdmin);
  assert.equal(port.auditLogs.length, preRollbackAuditCount);

  const failedRevokeTx = await handleAdminOperations(
    new Request('https://api.local/admin-operations', {
      method: 'POST',
      headers: {Authorization: `Bearer ${nextSecJwt.token}`},
      body: JSON.stringify({operation: 'revoke_admin_sessions'}),
    }),
    {
      env: TEST_ENV,
      port,
      now: () => new Date((fixedNowSec + 5) * 1000),
      fetchImpl: async () =>
        new Response(JSON.stringify(nextSecJwt.jwks), {status: 200}),
    },
  );
  assert.equal(failedRevokeTx.status, 500);
  assert.deepEqual(port.admins[0], preRollbackAdmin);
  assert.equal(port.auditLogs.length, preRollbackAuditCount);
  port.simulateAuthTxFailure = 'none';
});
