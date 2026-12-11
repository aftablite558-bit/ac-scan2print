/**
 * AC Scan2Print — Phase 04 Backend Domain Types
 * Authority: Architecture MD §4-§12, §19; Phase 01 P1-DEC-04..09
 * Zero payment fields, zero Staff role types, zero fabricated hardware assumptions.
 */

export type OrderStatus =
  | 'DRAFT'
  | 'VALIDATING'
  | 'READY_TO_SUBMIT'
  | 'QUOTED'
  | 'SUBMITTED'
  | 'QUEUED'
  | 'DISPATCHED'
  | 'PRINTING'
  | 'PRINT_COMPLETED'
  | 'DOCUMENTS_PURGING'
  | 'COMPLETED'
  | 'VALIDATION_FAILED'
  | 'ROUTING_BLOCKED'
  | 'BRIDGE_OFFLINE'
  | 'PRINTER_OFFLINE'
  | 'PRINT_FAILED'
  | 'PARTIALLY_PRINTED'
  | 'PRINT_OUTCOME_UNCERTAIN'
  | 'DELETION_PENDING'
  | 'DELETION_FAILED'
  | 'CANCELLED'
  | 'EXPIRED';

export type CollectionStatus =
  'NOT_READY' | 'READY_FOR_COLLECTION' | 'COLLECTED';

export type PrintJobStatus =
  | 'CREATED'
  | 'READY'
  | 'QUEUED'
  | 'CLAIMED'
  | 'DISPATCHED_TO_BRIDGE'
  | 'SUBMITTED_TO_QZ'
  | 'PRINTING'
  | 'COMPLETED'
  | 'FAILED'
  | 'TIMED_OUT'
  | 'NEEDS_RECONCILIATION'
  | 'CANCELLED';

export type DeletionStatus =
  | 'NOT_READY'
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'PURGED'
  | 'PARTIAL_FAILURE'
  | 'FAILED'
  | 'RETRY_SCHEDULED';

export type DocumentProcessingStatus =
  | 'UPLOAD_INTENT'
  | 'UPLOADED'
  | 'VALIDATING'
  | 'VALID'
  | 'VALIDATION_FAILED'
  | 'PRINT_READY'
  | 'PURGED';

export type CapabilitySupport = 'YES' | 'NO' | 'UNKNOWN';
export type VerificationSignalStatus =
  'VERIFIED' | 'NOT_VERIFIED' | 'UNKNOWN' | 'NOT_SUPPORTED';
export type PrintColorMode = 'BW' | 'COLOUR';
export type PrintSideMode = 'SINGLE' | 'DUPLEX';
export type AllowedFormat = 'PDF' | 'JPG' | 'PNG';
export type ActorType =
  'GUEST' | 'SUPER_ADMIN' | 'BRIDGE_DEVICE' | 'SYSTEM_WORKER';

export type DeletionOutcome =
  'PENDING' | 'DELETED' | 'ALREADY_ABSENT' | 'FAILED' | 'ESCALATED';

export type StorageObjectKind =
  | 'ORIGINAL_UPLOAD'
  | 'PRINT_READY'
  | 'PREVIEW'
  | 'THUMBNAIL'
  | 'TEMP_FRAGMENT'
  | 'BRIDGE_CACHE';

export interface ShopSettingsConfig {
  shop_display_name: string;
  shop_address: string | null;
  opening_hours: string | null;
  support_phone: string | null;
  google_maps_url: string | null;
  maintenance_mode: boolean;
  maintenance_message: string | null;
  allowed_formats: AllowedFormat[];
  multi_file_enabled: boolean;
  max_files_per_order: number;
  max_file_size_bytes: number;
  max_order_size_bytes: number;
  max_pages_per_order: number;
  max_copies: number;
  advanced_print_controls_enabled: boolean;
  optional_customer_name_enabled: boolean;
  optional_customer_phone_enabled: boolean;
  daily_guest_max_orders: number;
  daily_guest_max_bytes: number;
  draft_expiry_minutes: number;
  failed_uncertain_retention_hours: number;
  stuck_job_lease_minutes: number;
  max_auto_retries_confirmed_failure: number;
  deletion_max_retries: number;
  deletion_backoff_minutes: number[];
  audit_metadata_retention_days: number;
  bridge_heartbeat_interval_seconds: number;
  bridge_offline_threshold_seconds: number;
  turnstile_enforced: boolean;
  require_malware_scan: boolean;
}

