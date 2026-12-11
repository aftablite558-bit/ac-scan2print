-- ============================================================================
-- AC Scan2Print — Phase 04 Migration 0002: Core Relational Schema
-- Authority: Architecture MD §4-§12, §19; Phase 01 P1-DEC-04..09
-- Guards:
--   - Single Super Admin only (no Staff role)
--   - Zero payment columns (no UPI, UTR, cash, checkout, gateway)
--   - Zero fabricated printers, capabilities, completion signals, or rates
-- ============================================================================

-- ----------------------------------------------------------------------------
-- D. Admin Identity, System Settings, Pricing & QR Codes
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.admin_identities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  firebase_uid TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  display_name TEXT,
  is_super_admin BOOLEAN NOT NULL DEFAULT TRUE CHECK (is_super_admin = TRUE),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enforce strictly ONE active Super Admin across the system (never multi-role/staff).
CREATE UNIQUE INDEX IF NOT EXISTS ux_single_active_super_admin
  ON public.admin_identities (is_super_admin)
  WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS public.shop_settings (
  id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id = TRUE),
  shop_display_name TEXT NOT NULL DEFAULT 'Aman Computer',
  -- P1-DEC-10 (Deferred to Phase 06; NULL until owner supplies verified shop contact info)
  shop_address TEXT,
  opening_hours TEXT,
  support_phone TEXT,
  google_maps_url TEXT,
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message TEXT,
  -- P1-DEC-05 Locked formats & configurable limits
  allowed_formats TEXT[] NOT NULL DEFAULT ARRAY['PDF', 'JPG', 'PNG']
    CHECK (allowed_formats <@ ARRAY['PDF', 'JPG', 'PNG'] AND cardinality(allowed_formats) >= 1),
  multi_file_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  max_files_per_order INTEGER NOT NULL DEFAULT 5 CHECK (max_files_per_order BETWEEN 1 AND 20),
  max_file_size_bytes BIGINT NOT NULL DEFAULT 15728640 CHECK (max_file_size_bytes BETWEEN 1048576 AND 52428800),
  max_order_size_bytes BIGINT NOT NULL DEFAULT 31457280 CHECK (max_order_size_bytes BETWEEN 1048576 AND 104857600),
  max_pages_per_order INTEGER NOT NULL DEFAULT 100 CHECK (max_pages_per_order BETWEEN 1 AND 500),
  -- P1-DEC-06
  max_copies INTEGER NOT NULL DEFAULT 50 CHECK (max_copies BETWEEN 1 AND 200),
  advanced_print_controls_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  -- P1-DEC-04 Optional customer fields
  optional_customer_name_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  optional_customer_phone_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  -- Daily guest rate limits
  daily_guest_max_orders INTEGER NOT NULL DEFAULT 10 CHECK (daily_guest_max_orders BETWEEN 1 AND 100),
  daily_guest_max_bytes BIGINT NOT NULL DEFAULT 104857600 CHECK (daily_guest_max_bytes >= 1048576),
  -- P1-DEC-09 Retention, timeout & retry defaults
  draft_expiry_minutes INTEGER NOT NULL DEFAULT 120 CHECK (draft_expiry_minutes BETWEEN 15 AND 1440),
  failed_uncertain_retention_hours INTEGER NOT NULL DEFAULT 48 CHECK (failed_uncertain_retention_hours BETWEEN 1 AND 168),
  stuck_job_lease_minutes INTEGER NOT NULL DEFAULT 5 CHECK (stuck_job_lease_minutes BETWEEN 1 AND 60),
  max_auto_retries_confirmed_failure INTEGER NOT NULL DEFAULT 2 CHECK (max_auto_retries_confirmed_failure BETWEEN 0 AND 5),
  deletion_max_retries INTEGER NOT NULL DEFAULT 5 CHECK (deletion_max_retries BETWEEN 1 AND 10),
  deletion_backoff_minutes INTEGER[] NOT NULL DEFAULT ARRAY[1, 5, 15, 60, 240]
    CHECK (cardinality(deletion_backoff_minutes) >= 1),
  audit_metadata_retention_days INTEGER NOT NULL DEFAULT 180 CHECK (audit_metadata_retention_days BETWEEN 30 AND 3650),
  bridge_heartbeat_interval_seconds INTEGER NOT NULL DEFAULT 30 CHECK (bridge_heartbeat_interval_seconds BETWEEN 5 AND 300),
  bridge_offline_threshold_seconds INTEGER NOT NULL DEFAULT 120 CHECK (bridge_offline_threshold_seconds BETWEEN 30 AND 900),
  turnstile_enforced BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by_admin_id UUID REFERENCES public.admin_identities(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.shop_settings (id) VALUES (TRUE) ON CONFLICT (id) DO NOTHING;

-- Unit pricing rates in exact integer paise (P1-DEC-07; actual rates configured by Admin in /admin/pricing)
CREATE TABLE IF NOT EXISTS public.pricing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_size TEXT NOT NULL CHECK (char_length(trim(paper_size)) BETWEEN 1 AND 32),
  color_mode public.print_color_mode NOT NULL,
  side_mode public.print_side_mode NOT NULL,
  rate_paise_per_sheet INTEGER NOT NULL CHECK (rate_paise_per_sheet >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  effective_from TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  effective_until TIMESTAMPTZ,
  notes TEXT,
  updated_by_admin_id UUID REFERENCES public.admin_identities(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (effective_until IS NULL OR effective_until > effective_from)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_active_pricing_rule
  ON public.pricing_rules (upper(paper_size), color_mode, side_mode)
  WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS public.shop_qr_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label TEXT NOT NULL DEFAULT 'Main Shop Counter QR',
  token_hash TEXT NOT NULL UNIQUE,
  target_path TEXT NOT NULL DEFAULT '/quick-print' CHECK (target_path = '/quick-print'),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deactivated_at TIMESTAMPTZ,
  created_by_admin_id UUID REFERENCES public.admin_identities(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- C. Printer & Local Bridge Management (P1-DEC-08 Hardware-Agnostic Schema)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.bridge_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_name TEXT NOT NULL,
  location_label TEXT,
  pc_os_info TEXT,
  pc_hardware_info TEXT,
  qz_tray_version TEXT,
  bridge_version TEXT,
  qz_cert_mode TEXT NOT NULL DEFAULT 'SELF_MANAGED_ROOT',
  status public.bridge_device_status NOT NULL DEFAULT 'UNREGISTERED',
  pairing_code_hash TEXT UNIQUE,
  pairing_expires_at TIMESTAMPTZ,
  paired_at TIMESTAMPTZ,
  device_token_hash TEXT UNIQUE,
  revoked_at TIMESTAMPTZ,
  last_heartbeat_at TIMESTAMPTZ,
  last_error_code TEXT,
  created_by_admin_id UUID REFERENCES public.admin_identities(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.printers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bridge_device_id UUID REFERENCES public.bridge_devices(id) ON DELETE SET NULL,
  admin_display_name TEXT,
  windows_printer_name TEXT NOT NULL,
  driver_name TEXT,
  driver_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  connection_type TEXT NOT NULL DEFAULT 'PENDING' CHECK (connection_type IN ('USB', 'LAN', 'PENDING')),
  discovered_via_bridge BOOLEAN NOT NULL DEFAULT TRUE,
  supported_paper_sizes TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  supports_color public.capability_support NOT NULL DEFAULT 'UNKNOWN',
  supports_duplex public.capability_support NOT NULL DEFAULT 'UNKNOWN',
  max_concurrent_jobs INTEGER CHECK (max_concurrent_jobs IS NULL OR max_concurrent_jobs > 0),
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_virtual_queue_suspected BOOLEAN NOT NULL DEFAULT FALSE,
  is_online BOOLEAN NOT NULL DEFAULT FALSE,
  last_seen_at TIMESTAMPTZ,
  -- Per-printer physical completion verification matrix (P1-DEC-08)
  spooler_completion_signal public.verification_signal_status NOT NULL DEFAULT 'NOT_VERIFIED',
  qz_ack_signal public.verification_signal_status NOT NULL DEFAULT 'NOT_VERIFIED',
  paper_out_signal public.verification_signal_status NOT NULL DEFAULT 'UNKNOWN',
  offline_signal public.verification_signal_status NOT NULL DEFAULT 'UNKNOWN',
  jam_signal public.verification_signal_status NOT NULL DEFAULT 'UNKNOWN',
  partial_print_signal public.verification_signal_status NOT NULL DEFAULT 'UNKNOWN',
  physical_completion_signal public.verification_signal_status NOT NULL DEFAULT 'NOT_VERIFIED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (bridge_device_id, windows_printer_name)
);

CREATE UNIQUE INDEX IF NOT EXISTS ux_single_default_printer
  ON public.printers (is_default)
  WHERE is_default = TRUE;

CREATE TABLE IF NOT EXISTS public.printer_routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  priority INTEGER NOT NULL CHECK (priority >= 1),
  paper_size TEXT NOT NULL CHECK (char_length(trim(paper_size)) BETWEEN 1 AND 32),
  color_mode public.print_color_mode NOT NULL,
  side_mode public.print_side_mode NOT NULL,
  primary_printer_id UUID NOT NULL REFERENCES public.printers(id) ON DELETE CASCADE,
  fallback_printer_id UUID REFERENCES public.printers(id) ON DELETE SET NULL,
  allow_duplex_fallback_to_single BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (fallback_printer_id IS NULL OR fallback_printer_id <> primary_printer_id)
);

CREATE INDEX IF NOT EXISTS idx_routing_rules_lookup
  ON public.printer_routing_rules (is_active, upper(paper_size), color_mode, side_mode, priority);

-- ----------------------------------------------------------------------------
-- A & B. Guest Quotas, Optional Customer Details, Orders, Documents & Purge
-- ----------------------------------------------------------------------------

-- Privacy-safe rolling guest daily rate-limit window (stores SHA-256 subject hash only, never raw long-term IP)
CREATE TABLE IF NOT EXISTS public.guest_rate_limit_windows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_hash TEXT NOT NULL,
  window_date DATE NOT NULL DEFAULT CURRENT_DATE,
  orders_count INTEGER NOT NULL DEFAULT 0 CHECK (orders_count >= 0),
  uploaded_bytes BIGINT NOT NULL DEFAULT 0 CHECK (uploaded_bytes >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (subject_hash, window_date)
);

-- Strictly optional customer name/phone (P1-DEC-04); never required
CREATE TABLE IF NOT EXISTS public.guest_customers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  display_name TEXT CHECK (display_name IS NULL OR char_length(display_name) <= 120),
  phone_number TEXT CHECK (phone_number IS NULL OR char_length(phone_number) <= 24),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.print_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_ref TEXT NOT NULL UNIQUE,
  public_token_hash TEXT UNIQUE,
  draft_session_hash TEXT NOT NULL UNIQUE,
  idempotency_key TEXT UNIQUE,
  guest_customer_id UUID REFERENCES public.guest_customers(id) ON DELETE SET NULL,
  qr_code_id UUID REFERENCES public.shop_qr_codes(id) ON DELETE SET NULL,
  status public.order_status NOT NULL DEFAULT 'DRAFT',
  collection_status public.collection_status NOT NULL DEFAULT 'NOT_READY',
  deletion_status public.deletion_status NOT NULL DEFAULT 'NOT_READY',
  -- Print configuration
  paper_size TEXT CHECK (paper_size IS NULL OR char_length(trim(paper_size)) BETWEEN 1 AND 32),
  color_mode public.print_color_mode,
  side_mode public.print_side_mode,
  copies INTEGER NOT NULL DEFAULT 1 CHECK (copies BETWEEN 1 AND 50),
  -- Validated counts & immutable quote snapshot (exact integer paise; zero payment status)
  total_files INTEGER NOT NULL DEFAULT 0 CHECK (total_files BETWEEN 0 AND 5),
  total_bytes BIGINT NOT NULL DEFAULT 0 CHECK (total_bytes >= 0 AND total_bytes <= 31457280),
  total_pages INTEGER NOT NULL DEFAULT 0 CHECK (total_pages BETWEEN 0 AND 100),
  physical_sheets_per_copy INTEGER NOT NULL DEFAULT 0 CHECK (physical_sheets_per_copy >= 0),
  total_physical_sheets INTEGER NOT NULL DEFAULT 0 CHECK (total_physical_sheets >= 0),
  quoted_rate_paise INTEGER CHECK (quoted_rate_paise IS NULL OR quoted_rate_paise >= 0),
  quoted_total_paise INTEGER CHECK (quoted_total_paise IS NULL OR quoted_total_paise >= 0),
  quote_snapshot JSONB,
  -- Admin-only internal routing references (never returned to customer DTOs)
  assigned_printer_id UUID REFERENCES public.printers(id) ON DELETE SET NULL,
  routing_rule_id UUID REFERENCES public.printer_routing_rules(id) ON DELETE SET NULL,
  routing_block_reason TEXT,
  -- Lifecycle & retention timestamps (P1-DEC-09)
  draft_expires_at TIMESTAMPTZ NOT NULL,
  retention_expires_at TIMESTAMPTZ,
  metadata_purge_after TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  print_completed_at TIMESTAMPTZ,
  purged_at TIMESTAMPTZ,
  collected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_print_orders_status_created
  ON public.print_orders (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_print_orders_draft_expiry
  ON public.print_orders (draft_expires_at)
  WHERE status IN ('DRAFT', 'VALIDATION_FAILED');

CREATE INDEX IF NOT EXISTS idx_print_orders_retention_expiry
  ON public.print_orders (retention_expires_at)
  WHERE status IN ('PRINT_FAILED', 'PRINT_OUTCOME_UNCERTAIN', 'PARTIALLY_PRINTED');

CREATE INDEX IF NOT EXISTS idx_print_orders_deletion_status
  ON public.print_orders (deletion_status)
  WHERE deletion_status IN ('PENDING', 'IN_PROGRESS', 'PARTIAL_FAILURE', 'FAILED', 'RETRY_SCHEDULED');

CREATE TABLE IF NOT EXISTS public.order_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.print_orders(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 255),
  mime_type TEXT NOT NULL CHECK (mime_type IN ('application/pdf', 'image/jpeg', 'image/png')),
  extension TEXT NOT NULL CHECK (extension IN ('pdf', 'jpg', 'png')),
  byte_size BIGINT NOT NULL CHECK (byte_size > 0 AND byte_size <= 15728640),
  sha256_checksum TEXT,
  page_count INTEGER NOT NULL DEFAULT 0 CHECK (page_count BETWEEN 0 AND 100),
  processing_status public.document_processing_status NOT NULL DEFAULT 'UPLOAD_INTENT',
  validation_error_code TEXT,
  validation_error_message TEXT,
  malware_scan_status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (malware_scan_status IN ('PENDING', 'CLEAN', 'INFECTED', 'FAILED')),
  storage_bucket TEXT NOT NULL DEFAULT 'print-uploads-raw'
    CHECK (storage_bucket IN ('print-uploads-raw', 'print-ready', 'print-previews')),
  storage_object_key TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_documents_order_id
  ON public.order_documents (order_id);

CREATE TABLE IF NOT EXISTS public.print_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.print_orders(id) ON DELETE CASCADE,
  document_id UUID REFERENCES public.order_documents(id) ON DELETE SET NULL,
  printer_id UUID REFERENCES public.printers(id) ON DELETE SET NULL,
  bridge_device_id UUID REFERENCES public.bridge_devices(id) ON DELETE SET NULL,
  status public.print_job_status NOT NULL DEFAULT 'CREATED',
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number BETWEEN 1 AND 10),
  auto_retry_count INTEGER NOT NULL DEFAULT 0 CHECK (auto_retry_count BETWEEN 0 AND 2),
  is_admin_reprint BOOLEAN NOT NULL DEFAULT FALSE,
  reprint_reason TEXT,
  lease_expires_at TIMESTAMPTZ,
  qz_submitted_at TIMESTAMPTZ,
  -- QZ Tray submission/ack is NEVER physical completion proof
  qz_ack_only BOOLEAN NOT NULL DEFAULT TRUE,
  physical_completion_verified BOOLEAN NOT NULL DEFAULT FALSE,
  failure_category TEXT,
  failure_detail TEXT,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_print_jobs_order_id
  ON public.print_jobs (order_id);

CREATE INDEX IF NOT EXISTS idx_print_jobs_queue_lease
  ON public.print_jobs (status, lease_expires_at)
  WHERE status IN ('QUEUED', 'CLAIMED', 'DISPATCHED_TO_BRIDGE', 'SUBMITTED_TO_QZ', 'PRINTING');

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.print_orders(id) ON DELETE CASCADE,
  from_status public.order_status,
  to_status public.order_status NOT NULL,
  actor_type public.actor_type NOT NULL,
  actor_ref TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_order_status_history_order_time
  ON public.order_status_history (order_id, created_at ASC);

CREATE TABLE IF NOT EXISTS public.deletion_manifest_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.print_orders(id) ON DELETE CASCADE,
  document_id UUID REFERENCES public.order_documents(id) ON DELETE SET NULL,
  object_kind public.storage_object_kind NOT NULL,
  storage_bucket TEXT NOT NULL CHECK (storage_bucket IN ('print-uploads-raw', 'print-ready', 'print-previews', 'bridge-local-cache')),
  storage_object_key TEXT NOT NULL,
  byte_size BIGINT NOT NULL DEFAULT 0 CHECK (byte_size >= 0),
  outcome public.deletion_outcome NOT NULL DEFAULT 'PENDING',
  retry_count INTEGER NOT NULL DEFAULT 0 CHECK (retry_count BETWEEN 0 AND 5),
  next_retry_at TIMESTAMPTZ,
  last_error_category TEXT,
  verified_absent_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (storage_bucket, storage_object_key)
);

CREATE INDEX IF NOT EXISTS idx_deletion_manifest_pending_retry
  ON public.deletion_manifest_items (outcome, next_retry_at)
  WHERE outcome IN ('PENDING', 'FAILED');

CREATE TABLE IF NOT EXISTS public.outbox_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  aggregate_type TEXT NOT NULL,
  aggregate_id UUID NOT NULL,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_outbox_unprocessed
  ON public.outbox_events (created_at ASC)
  WHERE processed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  severity public.notification_severity NOT NULL,
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  order_id UUID REFERENCES public.print_orders(id) ON DELETE SET NULL,
  printer_id UUID REFERENCES public.printers(id) ON DELETE SET NULL,
  bridge_device_id UUID REFERENCES public.bridge_devices(id) ON DELETE SET NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread
  ON public.admin_notifications (is_read, created_at DESC);

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type public.actor_type NOT NULL,
  actor_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  reason TEXT,
  before_state JSONB,
  after_state JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created
  ON public.admin_audit_logs (created_at DESC);
