/**
 * AC Scan2Print — Cryptographic, Turnstile, Firebase Admin Auth & Privacy DTO Helpers (Phase 04)
 * Authority: Architecture MD §0.1 #6-7, §14, §19.2-§19.3; Phase 01 RSK-03, RSK-05
 */

import {
  ADMIN_MAX_SESSION_SECONDS,
  type AdminIdentityRecord,
  type OrderDocumentRecord,
  type OrderRecord,
  type PricingRuleRecord,
  type PrinterRecord,
  type ShopSettingsConfig,
} from './types.ts';

export async function sha256Hex(input: string): Promise<string> {
  const encoded = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', encoded);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateHighEntropyToken(prefix = 'tok'): string {
  const randomBytes = new Uint8Array(24);
  crypto.getRandomValues(randomBytes);
  const base64Url = btoa(String.fromCharCode(...randomBytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
  return `${prefix}_${base64Url}`;
}

export function generateOrderReference(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  let suffix = '';
  for (const byte of bytes) {
    suffix += chars[byte % chars.length];
  }
  return `AC-${suffix}`;
}

export function constantTimeEquals(a: string, b: string): boolean {
  if (a.length !== b.length) {
    return false;
  }
  let mismatch = 0;
  for (let i = 0; i < a.length; i += 1) {
    mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return mismatch === 0;
}

const IPV4_OR_IPV6_PATTERN = /^[0-9a-fA-F:.]{3,45}$/;

export function resolveTrustedClientIp(req: Request): string {
  const candidates = [
    req.headers.get('cf-connecting-ip'),
    req.headers.get('x-real-ip'),
  ];

  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    const parts = forwardedFor
      .split(',')
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length > 0) {
      candidates.push(parts[parts.length - 1] ?? null);
    }
  }

  for (const candidate of candidates) {
    const cleaned = candidate?.trim();
    if (cleaned && IPV4_OR_IPV6_PATTERN.test(cleaned)) {
      return cleaned;
    }
  }

  return 'unknown';
}

export interface TurnstileVerificationResult {
  success: boolean;
  errorCodes: string[];
}

export async function verifyTurnstileServerToken(
  token: string,
  remoteIp: string | null,
  secretKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<TurnstileVerificationResult> {
  if (!token || !token.trim()) {
    return {success: false, errorCodes: ['missing-input-response']};
  }
  if (!secretKey || !secretKey.trim()) {
    return {success: false, errorCodes: ['missing-input-secret']};
  }

  const form = new URLSearchParams();
  form.set('secret', secretKey);
  form.set('response', token.trim());
  if (remoteIp) {
    form.set('remoteip', remoteIp);
  }

  try {
    const response = await fetchImpl(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: {'Content-Type': 'application/x-www-form-urlencoded'},
        body: form.toString(),
      },
    );
    if (!response.ok) {
      return {success: false, errorCodes: [`http-${response.status}`]};
    }
    const payload = (await response.json()) as {
      success?: boolean;
      'error-codes'?: string[];
    };
    return {
      success: Boolean(payload.success),
      errorCodes: Array.isArray(payload['error-codes'])
        ? payload['error-codes']
        : [],
    };
  } catch {
    return {success: false, errorCodes: ['turnstile-network-error']};
  }
}

export type AdminAuthErrorCode =
  | 'UNAUTHORIZED'
  | 'MISSING_AUTH_TIME'
  | 'INVALID_AUTH_TIME'
  | 'AUTH_TIME_IN_FUTURE'
  | 'SESSION_EXPIRED'
  | 'TOKEN_REVOKED'
  | 'FORBIDDEN_NOT_SUPER_ADMIN';

export interface VerifiedFirebaseClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
  aud: string;
  iss: string;
  exp: number;
  authTimeSeconds: number;
}

function decodeBase64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  const padLength = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLength));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const bytes = decodeBase64UrlToUint8Array(segment);
  return JSON.parse(new TextDecoder().decode(bytes)) as T;
}

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

export async function verifyFirebaseAdminJwt(
  authHeader: string | null,
  expectedProjectId: string,
  adminAllowlist: readonly AdminIdentityRecord[],
  fetchImpl: typeof fetch = fetch,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): Promise<
  | {ok: true; admin: AdminIdentityRecord; claims: VerifiedFirebaseClaims}
  | {
      ok: false;
      status: 401 | 403;
      code: AdminAuthErrorCode;
      error: string;
      deniedUid?: string;
    }
> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Missing Bearer token.',
    };
  }
  const token = authHeader.slice('Bearer '.length).trim();
  const segments = token.split('.');
  if (segments.length !== 3) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Malformed Firebase ID token.',
    };
  }

  const [headerSeg, payloadSeg, sigSeg] = segments as [string, string, string];
  let header: {alg?: string; kid?: string};
  let claims: {
    sub?: string;
    email?: string;
    email_verified?: boolean;
    aud?: string;
    iss?: string;
    exp?: number;
    iat?: number;
    auth_time?: unknown;
  };
  try {
    header = decodeBase64UrlJson(headerSeg);
    claims = decodeBase64UrlJson(payloadSeg);
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Invalid Firebase token encoding.',
    };
  }

  if (header.alg !== 'RS256' || !header.kid) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Unsupported token algorithm.',
    };
  }

  if (!expectedProjectId || !expectedProjectId.trim()) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Firebase project configuration is missing on server.',
    };
  }

  const expectedIssuer = `https://securetoken.google.com/${expectedProjectId.trim()}`;
  if (
    claims.aud !== expectedProjectId.trim() ||
    claims.iss !== expectedIssuer ||
    !claims.sub ||
    typeof claims.exp !== 'number' ||
    claims.exp <= nowSeconds ||
    typeof claims.iat !== 'number' ||
    claims.iat > nowSeconds + 300
  ) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Firebase ID token failed project or expiration verification.',
    };
  }

  // Verify RS256 signature via Google Firebase Secure Token JWKS
  let jwks: {keys?: Array<JsonWebKey & {kid?: string}>};
  try {
    const jwkResponse = await fetchImpl(FIREBASE_JWKS_URL);
    if (!jwkResponse.ok) {
      return {
        ok: false,
        status: 401,
        code: 'UNAUTHORIZED',
        error: 'Failed to fetch Firebase token signing keys.',
      };
    }
    jwks = (await jwkResponse.json()) as {
      keys?: Array<JsonWebKey & {kid?: string}>;
    };
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Firebase token key verification unavailable.',
    };
  }

  const jwk = jwks.keys?.find((key) => key.kid === header.kid);
  if (!jwk) {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Unknown Firebase token key ID.',
    };
  }

  try {
    const cryptoKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'},
      false,
      ['verify'],
    );
    const signedData = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
    const signature = decodeBase64UrlToUint8Array(sigSeg);
    const verified = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      signature as unknown as BufferSource,
      signedData,
    );
    if (!verified) {
      return {
        ok: false,
        status: 401,
        code: 'UNAUTHORIZED',
        error: 'Invalid Firebase token signature.',
      };
    }
  } catch {
    return {
      ok: false,
      status: 401,
      code: 'UNAUTHORIZED',
      error: 'Token signature verification failed.',
    };
  }

  // Validate integer auth_time claim & fixed 8-hour (28,800s) session window
  if (claims.auth_time === undefined) {
    return {
      ok: false,
      status: 401,
      code: 'MISSING_AUTH_TIME',
      error: 'Firebase ID token is missing required auth_time claim.',
    };
  }

  if (
    typeof claims.auth_time !== 'number' ||
    !Number.isInteger(claims.auth_time) ||
    claims.auth_time <= 0
  ) {
    return {
      ok: false,
      status: 401,
      code: 'INVALID_AUTH_TIME',
      error: 'Firebase ID token contains an invalid auth_time claim.',
    };
  }

  if (claims.auth_time > nowSeconds) {
    return {
      ok: false,
      status: 401,
      code: 'AUTH_TIME_IN_FUTURE',
      error: 'Firebase ID token auth_time cannot be in the future.',
    };
  }

  const sessionAgeSeconds = nowSeconds - claims.auth_time;
  if (sessionAgeSeconds > ADMIN_MAX_SESSION_SECONDS) {
    return {
      ok: false,
      status: 401,
      code: 'SESSION_EXPIRED',
      error: 'Super Admin session expired after 8 hours. Please sign in again.',
    };
  }

  if (claims.email_verified !== true) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_NOT_SUPER_ADMIN',
      error: 'Forbidden: verified Firebase email is required for Super Admin.',
      deniedUid: claims.sub,
    };
  }

  const activeSuperAdmin = adminAllowlist.find(
    (entry) =>
      entry.is_active &&
      entry.is_super_admin &&
      entry.firebase_uid === claims.sub,
  );

  if (!activeSuperAdmin) {
    return {
      ok: false,
      status: 403,
      code: 'FORBIDDEN_NOT_SUPER_ADMIN',
      error: 'Forbidden: account is not the authorized Super Admin.',
      deniedUid: claims.sub,
    };
  }

  // Validate against database-backed integer-second revocation watermark
  if (activeSuperAdmin.tokens_valid_after) {
    const parsedWatermarkMs = Date.parse(activeSuperAdmin.tokens_valid_after);
    if (Number.isNaN(parsedWatermarkMs)) {
      return {
        ok: false,
        status: 401,
        code: 'TOKEN_REVOKED',
        error: 'Session revocation state could not be verified.',
      };
    }
    const watermarkSec = Math.floor(parsedWatermarkMs / 1000);
    if (claims.auth_time <= watermarkSec) {
      return {
        ok: false,
        status: 401,
        code: 'TOKEN_REVOKED',
        error: 'Session has been revoked. Please sign in again.',
      };
    }
  }

  return {
    ok: true,
    admin: activeSuperAdmin,
    claims: {
      uid: claims.sub,
      email: claims.email ?? activeSuperAdmin.email,
      emailVerified: true,
      aud: claims.aud,
      iss: claims.iss,
      exp: claims.exp,
      authTimeSeconds: claims.auth_time,
    },
  };
}

