-- ============================================================================
-- AC Scan2Print — Phase 05 Migration 0006: Admin Auth & Session Hardening
-- Authority: docs/phase-05/00-phase-05-scope-and-acceptance.md;
--            Architecture MD §15 (PHASE 05 — Authentication and Authorization)
-- Safeguards:
--   - Integer-second tokens_valid_after watermark matching Firebase auth_time
--   - Atomic state update + immutable admin_audit_logs insertion in one TX
--   - last_login_at updated strictly on explicit interactive login, never resume
--   - All SECURITY DEFINER RPCs use SET search_path = '' & full schema qualification
--   - Execution restricted strictly to service_role
-- ============================================================================

-- 1. Add nullable whole-second token revocation watermark to admin_identities
ALTER TABLE public.admin_identities
  ADD COLUMN IF NOT EXISTS tokens_valid_after TIMESTAMPTZ;

COMMENT ON COLUMN public.admin_identities.tokens_valid_after IS
  'Whole-second revocation watermark set atomically on ADMIN_LOGOUT / REVOKE_ADMIN_SESSIONS. Tokens with auth_time <= floor(epoch(tokens_valid_after)) are rejected.';

-- 2. Atomic Interactive Login / Session Verification RPC (service_role only)
--    When p_is_interactive_login = TRUE, updates last_login_at AND inserts
--    ADMIN_LOGIN audit log in one atomic transaction.
--    When p_is_interactive_login = FALSE (session resume), reads current admin
--    record without mutating last_login_at or emitting redundant ADMIN_LOGIN logs.
CREATE OR REPLACE FUNCTION public.record_admin_login_tx(
  p_admin_id UUID,
  p_is_interactive_login BOOLEAN DEFAULT FALSE,
  p_note TEXT DEFAULT NULL
)
RETURNS TABLE (
  admin_id UUID,
  email TEXT,
  display_name TEXT,
  last_login_at TIMESTAMPTZ,
  tokens_valid_after TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin public.admin_identities%ROWTYPE;
  v_login_ts TIMESTAMPTZ;
  v_clean_note TEXT;
BEGIN
  SELECT * INTO v_admin
  FROM public.admin_identities
  WHERE id = p_admin_id
    AND is_active = TRUE
    AND is_super_admin = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Authorized active Super Admin % not found', p_admin_id;
  END IF;

  IF p_is_interactive_login THEN
    v_login_ts := pg_catalog.now();
    v_clean_note := COALESCE(
      NULLIF(pg_catalog.btrim(p_note), ''),
      'Super Admin signed in via Firebase Auth'
    );

    UPDATE public.admin_identities
    SET
      last_login_at = v_login_ts,
      updated_at = v_login_ts
    WHERE id = v_admin.id;

    INSERT INTO public.admin_audit_logs (
      actor_type,
      actor_id,
      action,
      target_type,
      target_id,
      reason,
      before_state,
      after_state
    ) VALUES (
      'SUPER_ADMIN'::public.actor_type,
      v_admin.id::TEXT,
      'ADMIN_LOGIN',
      'admin_identities',
      v_admin.id::TEXT,
      v_clean_note,
      pg_catalog.jsonb_build_object('last_login_at', v_admin.last_login_at),
      pg_catalog.jsonb_build_object('last_login_at', v_login_ts)
    );

    RETURN QUERY SELECT
      v_admin.id,
      v_admin.email,
      v_admin.display_name,
      v_login_ts,
      v_admin.tokens_valid_after;
    RETURN;
  END IF;

  RETURN QUERY SELECT
    v_admin.id,
    v_admin.email,
    v_admin.display_name,
    v_admin.last_login_at,
    v_admin.tokens_valid_after;
END;
$$;

-- 3. Atomic Token Revocation & Audit RPC (service_role only)
--    Truncates watermark to whole seconds via pg_catalog.date_trunc('second', ...)
--    to align deterministically with Firebase JWT integer auth_time claims,
--    and persists the corresponding audit row inside the same transaction.
CREATE OR REPLACE FUNCTION public.revoke_admin_tokens_tx(
  p_admin_id UUID,
  p_action TEXT,
  p_reason TEXT DEFAULT NULL
)
RETURNS TABLE (
  admin_id UUID,
  tokens_valid_after TIMESTAMPTZ,
  tokens_valid_after_epoch_sec BIGINT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_admin public.admin_identities%ROWTYPE;
  v_watermark TIMESTAMPTZ;
  v_now TIMESTAMPTZ;
  v_clean_reason TEXT;
BEGIN
  IF p_action IS NULL OR p_action NOT IN ('ADMIN_LOGOUT', 'REVOKE_ADMIN_SESSIONS') THEN
    RAISE EXCEPTION 'Unsupported token revocation action: %', p_action;
  END IF;

  SELECT * INTO v_admin
  FROM public.admin_identities
  WHERE id = p_admin_id
    AND is_active = TRUE
    AND is_super_admin = TRUE
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Authorized active Super Admin % not found', p_admin_id;
  END IF;

  v_now := pg_catalog.now();
  v_watermark := pg_catalog.date_trunc('second', v_now);
  v_clean_reason := COALESCE(
    NULLIF(pg_catalog.btrim(p_reason), ''),
    CASE
      WHEN p_action = 'ADMIN_LOGOUT' THEN 'Super Admin signed out and revoked active tokens'
      ELSE 'Super Admin revoked all active sessions'
    END
  );

  UPDATE public.admin_identities
  SET
    tokens_valid_after = v_watermark,
    updated_at = v_now
  WHERE id = v_admin.id;

  INSERT INTO public.admin_audit_logs (
    actor_type,
    actor_id,
    action,
    target_type,
    target_id,
    reason,
    before_state,
    after_state
  ) VALUES (
    'SUPER_ADMIN'::public.actor_type,
    v_admin.id::TEXT,
    p_action,
    'admin_identities',
    v_admin.id::TEXT,
    v_clean_reason,
    pg_catalog.jsonb_build_object('tokens_valid_after', v_admin.tokens_valid_after),
    pg_catalog.jsonb_build_object('tokens_valid_after', v_watermark)
  );

  RETURN QUERY SELECT
    v_admin.id,
    v_watermark,
    pg_catalog.floor(EXTRACT(EPOCH FROM v_watermark))::BIGINT;
END;
$$;

-- 4. Restrict SECURITY DEFINER RPC execution strictly to service_role
REVOKE ALL ON FUNCTION public.record_admin_login_tx(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_admin_login_tx(UUID, BOOLEAN, TEXT) TO service_role;

REVOKE ALL ON FUNCTION public.revoke_admin_tokens_tx(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_admin_tokens_tx(UUID, TEXT, TEXT) TO service_role;
