-- ============================================================================
-- AC Scan2Print — Phase 04 Migration 0004: Database Functions, Triggers & Atomic RPCs
-- Authority: Architecture MD §4.4, §8, §12, §19.4-§19.8; Phase 01 P1-DEC-07, P1-DEC-09
-- ============================================================================

-- 1. Automatic updated_at maintenance
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  tbl TEXT;
  mutable_tables TEXT[] := ARRAY[
    'admin_identities',
    'shop_settings',
    'pricing_rules',
    'shop_qr_codes',
    'bridge_devices',
    'printers',
    'printer_routing_rules',
    'guest_rate_limit_windows',
    'print_orders',
    'order_documents',
    'print_jobs',
    'deletion_manifest_items'
  ];
BEGIN
  FOREACH tbl IN ARRAY mutable_tables
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_set_updated_at_%s ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_set_updated_at_%s BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl,
      tbl
    );
  END LOOP;
END
$$;

-- 2. Immutable Audit Log Protection (blocks UPDATE and DELETE)
CREATE OR REPLACE FUNCTION public.prevent_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'admin_audit_logs is append-only and immutable';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_admin_audit_logs ON public.admin_audit_logs;
CREATE TRIGGER trg_immutable_admin_audit_logs
  BEFORE UPDATE OR DELETE ON public.admin_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_audit_log_mutation();

-- 3. Locked Exact-Paise Quote Calculation (P1-DEC-07)
--    Single-sided: total_pages * copies * rate_paise
--    Duplex:       CEIL(total_pages / 2.0) * copies * rate_paise
CREATE OR REPLACE FUNCTION public.calculate_print_quote_paise(
  p_total_pages INTEGER,
  p_copies INTEGER,
  p_side_mode public.print_side_mode,
  p_rate_paise INTEGER
)
RETURNS TABLE (
  physical_sheets_per_copy INTEGER,
  total_physical_sheets INTEGER,
  quoted_total_paise BIGINT
)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_sheets_per_copy INTEGER;
  v_total_sheets INTEGER;
BEGIN
  IF p_total_pages IS NULL OR p_total_pages < 1 OR p_total_pages > 100 THEN
    RAISE EXCEPTION 'Invalid total_pages (%): must be between 1 and 100', p_total_pages;
  END IF;
  IF p_copies IS NULL OR p_copies < 1 OR p_copies > 50 THEN
    RAISE EXCEPTION 'Invalid copies (%): must be between 1 and 50', p_copies;
  END IF;
  IF p_rate_paise IS NULL OR p_rate_paise < 0 THEN
    RAISE EXCEPTION 'Invalid rate_paise (%)', p_rate_paise;
  END IF;

  IF p_side_mode = 'DUPLEX' THEN
    v_sheets_per_copy := CEIL(p_total_pages / 2.0)::INTEGER;
  ELSE
    v_sheets_per_copy := p_total_pages;
  END IF;

  v_total_sheets := v_sheets_per_copy * p_copies;

  RETURN QUERY SELECT
    v_sheets_per_copy,
    v_total_sheets,
    (v_total_sheets::BIGINT * p_rate_paise::BIGINT);
END;
$$;