/**
 * Privacy-Safe Public Config DTO (zero printer names, models, or secrets exposed)
 */
export function buildPublicConfigDTO(
  settings: ShopSettingsConfig,
  printers: readonly PrinterRecord[],
  pricingRules: readonly PricingRuleRecord[],
) {
  const enabledPrinters = printers.filter((p) => p.is_enabled);
  const paperSizes = Array.from(
    new Set(
      enabledPrinters.flatMap((p) =>
        p.supported_paper_sizes.map((s) => s.trim().toUpperCase()),
      ),
    ),
  );
  const supportsColor = enabledPrinters.some((p) => p.supports_color === 'YES');
  const supportsDuplex = enabledPrinters.some(
    (p) => p.supports_duplex === 'YES',
  );

  return {
    shopDisplayName: settings.shop_display_name,
    shopAddress: settings.shop_address,
    openingHours: settings.opening_hours,
    supportPhone: settings.support_phone,
    googleMapsUrl: settings.google_maps_url,
    maintenanceMode: settings.maintenance_mode,
    maintenanceMessage: settings.maintenance_message,
    limits: {
      allowedFormats: settings.allowed_formats,
      multiFileEnabled: settings.multi_file_enabled,
      maxFilesPerOrder: settings.max_files_per_order,
      maxFileSizeBytes: settings.max_file_size_bytes,
      maxOrderSizeBytes: settings.max_order_size_bytes,
      maxPagesPerOrder: settings.max_pages_per_order,
      maxCopies: settings.max_copies,
      advancedPrintControlsEnabled: settings.advanced_print_controls_enabled,
      optionalCustomerNameEnabled: settings.optional_customer_name_enabled,
      optionalCustomerPhoneEnabled: settings.optional_customer_phone_enabled,
    },
    availableOptions: {
      paperSizes,
      supportsColor,
      supportsDuplex,
    },
    activePricingRates: pricingRules
      .filter((r) => r.is_active)
      .map((r) => ({
        paperSize: r.paper_size.trim().toUpperCase(),
        colorMode: r.color_mode,
        sideMode: r.side_mode,
        ratePaisePerSheet: r.rate_paise_per_sheet,
      })),
  };
}

/**
 * Privacy-Safe Customer Order Status DTO:
 * Excludes assigned_printer_id, printer names, storage keys, and internal bridge logs.
 */
export function buildCustomerOrderStatusDTO(
  order: OrderRecord,
  documents: readonly OrderDocumentRecord[],
  timeline: readonly {
    to_status: string;
    note: string | null;
    created_at: string;
  }[],
  canCancel: boolean,
) {
  return {
    orderRef: order.order_ref,
    status: order.status,
    collectionStatus: order.collection_status,
    deletionStatus: order.deletion_status,
    canCancel,
    settings: {
      paperSize: order.paper_size,
      colorMode: order.color_mode,
      sideMode: order.side_mode,
      copies: order.copies,
      totalFiles: order.total_files,
      totalPages: order.total_pages,
      physicalSheetsPerCopy: order.physical_sheets_per_copy,
      totalPhysicalSheets: order.total_physical_sheets,
    },
    quoteSnapshot: order.quote_snapshot,
    documents: documents.map((d) => ({
      displayName: d.display_name,
      extension: d.extension,
      pageCount: d.page_count,
      processingStatus: d.processing_status,
      malwareScanStatus: d.malware_scan_status,
    })),
    timeline: timeline.map((entry) => ({
      status: entry.to_status,
      note: entry.note,
      timestamp: entry.created_at,
    })),
    timestamps: {
      createdAt: order.created_at,
      submittedAt: order.submitted_at,
      printCompletedAt: order.print_completed_at,
      purgedAt: order.purged_at,
      collectedAt: order.collected_at,
    },
  };
}
