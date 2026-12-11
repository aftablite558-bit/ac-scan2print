/**
 * AC Scan2Print — Supabase PostgREST + Private Storage Adapter (Deno Edge Runtime)
 * Uses SUPABASE_SERVICE_ROLE_KEY strictly inside Edge Functions (never browser JS).
 */

import {createClient, type SupabaseClient} from 'npm:@supabase/supabase-js@2';
import type {BackendEnv, BackendPort} from './handlers.ts';
import type {
  AdminIdentityRecord,
  DeletionManifestItemRecord,
  OrderDocumentRecord,
  OrderRecord,
  PricingRuleRecord,
  PrintColorMode,
  PrintJobRecord,
  PrintSideMode,
  PrinterRecord,
  PrinterRoutingRuleRecord,
  ShopSettingsConfig,
} from './types.ts';

declare const Deno: {
  env: {
    get(key: string): string | undefined;
  };
};

export function loadDenoBackendEnv(): BackendEnv {
  const publicSiteUrl =
    Deno.env.get('PUBLIC_SITE_URL') ?? 'https://scan2print-ac.web.app';
  return {
    supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
    supabaseServiceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    maintenanceWorkerSecret: Deno.env.get('MAINTENANCE_WORKER_SECRET') ?? '',
    turnstileSecretKey: Deno.env.get('TURNSTILE_SECRET_KEY') ?? '',
    firebaseProjectId:
      Deno.env.get('FIREBASE_PROJECT_ID') ?? 'aman-computer-scan2print',
    allowedOrigins: [publicSiteUrl, 'http://localhost:3000'],
  };
}

export class SupabaseBackendPort implements BackendPort {
  private readonly client: SupabaseClient;