-- 4. Atomic Idempotent Order Submission RPC (service_role only)
CREATE OR REPLACE FUNCTION public.submit_print_order_tx(
  p_order_id UUID,
  p_idempotency_key TEXT,
  p_public_token_hash TEXT,
  p_order_ref TEXT,
  p_paper_size TEXT,
  p_color_mode public.print_color_mode,
  p_side_mode public.print_side_mode,
  p_copies INTEGER,
  p_customer_name TEXT DEFAULT NULL,
  p_customer_phone TEXT DEFAULT NULL
)
RETURNS TABLE (
  order_id UUID,
  order_ref TEXT,
  resulting_status public.order_status,
  quoted_total_paise INTEGER,
  already_submitted BOOLEAN
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_existing public.print_orders%ROWTYPE;
  v_settings public.shop_settings%ROWTYPE;
  v_pricing public.pricing_rules%ROWTYPE;
  v_rule public.printer_routing_rules%ROWTYPE;
  v_printer public.printers%ROWTYPE;
  v_doc_count INTEGER;
  v_doc_bytes BIGINT;
  v_doc_pages INTEGER;
  v_sheets_per_copy INTEGER;
  v_total_sheets INTEGER;
  v_total_paise BIGINT;
  v_customer_id UUID;
  v_target_status public.order_status;
  v_block_reason TEXT := NULL;
  v_quote_snapshot JSONB;
BEGIN
  -- 1. Check idempotency key first
  SELECT * INTO v_existing
  FROM public.print_orders
  WHERE idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    RETURN QUERY SELECT
      v_existing.id,
      v_existing.order_ref,
      v_existing.status,
      v_existing.quoted_total_paise,
      TRUE;
    RETURN;
  END IF;

  -- 2. Lock target draft order
  SELECT * INTO v_existing
  FROM public.print_orders
  WHERE id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order % not found', p_order_id;
  END IF;

  IF v_existing.status NOT IN ('DRAFT', 'READY_TO_SUBMIT', 'QUOTED') THEN
    RAISE EXCEPTION 'Order % cannot be submitted from status %', p_order_id, v_existing.status;
  END IF;

  IF v_existing.draft_expires_at < NOW() THEN
    UPDATE public.print_orders SET status = 'EXPIRED' WHERE id = p_order_id;
    RAISE EXCEPTION 'Draft % has expired', p_order_id;
  END IF;

  SELECT * INTO v_settings FROM public.shop_settings WHERE id = TRUE;

  IF v_settings.maintenance_mode THEN
    RAISE EXCEPTION 'Shop printing is temporarily in maintenance mode';
  END IF;

  -- 3. Revalidate documents inside transaction
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(byte_size), 0)::BIGINT,
    COALESCE(SUM(page_count), 0)::INTEGER
  INTO v_doc_count, v_doc_bytes, v_doc_pages
  FROM public.order_documents
  WHERE order_id = p_order_id
    AND processing_status IN ('VALID', 'PRINT_READY')
    AND malware_scan_status = 'CLEAN';

  IF v_doc_count < 1 OR v_doc_count > v_settings.max_files_per_order THEN
    RAISE EXCEPTION 'Invalid validated document count: %', v_doc_count;
  END IF;
  IF v_doc_bytes > v_settings.max_order_size_bytes THEN
    RAISE EXCEPTION 'Order size % exceeds maximum limit %', v_doc_bytes, v_settings.max_order_size_bytes;
  END IF;
  IF v_doc_pages < 1 OR v_doc_pages > v_settings.max_pages_per_order THEN
    RAISE EXCEPTION 'Order total pages % exceeds valid range (1..%)', v_doc_pages, v_settings.max_pages_per_order;
  END IF;
  IF p_copies < 1 OR p_copies > v_settings.max_copies THEN
    RAISE EXCEPTION 'Invalid copies count %', p_copies;
  END IF;

  -- 4. Resolve active Admin-configured pricing rule (exact integer paise)
  SELECT * INTO v_pricing
  FROM public.pricing_rules
  WHERE upper(paper_size) = upper(p_paper_size)
    AND color_mode = p_color_mode
    AND side_mode = p_side_mode
    AND is_active = TRUE
    AND effective_from <= NOW()
    AND (effective_until IS NULL OR effective_until > NOW())
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No active pricing rule configured for % / % / %', p_paper_size, p_color_mode, p_side_mode;
  END IF;

  SELECT q.physical_sheets_per_copy, q.total_physical_sheets, q.quoted_total_paise
  INTO v_sheets_per_copy, v_total_sheets, v_total_paise
  FROM public.calculate_print_quote_paise(v_doc_pages, p_copies, p_side_mode, v_pricing.rate_paise_per_sheet) q;

  -- 5. Deterministic printer routing rule check (never silently downgrade Colour->BW or Duplex->Single)
  SELECT r.* INTO v_rule
  FROM public.printer_routing_rules r
  JOIN public.printers p ON p.id = r.primary_printer_id
  WHERE r.is_active = TRUE
    AND upper(r.paper_size) = upper(p_paper_size)
    AND r.color_mode = p_color_mode
    AND r.side_mode = p_side_mode
    AND p.is_enabled = TRUE
    AND (p_color_mode <> 'COLOUR' OR p.supports_color = 'YES')
    AND (p_side_mode <> 'DUPLEX' OR p.supports_duplex = 'YES')
  ORDER BY r.priority ASC
  LIMIT 1;

  IF FOUND THEN
    SELECT * INTO v_printer FROM public.printers WHERE id = v_rule.primary_printer_id;
    IF v_printer.is_online THEN
      v_target_status := 'QUEUED';
    ELSE
      v_target_status := 'PRINTER_OFFLINE';
      v_block_reason := 'Matched printer is currently offline';
    END IF;
  ELSE
    v_target_status := 'ROUTING_BLOCKED';
    v_block_reason := 'No enabled compatible printer routing rule matched';
  END IF;

  -- 6. Optional customer details (P1-DEC-04)
  IF (p_customer_name IS NOT NULL AND trim(p_customer_name) <> '')
     OR (p_customer_phone IS NOT NULL AND trim(p_customer_phone) <> '') THEN
    INSERT INTO public.guest_customers (display_name, phone_number)
    VALUES (NULLIF(trim(p_customer_name), ''), NULLIF(trim(p_customer_phone), ''))
    RETURNING id INTO v_customer_id;
  END IF;

  v_quote_snapshot := jsonb_build_object(
    'paper_size', upper(p_paper_size),
    'color_mode', p_color_mode,
    'side_mode', p_side_mode,
    'copies', p_copies,
    'total_pages', v_doc_pages,
    'physical_sheets_per_copy', v_sheets_per_copy,
    'total_physical_sheets', v_total_sheets,
    'rate_paise_per_sheet', v_pricing.rate_paise_per_sheet,
    'quoted_total_paise', v_total_paise,
    'quote_notice', 'Quote / print-charge reference only. No payment is collected by this website.',
    'calculated_at', NOW()
  );

  -- 7. Persist immutable order snapshot & enqueue print job + outbox event
  UPDATE public.print_orders
  SET
    order_ref = p_order_ref,
    public_token_hash = p_public_token_hash,
    idempotency_key = p_idempotency_key,
    guest_customer_id = v_customer_id,
    status = v_target_status,
    deletion_status = 'NOT_READY',
    paper_size = upper(p_paper_size),
    color_mode = p_color_mode,
    side_mode = p_side_mode,
    copies = p_copies,
    total_files = v_doc_count,
    total_bytes = v_doc_bytes,
    total_pages = v_doc_pages,
    physical_sheets_per_copy = v_sheets_per_copy,
    total_physical_sheets = v_total_sheets,
    quoted_rate_paise = v_pricing.rate_paise_per_sheet,
    quoted_total_paise = v_total_paise::INTEGER,
    quote_snapshot = v_quote_snapshot,
    assigned_printer_id = v_printer.id,
    routing_rule_id = v_rule.id,
    routing_block_reason = v_block_reason,
    retention_expires_at = NOW() + make_interval(hours => v_settings.failed_uncertain_retention_hours),
    metadata_purge_after = NOW() + make_interval(days => v_settings.audit_metadata_retention_days),
    submitted_at = NOW()
  WHERE id = p_order_id;

  IF v_target_status = 'QUEUED' THEN
    INSERT INTO public.print_jobs (
      order_id, printer_id, bridge_device_id, status, attempt_number
    ) VALUES (
      p_order_id, v_printer.id, v_printer.bridge_device_id, 'QUEUED', 1
    );
  ELSE
    INSERT INTO public.admin_notifications (
      severity, category, title, message, order_id, printer_id
    ) VALUES (
      'WARNING',
      CASE WHEN v_target_status = 'PRINTER_OFFLINE' THEN 'PRINTER_OFFLINE' ELSE 'ROUTING_BLOCKED' END,
      'Order requires printer routing attention',
      v_block_reason,
      p_order_id,
      v_printer.id
    );
  END IF;

  INSERT INTO public.order_status_history (
    order_id, from_status, to_status, actor_type, actor_ref, note
  ) VALUES (
    p_order_id,
    v_existing.status,
    v_target_status,
    'GUEST',
    p_order_ref,
    COALESCE(v_block_reason, 'Order submitted and queued automatically')
  );

  INSERT INTO public.outbox_events (
    aggregate_type, aggregate_id, event_type, payload
  ) VALUES (
    'print_order',
    p_order_id,
    'ORDER_SUBMITTED',
    jsonb_build_object(
      'order_ref', p_order_ref,
      'status', v_target_status,
      'quoted_total_paise', v_total_paise
    )
  );

  RETURN QUERY SELECT
    p_order_id,
    p_order_ref,
    v_target_status,
    v_total_paise::INTEGER,
    FALSE;
