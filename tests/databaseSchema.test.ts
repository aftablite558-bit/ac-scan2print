import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const MIGRATIONS_DIR = path.join(ROOT_DIR, 'supabase', 'migrations');

const EXPECTED_MIGRATIONS = [
  '202612110001_phase04_extensions_and_enums.sql',
  '202612110002_phase04_core_tables.sql',
  '202612110003_phase04_rls_and_storage.sql',
  '202612110004_phase04_db_functions_and_triggers.sql',
  '202612110005_phase04_security_and_scan_hardening.sql',
  '202612110006_phase05_admin_auth_session_hardening.sql',
];

function readAllMigrations(): string {
  return EXPECTED_MIGRATIONS.map((name) =>
    fs.readFileSync(path.join(MIGRATIONS_DIR, name), 'utf8'),
  ).join('\n');
}

test('all ordered Phase 04 SQL migrations and supabase/config.toml exist with balanced SQL delimiters', () => {
  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'supabase', 'config.toml')),
    true,
  );
  const actual = fs.readdirSync(MIGRATIONS_DIR).sort();
  assert.deepEqual(actual, EXPECTED_MIGRATIONS);

  for (const filename of EXPECTED_MIGRATIONS) {
    const sql = fs.readFileSync(path.join(MIGRATIONS_DIR, filename), 'utf8');
    // Verify balanced $$ dollar-quoting blocks
    const dollarMatches = sql.match(/\$\$/g) ?? [];
    assert.equal(
      dollarMatches.length % 2,
      0,
      `${filename} has unbalanced $$ block delimiters`,
    );
    // Verify balanced parentheses outside string literals/comments (coarse structural check)
    const stripped = sql.replace(/--.*$/gm, '').replace(/'([^']|'')*'/g, "''");
    const openParens = (stripped.match(/\(/g) ?? []).length;
    const closeParens = (stripped.match(/\)/g) ?? []).length;
    assert.equal(
      openParens,
      closeParens,
      `${filename} has unbalanced parentheses`,
    );
  }
});

test('database schema defines all required Phase 04 tables, single Super Admin constraint, and zero payment/staff structures', () => {
  const sql = readAllMigrations();

  const requiredTables = [
    'public.admin_identities',
    'public.shop_settings',
    'public.pricing_rules',
    'public.shop_qr_codes',
    'public.bridge_devices',
    'public.printers',
    'public.printer_routing_rules',
    'public.guest_rate_limit_windows',
    'public.guest_customers',
    'public.print_orders',
    'public.order_documents',
    'public.print_jobs',
    'public.order_status_history',
    'public.deletion_manifest_items',
    'public.outbox_events',
    'public.admin_notifications',
    'public.admin_audit_logs',
  ];

  for (const tbl of requiredTables) {
    assert.ok(
      sql.includes(`CREATE TABLE IF NOT EXISTS ${tbl}`),
      `Missing table ${tbl}`,
    );
  }

  // Single Super Admin enforcement
  assert.ok(sql.includes('ux_single_active_super_admin'));
  assert.ok(sql.includes('is_super_admin = TRUE'));

  // Exact locked defaults & constraints (P1-DEC-05, P1-DEC-06, P1-DEC-07, P1-DEC-09)
  assert.ok(sql.includes('15728640')); // 15 MB per file
  assert.ok(sql.includes('31457280')); // 30 MB per order
  assert.ok(sql.includes('104857600')); // 100 MB daily guest quota
  assert.ok(sql.includes('ARRAY[1, 5, 15, 60, 240]'));
  assert.ok(sql.includes('DEFAULT 180')); // 180 days audit retention
  assert.ok(sql.includes('DEFAULT 48')); // 48 hours unresolved retention
  assert.ok(sql.includes('DEFAULT 120')); // 120 minutes (2h) draft expiry
  assert.ok(sql.includes('trg_immutable_admin_audit_logs'));

  // Zero payment columns/tables and zero staff roles
  const lower = sql.toLowerCase();
  for (const forbidden of [
    'upi_id',
    'utr_number',
    'payment_status',
    'payment_gateway',
    'razorpay',
    'staff_users',
    'staff_role',
  ]) {
    assert.equal(
      lower.includes(forbidden),
      false,
      `Forbidden payment/staff identifier "${forbidden}" found in schema`,
    );
  }
});

test('RLS is enabled & forced on all 17 tables and storage buckets are strictly private', () => {
  const rlsSql = fs.readFileSync(
    path.join(MIGRATIONS_DIR, '202612110003_phase04_rls_and_storage.sql'),
    'utf8',
  );
  const configToml = fs.readFileSync(
    path.join(ROOT_DIR, 'supabase', 'config.toml'),
    'utf8',
  );

  assert.ok(
    rlsSql.includes(
      'REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated',
    ),
  );
  assert.equal((rlsSql.match(/ENABLE ROW LEVEL SECURITY/g) ?? []).length, 17);
  assert.equal((rlsSql.match(/FORCE ROW LEVEL SECURITY/g) ?? []).length, 17);

  // Private storage buckets only
  for (const bucket of ['print-uploads-raw', 'print-ready', 'print-previews']) {
    assert.ok(rlsSql.includes(`'${bucket}'`), `Missing bucket ${bucket}`);
    assert.ok(configToml.includes(`[storage.buckets.${bucket}]`));
  }
  assert.ok(rlsSql.includes('AS RESTRICTIVE'));
  assert.equal(rlsSql.includes('public = TRUE'), false);
  assert.equal(configToml.includes('public = true'), false);
});

