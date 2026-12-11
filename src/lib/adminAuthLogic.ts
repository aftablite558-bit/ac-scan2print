/**
 * AC Scan2Print — Phase 05 Super Admin Auth Pure Logic & Backend Verification
 * Authority: docs/phase-05/00-phase-05-scope-and-acceptance.md
 *
 * Pure, DOM-independent state & boundary helpers for:
 * - Fixed 8-hour (28,800s) session window & future auth_time rejection
 * - Same-second post-logout interactive re-login rollover delay
 * - Fail-closed AdminAuthGuard decisions
 * - Honest two-phase server-revocation sign-out flow
 */

export const ADMIN_MAX_SESSION_SECONDS = 28_800;

export type AdminAuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'authorized'
  | 'expired'
  | 'revoked'
  | 'forbidden'
  | 'config_error';

export type AdminLogoutState =
  | 'idle'
  | 'signing_out'
  | 'server_revocation_failed'
  | 'logged_out_confirmed'
  | 'logged_out_local_only';

export interface VerifiedAdminSession {
  adminId: string;
  email: string;
  displayName: string | null;
  authTimeSeconds: number;
  sessionExpiresAt: string;
  lastLoginAt: string | null;
  tokensValidAfter: string | null;
}

export interface SessionTimingEvaluation {
  valid: boolean;
  reason: 'VALID' | 'INVALID_AUTH_TIME' | 'FUTURE_AUTH_TIME' | 'EXPIRED';
  ageSeconds: number;
  remainingSeconds: number;
}

export function evaluateAdminSessionTiming(
  authTimeSeconds: number,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): SessionTimingEvaluation {
  if (!Number.isInteger(authTimeSeconds) || authTimeSeconds <= 0) {
    return {
      valid: false,
      reason: 'INVALID_AUTH_TIME',
      ageSeconds: 0,
      remainingSeconds: 0,
    };
  }

  if (authTimeSeconds > nowSeconds) {
    return {
      valid: false,
      reason: 'FUTURE_AUTH_TIME',
      ageSeconds: nowSeconds - authTimeSeconds,
      remainingSeconds: 0,
    };
  }

  const ageSeconds = nowSeconds - authTimeSeconds;
  if (ageSeconds > ADMIN_MAX_SESSION_SECONDS) {
    return {
      valid: false,
      reason: 'EXPIRED',
      ageSeconds,
      remainingSeconds: 0,
    };
  }

  return {
    valid: true,
    reason: 'VALID',
    ageSeconds,
    remainingSeconds: Math.max(0, ADMIN_MAX_SESSION_SECONDS - ageSeconds),
  };
}

export function decodeJwtAuthTimeSeconds(idToken: string): number | null {
  const segments = idToken.split('.');
  if (segments.length !== 3 || !segments[1]) {
    return null;
  }
  try {
    const padded = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (padded.length % 4)) % 4;
    const binary = atob(padded + '='.repeat(padLength));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as {
      auth_time?: unknown;
    };
    return typeof parsed.auth_time === 'number' &&
      Number.isInteger(parsed.auth_time) &&
      parsed.auth_time > 0
      ? parsed.auth_time
      : null;
  } catch {
    return null;
  }
}

export function computeSameSecondRolloverDelayMs(
  lastRevokedEpochSec: number | null,
  nowMs: number = Date.now(),
): number {
  if (
    lastRevokedEpochSec === null ||
    !Number.isInteger(lastRevokedEpochSec) ||
    lastRevokedEpochSec <= 0
  ) {
    return 0;
  }
  const currentSec = Math.floor(nowMs / 1000);
  if (currentSec > lastRevokedEpochSec) {
    return 0;
  }
  const nextSecondBoundaryMs = (lastRevokedEpochSec + 1) * 1000 + 25;
  const delay = nextSecondBoundaryMs - nowMs;
  if (delay <= 0) {
    return 0;
  }
  return Math.min(delay, 1500);
}