  constructor(env: BackendEnv) {
    if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
      throw new Error(
        'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in Edge Function Secrets.',
      );
    }
    this.client = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {persistSession: false, autoRefreshToken: false},
    });
  }

  async getShopSettings(): Promise<ShopSettingsConfig> {
    const {data, error} = await this.client
      .from('shop_settings')
      .select('*')
      .eq('id', true)
      .single();
    if (error) throw new Error(error.message);
    return data as ShopSettingsConfig;
  }

  async updateShopSettings(
    patch: Partial<ShopSettingsConfig>,
    adminId: string,
  ): Promise<ShopSettingsConfig> {
    const {data, error} = await this.client
      .from('shop_settings')
      .update({...patch, updated_by_admin_id: adminId})
      .eq('id', true)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as ShopSettingsConfig;
  }

  async getAdminIdentities(): Promise<AdminIdentityRecord[]> {
    const {data, error} = await this.client
      .from('admin_identities')
      .select('*')
      .eq('is_active', true);
    if (error) throw new Error(error.message);
    return (data ?? []) as AdminIdentityRecord[];
  }

  async getPrinters(): Promise<PrinterRecord[]> {
    const {data, error} = await this.client.from('printers').select('*');
    if (error) throw new Error(error.message);
    return (data ?? []) as PrinterRecord[];
  }

  async getRoutingRules(): Promise<PrinterRoutingRuleRecord[]> {
    const {data, error} = await this.client
      .from('printer_routing_rules')
      .select('*')
      .order('priority', {ascending: true});
    if (error) throw new Error(error.message);
    return (data ?? []) as PrinterRoutingRuleRecord[];
  }

  async getPricingRules(): Promise<PricingRuleRecord[]> {
    const {data, error} = await this.client.from('pricing_rules').select('*');
    if (error) throw new Error(error.message);
    return (data ?? []) as PricingRuleRecord[];
  }

  async upsertPricingRule(
    rule: Omit<
      PricingRuleRecord,
      'id' | 'effective_from' | 'effective_until'
    > & {
      id?: string;
    },
    adminId: string,
  ): Promise<PricingRuleRecord> {
    const payload = {
      ...rule,
      updated_by_admin_id: adminId,
    };
    const {data, error} = rule.id
      ? await this.client
          .from('pricing_rules')
          .update(payload)
          .eq('id', rule.id)
          .select('*')
          .single()
      : await this.client
          .from('pricing_rules')
          .insert(payload)
          .select('*')
          .single();
    if (error) throw new Error(error.message);
    return data as PricingRuleRecord;
  }

  async upsertRoutingRule(
    rule: Omit<PrinterRoutingRuleRecord, 'id'> & {id?: string},
  ): Promise<PrinterRoutingRuleRecord> {
    const {data, error} = rule.id
      ? await this.client
          .from('printer_routing_rules')
          .update(rule)
          .eq('id', rule.id)
          .select('*')
          .single()
      : await this.client
          .from('printer_routing_rules')
          .insert(rule)
          .select('*')
          .single();
    if (error) throw new Error(error.message);
    return data as PrinterRoutingRuleRecord;
  }

  async getGuestRateLimitWindow(
    subjectHash: string,
    windowDate: string,
  ): Promise<{orders_count: number; uploaded_bytes: number}> {
    const {data, error} = await this.client
      .from('guest_rate_limit_windows')
      .select('orders_count, uploaded_bytes')
      .eq('subject_hash', subjectHash)
      .eq('window_date', windowDate)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data ?? {orders_count: 0, uploaded_bytes: 0};
  }

  async incrementGuestRateLimitWindow(
    subjectHash: string,
    windowDate: string,
    addOrders: number,
    addBytes: number,
  ): Promise<void> {
    const current = await this.getGuestRateLimitWindow(subjectHash, windowDate);
    const {error} = await this.client.from('guest_rate_limit_windows').upsert(
      {
        subject_hash: subjectHash,
        window_date: windowDate,
        orders_count: current.orders_count + addOrders,
        uploaded_bytes: current.uploaded_bytes + addBytes,
      },
      {onConflict: 'subject_hash,window_date'},
    );
    if (error) throw new Error(error.message);
  }

  async createDraftOrder(input: {
    orderRef: string;
    draftSessionHash: string;
    draftExpiresAtIso: string;
    qrCodeId?: string | null;
  }): Promise<OrderRecord> {
    const {data, error} = await this.client
      .from('print_orders')
      .insert({
        order_ref: input.orderRef,
        draft_session_hash: input.draftSessionHash,
        draft_expires_at: input.draftExpiresAtIso,
        qr_code_id: input.qrCodeId ?? null,
        status: 'DRAFT',
      })
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as OrderRecord;
  }

  async getOrderById(orderId: string): Promise<OrderRecord | null> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as OrderRecord | null) ?? null;
  }

  async getOrderByDraftSessionHash(hash: string): Promise<OrderRecord | null> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .eq('draft_session_hash', hash)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as OrderRecord | null) ?? null;
  }

  async getOrderByPublicTokenHash(hash: string): Promise<OrderRecord | null> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .eq('public_token_hash', hash)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as OrderRecord | null) ?? null;
  }

  async getOrderByIdempotencyKey(key: string): Promise<OrderRecord | null> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .eq('idempotency_key', key)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as OrderRecord | null) ?? null;
  }

  async updateOrder(
    orderId: string,
    patch: Partial<OrderRecord>,
  ): Promise<OrderRecord> {
    const {data, error} = await this.client
      .from('print_orders')
      .update(patch)
      .eq('id', orderId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as OrderRecord;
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
  }): Promise<{order: OrderRecord; alreadySubmitted: boolean}> {
    const {data, error} = await this.client.rpc('submit_print_order_tx', {
      p_order_id: input.orderId,
      p_idempotency_key: input.idempotencyKey,
      p_public_token_hash: input.publicTokenHash,
      p_order_ref: input.orderRef,
      p_paper_size: input.paperSize,
      p_color_mode: input.colorMode,
      p_side_mode: input.sideMode,
      p_copies: input.copies,
      p_customer_name: input.customerName,
      p_customer_phone: input.customerPhone,
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    const order = await this.getOrderById(row.order_id);
    if (!order) throw new Error('Submitted order lookup failed.');
    return {order, alreadySubmitted: Boolean(row.already_submitted)};
  }

  async listOrderDocuments(orderId: string): Promise<OrderDocumentRecord[]> {
    const {data, error} = await this.client
      .from('order_documents')
      .select('*')
      .eq('order_id', orderId);
    if (error) throw new Error(error.message);
    return (data ?? []) as OrderDocumentRecord[];
  }

  async getOrderDocumentById(
    documentId: string,
  ): Promise<OrderDocumentRecord | null> {
    const {data, error} = await this.client
      .from('order_documents')
      .select('*')
      .eq('id', documentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as OrderDocumentRecord | null) ?? null;
  }

  async createOrderDocument(
    doc: Omit<OrderDocumentRecord, 'id'>,
  ): Promise<OrderDocumentRecord> {
    const {data, error} = await this.client
      .from('order_documents')
      .insert(doc)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as OrderDocumentRecord;
  }

  async updateOrderDocument(
    documentId: string,
    patch: Partial<OrderDocumentRecord>,
  ): Promise<OrderDocumentRecord> {
    const {data, error} = await this.client
      .from('order_documents')
      .update(patch)
      .eq('id', documentId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as OrderDocumentRecord;
  }

  async listPrintJobsByOrder(orderId: string): Promise<PrintJobRecord[]> {
    const {data, error} = await this.client
      .from('print_jobs')
      .select('*')
      .eq('order_id', orderId);
    if (error) throw new Error(error.message);
    return (data ?? []) as PrintJobRecord[];
  }

  async updatePrintJob(
    jobId: string,
    patch: Partial<PrintJobRecord>,
  ): Promise<PrintJobRecord> {
    const {data, error} = await this.client
      .from('print_jobs')
      .update(patch)
      .eq('id', jobId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as PrintJobRecord;
  }

  async createPrintJob(
    job: Omit<PrintJobRecord, 'id'>,
  ): Promise<PrintJobRecord> {
    const {data, error} = await this.client
      .from('print_jobs')
      .insert(job)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as PrintJobRecord;
  }

  async listOrderStatusHistory(
    orderId: string,
  ): Promise<{to_status: string; note: string | null; created_at: string}[]> {
    const {data, error} = await this.client
      .from('order_status_history')
      .select('to_status, note, created_at')
      .eq('order_id', orderId)
      .order('created_at', {ascending: true});
    if (error) throw new Error(error.message);
    return (data ?? []) as {
      to_status: string;
      note: string | null;
      created_at: string;
    }[];
  }

  async appendOrderStatusHistory(entry: {
    order_id: string;
    from_status: string | null;
    to_status: string;
    actor_type: 'GUEST' | 'SUPER_ADMIN' | 'BRIDGE_DEVICE' | 'SYSTEM_WORKER';
    actor_ref: string | null;
    note: string | null;
  }): Promise<void> {
    const {error} = await this.client
      .from('order_status_history')
      .insert(entry);
    if (error) throw new Error(error.message);
  }

  async createDeletionManifestItem(
    item: Omit<DeletionManifestItemRecord, 'id'>,
  ): Promise<DeletionManifestItemRecord> {
    const {data, error} = await this.client
      .from('deletion_manifest_items')
      .insert(item)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as DeletionManifestItemRecord;
  }

  async listDeletionManifestByOrder(
    orderId: string,
  ): Promise<DeletionManifestItemRecord[]> {
    const {data, error} = await this.client
      .from('deletion_manifest_items')
      .select('*')
      .eq('order_id', orderId);
    if (error) throw new Error(error.message);
    return (data ?? []) as DeletionManifestItemRecord[];
  }

  async listRetryableDeletionItems(
    nowIso: string,
  ): Promise<DeletionManifestItemRecord[]> {
    const {data, error} = await this.client
      .from('deletion_manifest_items')
      .select('*')
      .in('outcome', ['PENDING', 'FAILED'])
      .or(`next_retry_at.is.null,next_retry_at.lte.${nowIso}`);
    if (error) throw new Error(error.message);
    return (data ?? []) as DeletionManifestItemRecord[];
  }

  async updateDeletionManifestItem(
    itemId: string,
    patch: Partial<DeletionManifestItemRecord>,
  ): Promise<DeletionManifestItemRecord> {
    const {data, error} = await this.client
      .from('deletion_manifest_items')
      .update(patch)
      .eq('id', itemId)
      .select('*')
      .single();
    if (error) throw new Error(error.message);
    return data as DeletionManifestItemRecord;
  }

  async createAdminNotification(entry: {
    severity: 'INFO' | 'WARNING' | 'CRITICAL';
    category: string;
    title: string;
    message: string;
    order_id?: string | null;
    printer_id?: string | null;
  }): Promise<void> {
    const {error} = await this.client.from('admin_notifications').insert(entry);
    if (error) throw new Error(error.message);
  }

  async appendAdminAuditLog(entry: {
    actor_type: 'GUEST' | 'SUPER_ADMIN' | 'BRIDGE_DEVICE' | 'SYSTEM_WORKER';
    actor_id: string | null;
    action: string;
    target_type: string;
    target_id: string | null;
    reason: string | null;
    before_state?: unknown;
    after_state?: unknown;
  }): Promise<void> {
    const {error} = await this.client.from('admin_audit_logs').insert(entry);
    if (error) throw new Error(error.message);
  }

  async recordAdminLoginTx(input: {
    adminId: string;
    isInteractiveLogin: boolean;
    note?: string | null;
  }): Promise<{
    adminId: string;
    email: string;
    displayName: string | null;
    lastLoginAt: string | null;
    tokensValidAfter: string | null;
  }> {
    const {data, error} = await this.client.rpc('record_admin_login_tx', {
      p_admin_id: input.adminId,
      p_is_interactive_login: input.isInteractiveLogin,
      p_note: input.note ?? null,
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error('record_admin_login_tx returned no row.');
    return {
      adminId: String(row.admin_id),
      email: String(row.email),
      displayName: (row.display_name as string | null) ?? null,
      lastLoginAt: (row.last_login_at as string | null) ?? null,
      tokensValidAfter: (row.tokens_valid_after as string | null) ?? null,
    };
  }

  async revokeAdminTokensTx(input: {
    adminId: string;
    action: 'ADMIN_LOGOUT' | 'REVOKE_ADMIN_SESSIONS';
    reason?: string | null;
  }): Promise<{
    adminId: string;
    tokensValidAfter: string;
    tokensValidAfterEpochSec: number;
  }> {
    const {data, error} = await this.client.rpc('revoke_admin_tokens_tx', {
      p_admin_id: input.adminId,
      p_action: input.action,
      p_reason: input.reason ?? null,
    });
    if (error) throw new Error(error.message);
    const row = Array.isArray(data) ? data[0] : data;
    if (!row) throw new Error('revoke_admin_tokens_tx returned no row.');
    return {
      adminId: String(row.admin_id),
      tokensValidAfter: String(row.tokens_valid_after),
      tokensValidAfterEpochSec: Number(row.tokens_valid_after_epoch_sec),
    };
  }

  async listExpiredDraftOrders(nowIso: string): Promise<OrderRecord[]> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .in('status', ['DRAFT', 'VALIDATION_FAILED'])
      .lte('draft_expires_at', nowIso);
    if (error) throw new Error(error.message);
    return (data ?? []) as OrderRecord[];
  }

  async listStaleActiveJobs(nowIso: string): Promise<PrintJobRecord[]> {
    const {data, error} = await this.client
      .from('print_jobs')
      .select('*')
      .in('status', [
        'CLAIMED',
        'DISPATCHED_TO_BRIDGE',
        'SUBMITTED_TO_QZ',
        'PRINTING',
      ])
      .lte('lease_expires_at', nowIso);
    if (error) throw new Error(error.message);
    return (data ?? []) as PrintJobRecord[];
  }

  async listOrdersPendingPurge(): Promise<OrderRecord[]> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .in('status', [
        'PRINT_COMPLETED',
        'DOCUMENTS_PURGING',
        'DELETION_PENDING',
        'DELETION_FAILED',
        'CANCELLED',
        'EXPIRED',
      ])
      .neq('deletion_status', 'PURGED');
    if (error) throw new Error(error.message);
    return (data ?? []) as OrderRecord[];
  }

  async listUnresolvedExpiredRetentionOrders(
    nowIso: string,
  ): Promise<OrderRecord[]> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .in('status', [
        'PRINT_FAILED',
        'PRINT_OUTCOME_UNCERTAIN',
        'PARTIALLY_PRINTED',
      ])
      .lte('retention_expires_at', nowIso);
    if (error) throw new Error(error.message);
    return (data ?? []) as OrderRecord[];
  }

  async listAdminOrders(): Promise<OrderRecord[]> {
    const {data, error} = await this.client
      .from('print_orders')
      .select('*')
      .order('created_at', {ascending: false})
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []) as OrderRecord[];
  }

  async listDeletionExceptions(): Promise<DeletionManifestItemRecord[]> {
    const {data, error} = await this.client
      .from('deletion_manifest_items')
      .select('*')
      .in('outcome', ['FAILED', 'ESCALATED']);
    if (error) throw new Error(error.message);
    return (data ?? []) as DeletionManifestItemRecord[];
  }

  async listAdminAuditLogs(): Promise<Record<string, unknown>[]> {
    const {data, error} = await this.client
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', {ascending: false})
      .limit(100);
    if (error) throw new Error(error.message);
    return (data ?? []) as Record<string, unknown>[];
  }

  async purgeExpiredAuditMetadata(nowIso: string): Promise<number> {
    const {data, error} = await this.client
      .from('print_orders')
      .delete()
      .in('status', ['COMPLETED', 'CANCELLED', 'EXPIRED'])
      .eq('deletion_status', 'PURGED')
      .lte('metadata_purge_after', nowIso)
      .select('id');
    if (error) throw new Error(error.message);
    return Array.isArray(data) ? data.length : 0;
  }

  async createSignedUploadUrl(
    bucket: string,
    objectKey: string,
  ): Promise<{signedUrl: string; expiresInSeconds: number}> {
    const {data, error} = await this.client.storage
      .from(bucket)
      .createSignedUploadUrl(objectKey);
    if (error || !data) throw new Error(error?.message ?? 'Signed URL failed');
    return {signedUrl: data.signedUrl, expiresInSeconds: 300};
  }

  async downloadPrivateObject(
    bucket: string,
    objectKey: string,
  ): Promise<Uint8Array> {
    const {data, error} = await this.client.storage
      .from(bucket)
      .download(objectKey);
    if (error || !data) throw new Error(error?.message ?? 'Download failed');
    return new Uint8Array(await data.arrayBuffer());
  }

  async deletePrivateObject(bucket: string, objectKey: string): Promise<void> {
    const {error} = await this.client.storage.from(bucket).remove([objectKey]);
    if (error) throw new Error(error.message);
  }

  async verifyPrivateObjectAbsent(
    bucket: string,
    objectKey: string,
  ): Promise<boolean> {
    const folder = objectKey.includes('/')
      ? objectKey.slice(0, objectKey.lastIndexOf('/'))
      : '';
    const fileName = objectKey.includes('/')
      ? objectKey.slice(objectKey.lastIndexOf('/') + 1)
      : objectKey;
    const {data, error} = await this.client.storage
      .from(bucket)
      .list(folder, {search: fileName});
    if (error) throw new Error(error.message);
    return !data?.some((item) => item.name === fileName);
  }
}