test('database RPC functions enforce exact-paise duplex math and service_role-only execution', () => {
  const fnSql = fs.readFileSync(
    path.join(
      MIGRATIONS_DIR,
      '202612110004_phase04_db_functions_and_triggers.sql',
    ),
    'utf8',
  );
  assert.ok(fnSql.includes('calculate_print_quote_paise'));
  assert.ok(fnSql.includes('CEIL(p_total_pages / 2.0)::INTEGER'));
  assert.ok(fnSql.includes('submit_print_order_tx'));
  assert.ok(fnSql.includes('mark_stale_leases_for_reconciliation_tx'));
  assert.ok(
    fnSql.includes(
      'GRANT EXECUTE ON FUNCTION public.submit_print_order_tx(UUID, TEXT, TEXT, TEXT, TEXT, public.print_color_mode, public.print_side_mode, INTEGER, TEXT, TEXT) TO service_role',
    ),
  );

  const hardeningSql = fs.readFileSync(
    path.join(
      MIGRATIONS_DIR,
      '202612110005_phase04_security_and_scan_hardening.sql',
    ),
    'utf8',
  );
  assert.ok(hardeningSql.includes("'NOT_SCANNED'"));
  assert.ok(
    hardeningSql.includes(
      'require_malware_scan BOOLEAN NOT NULL DEFAULT FALSE',
    ),
  );
  assert.ok(hardeningSql.includes('SET require_malware_scan = FALSE'));
  assert.ok(hardeningSql.includes('v_existing.id <> p_order_id'));
  assert.ok(hardeningSql.includes("'EXPIRED'::public.order_status"));
  const expiredBranch = hardeningSql.match(
    /IF v_existing\.draft_expires_at < NOW\(\) THEN[\s\S]*?\n\s*END IF;/,
  )?.[0];
  assert.ok(
    expiredBranch,
    'Expected draft_expires_at expiration branch in 0005',
  );
  const expiredCodeOnly = expiredBranch.replace(/--.*$/gm, '');
  assert.equal(
    expiredCodeOnly.includes('RAISE EXCEPTION'),
    false,
    'Expired draft branch must commit EXPIRED state instead of rolling back via RAISE EXCEPTION',
  );
  assert.ok(expiredBranch.includes('INSERT INTO public.order_status_history'));
  assert.ok(
    hardeningSql.includes(
      'GRANT EXECUTE ON FUNCTION public.submit_print_order_tx(UUID, TEXT, TEXT, TEXT, TEXT, public.print_color_mode, public.print_side_mode, INTEGER, TEXT, TEXT) TO service_role',
    ),
  );
});

test('Phase 05 migration 0006 adds whole-second tokens_valid_after and search_path-hardened atomic auth RPCs for service_role only', () => {
  const authSql = fs.readFileSync(
    path.join(
      MIGRATIONS_DIR,
      '202612110006_phase05_admin_auth_session_hardening.sql',
    ),
    'utf8',
  );

  const codeOnly = authSql.replace(/--.*$/gm, '');
  assert.ok(
    codeOnly.includes(
      'ADD COLUMN IF NOT EXISTS tokens_valid_after TIMESTAMPTZ',
    ),
  );
  assert.ok(
    codeOnly.includes(
      'CREATE OR REPLACE FUNCTION public.record_admin_login_tx',
    ),
  );
  assert.ok(
    codeOnly.includes(
      'CREATE OR REPLACE FUNCTION public.revoke_admin_tokens_tx',
    ),
  );
  assert.equal((codeOnly.match(/SET search_path = ''/g) ?? []).length, 2);
  assert.ok(authSql.includes("pg_catalog.date_trunc('second', v_now)"));
  assert.ok(authSql.includes('pg_catalog.jsonb_build_object'));
  assert.ok(authSql.includes('IF p_is_interactive_login THEN'));
  assert.ok(authSql.includes("'ADMIN_LOGIN'"));
  assert.ok(authSql.includes("'ADMIN_LOGOUT', 'REVOKE_ADMIN_SESSIONS'"));
  assert.ok(
    authSql.includes(
      'REVOKE ALL ON FUNCTION public.record_admin_login_tx(UUID, BOOLEAN, TEXT) FROM PUBLIC, anon, authenticated',
    ),
  );
  assert.ok(
    authSql.includes(
      'GRANT EXECUTE ON FUNCTION public.record_admin_login_tx(UUID, BOOLEAN, TEXT) TO service_role',
    ),
  );
  assert.ok(
    authSql.includes(
      'REVOKE ALL ON FUNCTION public.revoke_admin_tokens_tx(UUID, TEXT, TEXT) FROM PUBLIC, anon, authenticated',
    ),
  );
  assert.ok(
    authSql.includes(
      'GRANT EXECUTE ON FUNCTION public.revoke_admin_tokens_tx(UUID, TEXT, TEXT) TO service_role',
    ),
  );
  // Ensure no shop_settings session column or password reset table was added
  assert.equal(authSql.toLowerCase().includes('shop_settings'), false);
});