export function sanitizeAdminRedirectTarget(rawTarget: unknown): string {
  if (typeof rawTarget !== 'string') {
    return '/admin';
  }
  const trimmed = rawTarget.trim();
  if (!trimmed.startsWith('/admin')) {
    return '/admin';
  }
  if (trimmed.startsWith('/admin/login')) {
    return '/admin';
  }
  if (trimmed.startsWith('//') || trimmed.includes('://')) {
    return '/admin';
  }
  return trimmed;
}

export interface AdminGuardDecision {
  allow: boolean;
  showLoading: boolean;
  redirectToLogin: boolean;
}

export function resolveAdminGuardDecision(
  status: AdminAuthStatus,
): AdminGuardDecision {
  if (status === 'authorized') {
    return {allow: true, showLoading: false, redirectToLogin: false};
  }
  if (status === 'loading') {
    return {allow: false, showLoading: true, redirectToLogin: false};
  }
  return {allow: false, showLoading: false, redirectToLogin: true};
}

export function formatRemainingSessionDuration(
  remainingSeconds: number,
): string {
  const clamped = Math.max(0, Math.floor(remainingSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

export interface VerifyAdminSessionOutcome {
  status: Exclude<AdminAuthStatus, 'loading' | 'unauthenticated'>;
  session: VerifiedAdminSession | null;
  errorCode: string | null;
  errorMessage: string | null;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export async function verifyAdminSessionWithBackend(params: {
  idToken: string;
  trigger: 'login' | 'resume';
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  signOutLocal: () => Promise<void>;
  fetchImpl?: typeof fetch;
  nowSeconds?: number;
}): Promise<VerifyAdminSessionOutcome> {
  if (!params.supabaseUrl || !params.supabaseAnonKey) {
    return {
      status: 'config_error',
      session: null,
      errorCode: 'MISSING_SUPABASE_CONFIG',
      errorMessage:
        'Backend verification service is not configured in environment variables (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).',
    };
  }

  const endpoint = `${params.supabaseUrl.replace(/\/+$/, '')}/functions/v1/admin-operations`;
  const fetchFn = params.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
        apikey: params.supabaseAnonKey,
      },
      body: JSON.stringify({
        operation: 'verify_admin_session',
        payload: {trigger: params.trigger},
      }),
    });
  } catch {
    return {
      status: 'config_error',
      session: null,
      errorCode: 'BACKEND_VERIFICATION_UNAVAILABLE',
      errorMessage:
        'Could not reach the backend verification service. Admin access remains locked.',
    };
  }

  const body = await parseJsonSafe<{
    session?: VerifiedAdminSession;
    error?: {code?: string; message?: string};
  }>(response);

  if (response.status === 200 && body?.session) {
    const timing = evaluateAdminSessionTiming(
      body.session.authTimeSeconds,
      params.nowSeconds,
    );
    if (!timing.valid) {
      await params.signOutLocal().catch(() => undefined);
      return {
        status: 'expired',
        session: null,
        errorCode:
          timing.reason === 'FUTURE_AUTH_TIME'
            ? 'AUTH_TIME_IN_FUTURE'
            : 'SESSION_EXPIRED',
        errorMessage:
          timing.reason === 'FUTURE_AUTH_TIME'
            ? 'Authentication timestamp check failed. Please sign in again.'
            : 'Your 8-hour Super Admin session has expired. Please sign in again.',
      };
    }
    return {
      status: 'authorized',
      session: body.session,
      errorCode: null,
      errorMessage: null,
    };
  }

  const code = body?.error?.code ?? null;
  const serverMessage = body?.error?.message ?? null;

  if (response.status === 403) {
    await params.signOutLocal().catch(() => undefined);
    return {
      status: 'forbidden',
      session: null,
      errorCode: code ?? 'FORBIDDEN_NOT_SUPER_ADMIN',
      errorMessage:
        'Access denied (403). Only the verified Super Admin account may access this console.',
    };
  }

  if (response.status === 401) {
    await params.signOutLocal().catch(() => undefined);
    if (code === 'TOKEN_REVOKED') {
      return {
        status: 'revoked',
        session: null,
        errorCode: 'TOKEN_REVOKED',
        errorMessage:
          'Your previous Super Admin session was revoked. Please sign in again.',
      };
    }
    if (code === 'SESSION_EXPIRED' || code === 'AUTH_TIME_IN_FUTURE') {
      return {
        status: 'expired',
        session: null,
        errorCode: code,
        errorMessage:
          serverMessage ??
          'Your 8-hour Super Admin session has expired. Please sign in again.',
      };
    }
    return {
      status: 'expired',
      session: null,
      errorCode: code ?? 'UNAUTHORIZED',
      errorMessage:
        serverMessage ?? 'Session could not be verified. Please sign in again.',
    };
  }

  return {
    status: 'config_error',
    session: null,
    errorCode: code ?? 'BACKEND_VERIFICATION_ERROR',
    errorMessage:
      serverMessage ??
      'Server-side session verification failed. Admin access remains locked.',
  };
}

