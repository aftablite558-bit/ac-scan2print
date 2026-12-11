import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  ADMIN_MAX_SESSION_SECONDS,
  computeSameSecondRolloverDelayMs,
  decodeJwtAuthTimeSeconds,
  evaluateAdminSessionTiming,
  executeAdminLogout,
  executeLocalOnlyAdminSignOut,
  formatRemainingSessionDuration,
  resolveAdminGuardDecision,
  sanitizeAdminRedirectTarget,
  verifyAdminSessionWithBackend,
} from '../src/lib/adminAuthLogic.ts';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

test('evaluateAdminSessionTiming enforces 28,800s valid, 28,801s expired, and rejects future auth_time', () => {
  const nowSec = 1_800_000_000;

  const fresh = evaluateAdminSessionTiming(nowSec, nowSec);
  assert.equal(fresh.valid, true);
  assert.equal(fresh.reason, 'VALID');
  assert.equal(fresh.remainingSeconds, ADMIN_MAX_SESSION_SECONDS);

  const exactMax = evaluateAdminSessionTiming(nowSec - 28_800, nowSec);
  assert.equal(exactMax.valid, true);
  assert.equal(exactMax.reason, 'VALID');
  assert.equal(exactMax.remainingSeconds, 0);

  const oneSecondPast = evaluateAdminSessionTiming(nowSec - 28_801, nowSec);
  assert.equal(oneSecondPast.valid, false);
  assert.equal(oneSecondPast.reason, 'EXPIRED');
  assert.equal(oneSecondPast.remainingSeconds, 0);

  const future = evaluateAdminSessionTiming(nowSec + 1, nowSec);
  assert.equal(future.valid, false);
  assert.equal(future.reason, 'FUTURE_AUTH_TIME');
  assert.equal(future.remainingSeconds, 0);

  const invalid = evaluateAdminSessionTiming(0, nowSec);
  assert.equal(invalid.valid, false);
  assert.equal(invalid.reason, 'INVALID_AUTH_TIME');
});

test('computeSameSecondRolloverDelayMs waits across next integer second after logout and skips once past rollover', () => {
  const revokedSec = 1_800_000_050;

  assert.equal(
    computeSameSecondRolloverDelayMs(revokedSec, revokedSec * 1000 + 200),
    825,
  );
  assert.equal(
    computeSameSecondRolloverDelayMs(revokedSec, (revokedSec + 1) * 1000),
    0,
  );
  assert.equal(
    computeSameSecondRolloverDelayMs(null, revokedSec * 1000 + 200),
    0,
  );
});

test('decodeJwtAuthTimeSeconds extracts integer auth_time safely and ignores malformed tokens', () => {
  const encodePayload = (obj: unknown) =>
    `hdr.${btoa(JSON.stringify(obj)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}.sig`;

  assert.equal(
    decodeJwtAuthTimeSeconds(encodePayload({auth_time: 1797026400})),
    1797026400,
  );
  assert.equal(
    decodeJwtAuthTimeSeconds(encodePayload({auth_time: 123.45})),
    null,
  );
  assert.equal(decodeJwtAuthTimeSeconds('not-a-jwt'), null);
});

test('resolveAdminGuardDecision and sanitizeAdminRedirectTarget enforce fail-closed Admin route protection', () => {
  assert.deepEqual(resolveAdminGuardDecision('authorized'), {
    allow: true,
    showLoading: false,
    redirectToLogin: false,
  });
  assert.deepEqual(resolveAdminGuardDecision('loading'), {
    allow: false,
    showLoading: true,
    redirectToLogin: false,
  });

  for (const blocked of [
    'unauthenticated',
    'expired',
    'revoked',
    'forbidden',
    'config_error',
  ] as const) {
    assert.deepEqual(resolveAdminGuardDecision(blocked), {
      allow: false,
      showLoading: false,
      redirectToLogin: true,
    });
  }

  assert.equal(sanitizeAdminRedirectTarget('/admin/orders'), '/admin/orders');
  assert.equal(sanitizeAdminRedirectTarget('/admin/login'), '/admin');
  assert.equal(sanitizeAdminRedirectTarget('https://evil.example'), '/admin');
  assert.equal(sanitizeAdminRedirectTarget('//evil.example'), '/admin');
  assert.equal(sanitizeAdminRedirectTarget('/quick-print'), '/admin');
  assert.equal(formatRemainingSessionDuration(3665), '1h 01m');
});

