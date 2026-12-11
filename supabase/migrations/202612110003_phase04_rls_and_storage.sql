-- ============================================================================
-- AC Scan2Print — Phase 04 Migration 0003: Row-Level Security & Private Storage
-- Authority: Architecture MD §0.1 #6-7, §14, §19.3; Phase 01 RSK-03, RSK-05
-- Security Model:
--   - RLS enabled & forced on all public tables.
--   - Public (`anon` and `authenticated`) roles are DENIED all direct table &
--     storage object access by default.
--   - All customer, admin, bridge, and worker access passes strictly through
--     authenticated/validated Supabase Edge Functions using `service_role`.
-- ============================================================================

-- 1. Revoke direct table privileges from anon / authenticated clients
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;

-- 2. Enable & force RLS on every sensitive table
ALTER TABLE public.admin_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_identities FORCE ROW LEVEL SECURITY;

ALTER TABLE public.shop_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_settings FORCE ROW LEVEL SECURITY;

ALTER TABLE public.pricing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pricing_rules FORCE ROW LEVEL SECURITY;

ALTER TABLE public.shop_qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_qr_codes FORCE ROW LEVEL SECURITY;

ALTER TABLE public.bridge_devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bridge_devices FORCE ROW LEVEL SECURITY;

ALTER TABLE public.printers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.printers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.printer_routing_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.printer_routing_rules FORCE ROW LEVEL SECURITY;

ALTER TABLE public.guest_rate_limit_windows ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_rate_limit_windows FORCE ROW LEVEL SECURITY;

ALTER TABLE public.guest_customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.guest_customers FORCE ROW LEVEL SECURITY;

ALTER TABLE public.print_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_orders FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_documents FORCE ROW LEVEL SECURITY;

ALTER TABLE public.print_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.print_jobs FORCE ROW LEVEL SECURITY;

ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history FORCE ROW LEVEL SECURITY;

ALTER TABLE public.deletion_manifest_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_manifest_items FORCE ROW LEVEL SECURITY;

ALTER TABLE public.outbox_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.outbox_events FORCE ROW LEVEL SECURITY;

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications FORCE ROW LEVEL SECURITY;

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_logs FORCE ROW LEVEL SECURITY;

-- 3. Explicit deny-by-default policies for anon & authenticated; allow service_role only
DO $$
DECLARE
  tbl TEXT;
  all_tables TEXT[] := ARRAY[
    'admin_identities',
    'shop_settings',
    'pricing_rules',
    'shop_qr_codes',
    'bridge_devices',
    'printers',
    'printer_routing_rules',
    'guest_rate_limit_windows',
    'guest_customers',
    'print_orders',
    'order_documents',
    'print_jobs',
    'order_status_history',
    'deletion_manifest_items',
    'outbox_events',
    'admin_notifications',
    'admin_audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS "deny_all_anon_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "deny_all_anon_%s" ON public.%I FOR ALL TO anon, authenticated USING (false) WITH CHECK (false);',
      tbl,
      tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS "service_role_full_%s" ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY "service_role_full_%s" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true);',
      tbl,
      tbl
    );
  END LOOP;
END
$$;

-- 4. Private Supabase Storage Buckets (NEVER public; short-lived signed access only)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('print-uploads-raw', 'print-uploads-raw', FALSE, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('print-ready', 'print-ready', FALSE, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png']),
  ('print-previews', 'print-previews', FALSE, 15728640, ARRAY['application/pdf', 'image/jpeg', 'image/png'])
ON CONFLICT (id) DO UPDATE
SET
  public = FALSE,
  file_size_limit = 15728640,
  allowed_mime_types = ARRAY['application/pdf', 'image/jpeg', 'image/png'];

-- 5. Storage Objects RLS: restrictively block all direct anon / authenticated access to private AC Scan2Print buckets
DROP POLICY IF EXISTS "deny_anon_storage_objects_ac_scan2print" ON storage.objects;
CREATE POLICY "deny_anon_storage_objects_ac_scan2print"
  ON storage.objects
  AS RESTRICTIVE
  FOR ALL
  TO anon, authenticated
  USING (bucket_id NOT IN ('print-uploads-raw', 'print-ready', 'print-previews'))
  WITH CHECK (bucket_id NOT IN ('print-uploads-raw', 'print-ready', 'print-previews'));

DROP POLICY IF EXISTS "service_role_storage_objects_ac_scan2print" ON storage.objects;
CREATE POLICY "service_role_storage_objects_ac_scan2print"
  ON storage.objects
  FOR ALL
  TO service_role
  USING (bucket_id IN ('print-uploads-raw', 'print-ready', 'print-previews'))
  WITH CHECK (bucket_id IN ('print-uploads-raw', 'print-ready', 'print-previews'));