export const DEFAULT_SHOP_SETTINGS: ShopSettingsConfig = {
  shop_display_name: 'Aman Computer',
  shop_address: null,
  opening_hours: null,
  support_phone: null,
  google_maps_url: null,
  maintenance_mode: false,
  maintenance_message: null,
  allowed_formats: ['PDF', 'JPG', 'PNG'],
  multi_file_enabled: true,
  max_files_per_order: 5,
  max_file_size_bytes: 15 * 1024 * 1024,
  max_order_size_bytes: 30 * 1024 * 1024,
  max_pages_per_order: 100,
  max_copies: 50,
  advanced_print_controls_enabled: false,
  optional_customer_name_enabled: true,
  optional_customer_phone_enabled: true,
  daily_guest_max_orders: 10,
  daily_guest_max_bytes: 100 * 1024 * 1024,
  draft_expiry_minutes: 120,
  failed_uncertain_retention_hours: 48,
  stuck_job_lease_minutes: 5,
  max_auto_retries_confirmed_failure: 2,
  deletion_max_retries: 5,
  deletion_backoff_minutes: [1, 5, 15, 60, 240],
  audit_metadata_retention_days: 180,
  bridge_heartbeat_interval_seconds: 30,
  bridge_offline_threshold_seconds: 120,
  turnstile_enforced: true,
  require_malware_scan: false,
};

export interface PricingRuleRecord {
  id: string;
  paper_size: string;
  color_mode: PrintColorMode;
  side_mode: PrintSideMode;
  rate_paise_per_sheet: number;
  is_active: boolean;
  effective_from: string;
  effective_until: string | null;
}

export interface PrinterRecord {
  id: string;
  bridge_device_id: string | null;
  admin_display_name: string | null;
  windows_printer_name: string;
  driver_name: string | null;
  connection_type: 'USB' | 'LAN' | 'PENDING';
  supported_paper_sizes: string[];
  supports_color: CapabilitySupport;
  supports_duplex: CapabilitySupport;
  is_default: boolean;
  is_enabled: boolean;
  is_online: boolean;
  physical_completion_signal: VerificationSignalStatus;
}

export interface PrinterRoutingRuleRecord {
  id: string;
  priority: number;
  paper_size: string;
  color_mode: PrintColorMode;
  side_mode: PrintSideMode;
  primary_printer_id: string;
  fallback_printer_id: string | null;
  allow_duplex_fallback_to_single: boolean;
  is_active: boolean;
}

export interface OrderRecord {
  id: string;
  order_ref: string;
  public_token_hash: string | null;
  draft_session_hash: string;
  idempotency_key: string | null;
  guest_customer_id: string | null;
  status: OrderStatus;
  collection_status: CollectionStatus;
  deletion_status: DeletionStatus;
  paper_size: string | null;
  color_mode: PrintColorMode | null;
  side_mode: PrintSideMode | null;
  copies: number;
  total_files: number;
  total_bytes: number;
  total_pages: number;
  physical_sheets_per_copy: number;
  total_physical_sheets: number;
  quoted_rate_paise: number | null;
  quoted_total_paise: number | null;
  quote_snapshot: Record<string, unknown> | null;
  assigned_printer_id: string | null;
  routing_rule_id: string | null;
  routing_block_reason: string | null;
  draft_expires_at: string;
  retention_expires_at: string | null;
  metadata_purge_after: string | null;
  submitted_at: string | null;
  print_completed_at: string | null;
  purged_at: string | null;
  collected_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderDocumentRecord {
  id: string;
  order_id: string;
  display_name: string;
  mime_type: 'application/pdf' | 'image/jpeg' | 'image/png';
  extension: 'pdf' | 'jpg' | 'png';
  byte_size: number;
  sha256_checksum: string | null;
  page_count: number;
  processing_status: DocumentProcessingStatus;
  validation_error_code: string | null;
  validation_error_message: string | null;
  malware_scan_status:
    'PENDING' | 'NOT_SCANNED' | 'CLEAN' | 'INFECTED' | 'FAILED';
  storage_bucket: 'print-uploads-raw' | 'print-ready' | 'print-previews';
  storage_object_key: string;
}

export interface PrintJobRecord {
  id: string;
  order_id: string;
  printer_id: string | null;
  bridge_device_id: string | null;
  status: PrintJobStatus;
  attempt_number: number;
  auto_retry_count: number;
  is_admin_reprint: boolean;
  reprint_reason: string | null;
  lease_expires_at: string | null;
  qz_submitted_at: string | null;
  qz_ack_only: boolean;
  physical_completion_verified: boolean;
  failure_category: string | null;
  failure_detail: string | null;
}

export interface DeletionManifestItemRecord {
  id: string;
  order_id: string;
  document_id: string | null;
  object_kind: StorageObjectKind;
  storage_bucket:
    | 'print-uploads-raw'
    | 'print-ready'
    | 'print-previews'
    | 'bridge-local-cache';
  storage_object_key: string;
  byte_size: number;
  outcome: DeletionOutcome;
  retry_count: number;
  next_retry_at: string | null;
  last_error_category: string | null;
  verified_absent_at: string | null;
  deleted_at: string | null;
}

export const ADMIN_MAX_SESSION_SECONDS = 28_800;

export interface AdminIdentityRecord {
  id: string;
  firebase_uid: string;
  email: string;
  display_name?: string | null;
  is_super_admin: boolean;
  is_active: boolean;
  last_login_at?: string | null;
  tokens_valid_after?: string | null;
}

export interface AdminSessionDTO {
  adminId: string;
  email: string;
  displayName: string | null;
  authTimeSeconds: number;
  sessionExpiresAt: string;
  lastLoginAt: string | null;
  tokensValidAfter: string | null;
}