END;
$$;

-- 5. Stale Lease Reconciliation RPC (P1-DEC-09: 5-min stuck-job lease -> NEEDS_RECONCILIATION, 0 auto-retries)
CREATE OR REPLACE FUNCTION public.mark_stale_leases_for_reconciliation_tx()
RETURNS INTEGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER := 0;
  v_job RECORD;
BEGIN
  FOR v_job IN
    SELECT id, order_id
    FROM public.print_jobs
    WHERE status IN ('CLAIMED', 'DISPATCHED_TO_BRIDGE', 'SUBMITTED_TO_QZ', 'PRINTING')
      AND lease_expires_at IS NOT NULL
      AND lease_expires_at < NOW()
    FOR UPDATE SKIP LOCKED
  LOOP
    UPDATE public.print_jobs
    SET
      status = 'NEEDS_RECONCILIATION',
      failure_category = 'LEASE_TIMEOUT',
      failure_detail = 'Job lease expired before confirmed physical completion; auto-retry blocked for safety'
    WHERE id = v_job.id;

    UPDATE public.print_orders
    SET status = 'PRINT_OUTCOME_UNCERTAIN'
    WHERE id = v_job.order_id
      AND status IN ('DISPATCHED', 'PRINTING');

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, actor_type, actor_ref, note
    ) VALUES (
      v_job.order_id,
      'PRINTING',
      'PRINT_OUTCOME_UNCERTAIN',
      'SYSTEM_WORKER',
      'lease-monitor',
      'Stuck job lease expired; manual physical reconciliation required'
    );

    INSERT INTO public.admin_notifications (
      severity, category, title, message, order_id
    ) VALUES (
      'WARNING',
      'PRINT_OUTCOME_UNCERTAIN',
      'Print outcome uncertain (lease expired)',
      'A print job exceeded the 5-minute lease timeout. Physical output must be checked before retrying or purging.',
      v_job.order_id
    );

    v_count := v_count + 1;
  END LOOP;

  RETURN v_count;
END;
$$;

-- Restrict SECURITY DEFINER RPC execution strictly to service_role
REVOKE ALL ON FUNCTION public.submit_print_order_tx(UUID, TEXT, TEXT, TEXT, TEXT, public.print_color_mode, public.print_side_mode, INTEGER, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_print_order_tx(UUID, TEXT, TEXT, TEXT, TEXT, public.print_color_mode, public.print_side_mode, INTEGER, TEXT, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.mark_stale_leases_for_reconciliation_tx() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.mark_stale_leases_for_reconciliation_tx() TO service_role;