export type AdminLogoutOutcome =
  | {
      outcome: 'CONFIRMED_SERVER_REVOCATION';
      tokensValidAfterEpochSec: number | null;
      message: string;
    }
  | {
      outcome: 'ALREADY_EXPIRED_OR_REVOKED';
      tokensValidAfterEpochSec: null;
      message: string;
    }
  | {
      outcome: 'SERVER_REVOCATION_FAILED';
      tokensValidAfterEpochSec: null;
      message: string;
    };

export async function executeAdminLogout(params: {
  idToken: string | null;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  signOutLocal: () => Promise<void>;
  fetchImpl?: typeof fetch;
}): Promise<AdminLogoutOutcome> {
  if (!params.idToken || !params.supabaseUrl || !params.supabaseAnonKey) {
    return {
      outcome: 'SERVER_REVOCATION_FAILED',
      tokensValidAfterEpochSec: null,
      message:
        'Server-side revocation could not be sent because the session token or backend configuration is unavailable. Retry Server Sign Out or choose Sign Out Locally Only.',
    };
  }

  const endpoint = `${params.supabaseUrl.replace(/\/+$/, '')}/functions/v1/admin-operations`;
  const fetchFn = params.fetchImpl ?? fetch;

  let response: Response;
  try {
    response = await fetchFn(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.idToken}`,
        apikey: params.supabaseAnonKey,
      },
      body: JSON.stringify({
        operation: 'record_admin_logout',
      }),
    });
  } catch {
    return {
      outcome: 'SERVER_REVOCATION_FAILED',
      tokensValidAfterEpochSec: null,
      message:
        'Could not confirm server-side session revocation due to a network error. Server-side revocation was NOT completed. Retry Server Sign Out or choose Sign Out Locally Only.',
    };
  }

  const body = await parseJsonSafe<{
    loggedOut?: boolean;
    tokensValidAfterEpochSec?: number;
    error?: {message?: string};
  }>(response);

  if (response.status === 200 && body?.loggedOut === true) {
    await params.signOutLocal().catch(() => undefined);
    return {
      outcome: 'CONFIRMED_SERVER_REVOCATION',
      tokensValidAfterEpochSec:
        typeof body.tokensValidAfterEpochSec === 'number'
          ? body.tokensValidAfterEpochSec
          : null,
      message: 'Signed out and server sessions revoked.',
    };
  }

  if (response.status === 401 || response.status === 403) {
    await params.signOutLocal().catch(() => undefined);
    return {
      outcome: 'ALREADY_EXPIRED_OR_REVOKED',
      tokensValidAfterEpochSec: null,
      message:
        'Your server session was already expired or revoked. Signed out locally.',
    };
  }

  return {
    outcome: 'SERVER_REVOCATION_FAILED',
    tokensValidAfterEpochSec: null,
    message:
      'Server-side session revocation failed. Your session was NOT revoked on the server. Retry Server Sign Out or choose Sign Out Locally Only.',
  };
}

export async function executeLocalOnlyAdminSignOut(
  signOutLocal: () => Promise<void>,
): Promise<{outcome: 'LOCAL_ONLY_SIGN_OUT'; message: string}> {
  await signOutLocal().catch(() => undefined);
  return {
    outcome: 'LOCAL_ONLY_SIGN_OUT',
    message:
      'Signed out on this browser only. Server-side session revocation was NOT confirmed.',
  };
}
