-- ============================================================================
-- AC Scan2Print — Phase 04 Migration 0005: Malware Scan Truthfulness & Tx Hardening
-- Authority: Phase 04 Final Acceptance Audit (Areas B, D, F)
-- ============================================================================

-- 1. Distinguish unverified/unscanned files from genuinely malware-scanned CLEAN files
ALTER TABLE public.order_documents
  DROP CONSTRAINT IF EXISTS order_documents_malware_scan_status_check;

ALTER TABLE public.order_documents
  ADD CONSTRAINT order_documents_malware_scan_status_check
  CHECK (malware_scan_status IN ('PENDING', 'NOT_SCANNED', 'CLEAN', 'INFECTED', 'FAILED'));

-- 2. Explicit server-side toggle for requiring malware scanner clearance
--    Owner Final Policy: NO antivirus engine (ClamAV/API) in Phase 04; default FALSE,
--    while keeping truthful 'NOT_SCANNED' status on unscanned documents.
ALTER TABLE public.shop_settings
  ADD COLUMN IF NOT EXISTS require_malware_scan BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.shop_settings
  ALTER COLUMN require_malware_scan SET DEFAULT FALSE;

UPDATE public.shop_settings
SET require_malware_scan = FALSE
WHERE id = TRUE;

-- 3. Harden atomic order submission RPC:
--    - Require matching order_id for idempotency reuse (prevent cross-order key collision)
--    - Commit EXPIRED + deletion_status = 'PENDING' + order_status_history cleanly when draft expired (never roll back with RAISE EXCEPTION)
--    - Allow 'NOT_SCANNED' when require_malware_scan = FALSE while always rejecting PENDING/INFECTED/FAILED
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
  -- 1. Check idempotency key strictly scoped to target order_id
  SELECT * INTO v_existing
  FROM public.print_orders
  WHERE idempotency_key = p_idempotency_key
  FOR UPDATE;

  IF FOUND THEN
    IF v_existing.id <> p_order_id THEN
      RAISE EXCEPTION 'Idempotency key belongs to another order';
    END IF;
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

  IF v_existing.status = 'EXPIRED' THEN
    RETURN QUERY SELECT
      p_order_id,
      v_existing.order_ref,
      'EXPIRED'::public.order_status,
      NULL::INTEGER,
      FALSE;
    RETURN;
  END IF;

  IF v_existing.status NOT IN ('DRAFT', 'READY_TO_SUBMIT', 'QUOTED') THEN
    RAISE EXCEPTION 'Order % cannot be submitted from status %', p_order_id, v_existing.status;
  END IF;

  IF v_existing.draft_expires_at < NOW() THEN
    -- Persist EXPIRED state cleanly and return without RAISE EXCEPTION so PostgreSQL commits the change
    UPDATE public.print_orders
    SET
      status = 'EXPIRED',
      deletion_status = CASE WHEN deletion_status = 'NOT_READY' THEN 'PENDING'::public.deletion_status ELSE deletion_status END
    WHERE id = p_order_id;

    INSERT INTO public.order_status_history (
      order_id, from_status, to_status, actor_type, actor_ref, note
    ) VALUES (
      p_order_id,
      v_existing.status,
      'EXPIRED',
      'SYSTEM_WORKER',
      v_existing.order_ref,
      'Draft expired prior to submission; locked and queued for purge'
    );

    RETURN QUERY SELECT
      p_order_id,
      v_existing.order_ref,
      'EXPIRED'::public.order_status,
      NULL::INTEGER,
      FALSE;
    RETURN;
  END IF;

  SELECT * INTO v_settings FROM public.shop_settings WHERE id = TRUE;

  IF v_settings.maintenance_mode THEN
    RAISE EXCEPTION 'Shop printing is temporarily in maintenance mode';
  END IF;

  -- 3. Revalidate documents inside transaction (strict malware clearance enforcement)
  SELECT
    COUNT(*)::INTEGER,
    COALESCE(SUM(byte_size), 0)::BIGINT,
    COALESCE(SUM(page_count), 0)::INTEGER
  INTO v_doc_count, v_doc_bytes, v_doc_pages
  FROM public.order_documents
  WHERE order_id = p_order_id
    AND processing_status IN ('VALID', 'PRINT_READY')
    AND (
      (v_settings.require_malware_scan = TRUE AND malware_scan_status = 'CLEAN')
      OR (v_settings.require_malware_scan = FALSE AND malware_scan_status IN ('CLEAN', 'NOT_SCANNED'))
    );

  IF v_doc_count < 1 OR v_doc_count > v_settings.max_files_per_order THEN
    RAISE EXCEPTION 'Invalid or unscanned validated document count: %', v_doc_count;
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

REVOKE ALL ON FUNCTION public.submit_print_order_tx(UUID, TEXT, TEXT, TEXT, TEXT, public.print_color_mode, public.print_side_mode, INTEGER, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_print_order_tx(UUID, TEXT, TEXT, TEXT, TEXT, public.print_color_mode, public.print_side_mode, INTEGER, TEXT, TEXT) TO service_role;