test('verifyAdminSessionWithBackend signs out Firebase immediately on 403/401 and fails closed on network/config errors', async () => {
  const nowSec = 1_800_000_000;
  let localSignOuts = 0;
  const signOutLocal = async () => {
    localSignOuts += 1;
  };

  // Missing config fails closed
  const noCfg = await verifyAdminSessionWithBackend({
    idToken: 'tok',
    trigger: 'login',
    supabaseUrl: null,
    supabaseAnonKey: null,
    signOutLocal,
  });
  assert.equal(noCfg.status, 'config_error');

  // 403 signs out immediately
  const forbidden = await verifyAdminSessionWithBackend({
    idToken: 'tok',
    trigger: 'login',
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon',
    signOutLocal,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({error: {code: 'FORBIDDEN_NOT_SUPER_ADMIN'}}),
        {status: 403},
      ),
  });
  assert.equal(forbidden.status, 'forbidden');
  assert.equal(localSignOuts, 1);

  // 401 TOKEN_REVOKED signs out immediately
  const revoked = await verifyAdminSessionWithBackend({
    idToken: 'tok',
    trigger: 'resume',
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon',
    signOutLocal,
    fetchImpl: async () =>
      new Response(JSON.stringify({error: {code: 'TOKEN_REVOKED'}}), {
        status: 401,
      }),
  });
  assert.equal(revoked.status, 'revoked');
  assert.equal(localSignOuts, 2);

  // Valid 200 session with exact 28,800s age grants access
  const ok = await verifyAdminSessionWithBackend({
    idToken: 'tok',
    trigger: 'login',
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon',
    signOutLocal,
    nowSeconds: nowSec,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          session: {
            adminId: 'admin-1',
            email: 'owner@amancomputer.local',
            displayName: 'Owner',
            authTimeSeconds: nowSec - 28_800,
            sessionExpiresAt: new Date(nowSec * 1000).toISOString(),
            lastLoginAt: new Date(nowSec * 1000).toISOString(),
            tokensValidAfter: null,
          },
        }),
        {status: 200},
      ),
  });
  assert.equal(ok.status, 'authorized');
});

test('executeAdminLogout refuses to report server revocation on API failure and distinguishes local-only sign-out', async () => {
  let localSignOuts = 0;
  const signOutLocal = async () => {
    localSignOuts += 1;
  };

  // Network error -> does NOT clear local session, explicitly reports failure
  const networkFailed = await executeAdminLogout({
    idToken: 'tok',
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon',
    signOutLocal,
    fetchImpl: async () => {
      throw new Error('Network offline');
    },
  });
  assert.equal(networkFailed.outcome, 'SERVER_REVOCATION_FAILED');
  assert.equal(localSignOuts, 0);
  assert.ok(networkFailed.message.includes('NOT completed'));

  // 500 DB rollback -> does NOT clear local session, explicitly reports failure
  const server500 = await executeAdminLogout({
    idToken: 'tok',
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon',
    signOutLocal,
    fetchImpl: async () => new Response('error', {status: 500}),
  });
  assert.equal(server500.outcome, 'SERVER_REVOCATION_FAILED');
  assert.equal(localSignOuts, 0);
  assert.ok(server500.message.includes('NOT revoked'));

  // Explicit local-only fallback clearly warns server revocation was NOT confirmed
  const localOnly = await executeLocalOnlyAdminSignOut(signOutLocal);
  assert.equal(localOnly.outcome, 'LOCAL_ONLY_SIGN_OUT');
  assert.equal(localSignOuts, 1);
  assert.ok(localOnly.message.includes('NOT confirmed'));

  // 200 confirmed -> clears local session & returns watermark epoch
  const confirmed = await executeAdminLogout({
    idToken: 'tok',
    supabaseUrl: 'https://test.supabase.co',
    supabaseAnonKey: 'anon',
    signOutLocal,
    fetchImpl: async () =>
      new Response(
        JSON.stringify({loggedOut: true, tokensValidAfterEpochSec: 1797026400}),
        {status: 200},
      ),
  });
  assert.equal(confirmed.outcome, 'CONFIRMED_SERVER_REVOCATION');
  assert.equal(confirmed.tokensValidAfterEpochSec, 1797026400);
  assert.equal(localSignOuts, 2);
});

test('Forgot Password, password reset emails, and public signups remain strictly absent across Phase 05 auth files', () => {
  const files = [
    path.join(ROOT_DIR, 'src/lib/firebase.ts'),
    path.join(ROOT_DIR, 'src/lib/adminAuth.tsx'),
    path.join(ROOT_DIR, 'src/lib/useAdminAuth.ts'),
    path.join(ROOT_DIR, 'src/lib/adminAuthLogic.ts'),
    path.join(ROOT_DIR, 'src/pages/AdminLoginPage.tsx'),
    path.join(ROOT_DIR, 'src/layouts/AdminShell.tsx'),
  ];

  for (const file of files) {
    const content = fs.readFileSync(file, 'utf8');
    assert.equal(content.includes('sendPasswordResetEmail'), false);
    assert.equal(content.includes('createUserWithEmailAndPassword'), false);
    assert.equal(content.toLowerCase().includes('forgot password'), false);
  }
});
