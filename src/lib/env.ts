export type AppEnvironment = 'development' | 'preview' | 'production';

export interface ValidatedAppEnv {
  appEnv: AppEnvironment;
  appName: string;
  publicSiteUrl: string | null;
  supabaseUrl: string | null;
  supabaseAnonKey: string | null;
  firebaseApiKey: string | null;
  firebaseAuthDomain: string | null;
  firebaseProjectId: string | null;
  firebaseStorageBucket: string | null;
  firebaseMessagingSenderId: string | null;
  firebaseAppId: string | null;
  firebaseMeasurementId: string | null;
  missingFirebaseFields: string[];
  turnstileSiteKey: string | null;
  turnstileHostnameCompatible: boolean;
  errorMonitoringDsn: string | null;
  enableSpatial3D: boolean;
  warnings: string[];
  errors: string[];
  securityViolations: string[];
}

export const PRODUCTION_HOSTNAME = 'scan2print-ac.web.app';

const FORBIDDEN_SECRET_PATTERNS = [
  'SERVICE_ROLE',
  'PRIVATE_KEY',
  'ADMIN_SECRET',
  'BRIDGE_SECRET',
  'QZ_SIGNING',
  'DATABASE_URL',
  'SECRET_KEY',
];

function trimToNull(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function isValidHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function isTurnstileHostnameCompatible(
  publicSiteUrl: string | null,
  appEnv: AppEnvironment,
): boolean {
  if (!publicSiteUrl) {
    return appEnv !== 'production';
  }
  try {
    const {hostname} = new URL(publicSiteUrl);
    if (appEnv === 'production') {
      return hostname === PRODUCTION_HOSTNAME;
    }
    return (
      hostname === PRODUCTION_HOSTNAME ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname.endsWith('.web.app') ||
      hostname.endsWith('.firebaseapp.com')
    );
  } catch {
    return false;
  }
}

export function parseAppEnv(
  rawEnv: Record<string, string | boolean | undefined>,
): ValidatedAppEnv {
  const warnings: string[] = [];
  const errors: string[] = [];
  const securityViolations: string[] = [];

  for (const [key, value] of Object.entries(rawEnv)) {
    if (!key.startsWith('VITE_')) {
      continue;
    }
    const upperKey = key.toUpperCase();
    const matchedForbidden = FORBIDDEN_SECRET_PATTERNS.find((pattern) =>
      upperKey.includes(pattern),
    );
    if (matchedForbidden && trimToNull(value) !== null) {
      securityViolations.push(
        `Security violation: "${key}" must never appear in browser-exposed VITE_* environment variables.`,
      );
    }
  }

  const rawMode = trimToNull(rawEnv.VITE_APP_ENV);
  let appEnv: AppEnvironment = 'development';
  if (
    rawMode === 'development' ||
    rawMode === 'preview' ||
    rawMode === 'production'
  ) {
    appEnv = rawMode;
  } else if (rawMode !== null) {
    errors.push(
      `Invalid VITE_APP_ENV "${rawMode}". Expected "development", "preview", or "production".`,
    );
  }

  const appName = trimToNull(rawEnv.VITE_APP_NAME) ?? 'AC Scan2Print';

  const publicSiteUrl = trimToNull(rawEnv.VITE_PUBLIC_SITE_URL);
  if (publicSiteUrl !== null && !isValidHttpUrl(publicSiteUrl)) {
    errors.push(
      `Invalid VITE_PUBLIC_SITE_URL "${publicSiteUrl}". Must start with http:// or https://.`,
    );
  }

  const supabaseUrl = trimToNull(rawEnv.VITE_SUPABASE_URL);
  if (supabaseUrl !== null && !isValidHttpUrl(supabaseUrl)) {
    errors.push(
      `Invalid VITE_SUPABASE_URL "${supabaseUrl}". Must start with http:// or https://.`,
    );
  }

  const supabaseAnonKey = trimToNull(rawEnv.VITE_SUPABASE_ANON_KEY);
  if (supabaseUrl && !supabaseAnonKey) {
    warnings.push(
      'VITE_SUPABASE_URL is set without VITE_SUPABASE_ANON_KEY; Supabase client calls will remain disabled until configured in Phase 04/07.',
    );
  }

  const firebaseApiKey = trimToNull(rawEnv.VITE_FIREBASE_API_KEY);
  const firebaseAuthDomain = trimToNull(rawEnv.VITE_FIREBASE_AUTH_DOMAIN);
  const firebaseProjectId = trimToNull(rawEnv.VITE_FIREBASE_PROJECT_ID);
  const firebaseStorageBucket = trimToNull(rawEnv.VITE_FIREBASE_STORAGE_BUCKET);
  const firebaseMessagingSenderId = trimToNull(
    rawEnv.VITE_FIREBASE_MESSAGING_SENDER_ID,
  );
  const firebaseAppId = trimToNull(rawEnv.VITE_FIREBASE_APP_ID);
  const firebaseMeasurementId = trimToNull(rawEnv.VITE_FIREBASE_MEASUREMENT_ID);

  const firebaseEntries: Array<[string, string | null]> = [
    ['VITE_FIREBASE_API_KEY', firebaseApiKey],
    ['VITE_FIREBASE_AUTH_DOMAIN', firebaseAuthDomain],
    ['VITE_FIREBASE_PROJECT_ID', firebaseProjectId],
    ['VITE_FIREBASE_STORAGE_BUCKET', firebaseStorageBucket],
    ['VITE_FIREBASE_MESSAGING_SENDER_ID', firebaseMessagingSenderId],
    ['VITE_FIREBASE_APP_ID', firebaseAppId],
  ];

  const providedFirebaseCount = firebaseEntries.filter(
    ([, value]) => value !== null,
  ).length;
  const missingFirebaseFields = firebaseEntries
    .filter(([, value]) => value === null)
    .map(([key]) => key);

  if (providedFirebaseCount > 0 && missingFirebaseFields.length > 0) {
    warnings.push(
      `Partial Firebase Web config detected. Remaining Firebase client keys required before Phase 05 Admin Auth: ${missingFirebaseFields.join(', ')}.`,
    );
  }

  const turnstileSiteKey = trimToNull(rawEnv.VITE_TURNSTILE_SITE_KEY);
  const turnstileHostnameCompatible = isTurnstileHostnameCompatible(
    publicSiteUrl,
    appEnv,
  );
  if (turnstileSiteKey && publicSiteUrl && !turnstileHostnameCompatible) {
    errors.push(
      `Production VITE_PUBLIC_SITE_URL hostname does not match allowed Turnstile hostname "${PRODUCTION_HOSTNAME}".`,
    );
  }

  const errorMonitoringDsn = trimToNull(rawEnv.VITE_ERROR_MONITORING_DSN);
  if (errorMonitoringDsn !== null && !isValidHttpUrl(errorMonitoringDsn)) {
    errors.push(
      'Invalid VITE_ERROR_MONITORING_DSN. Must be an https:// ingestion endpoint when provided.',
    );
  }

  const rawSpatial = rawEnv.VITE_ENABLE_SPATIAL_3D;
  const enableSpatial3D =
    rawSpatial === undefined ||
    rawSpatial === true ||
    rawSpatial === '' ||
    String(rawSpatial).toLowerCase() !== 'false';

  if (appEnv === 'production' && !supabaseUrl) {
    warnings.push(
      'Running Phase 03 foundation in production env mode without VITE_SUPABASE_URL; backend workflows remain inactive until Phases 04–07.',
    );
  }

  return {
    appEnv,
    appName,
    publicSiteUrl,
    supabaseUrl,
    supabaseAnonKey,
    firebaseApiKey,
    firebaseAuthDomain,
    firebaseProjectId,
    firebaseStorageBucket,
    firebaseMessagingSenderId,
    firebaseAppId,
    firebaseMeasurementId,
    missingFirebaseFields,
    turnstileSiteKey,
    turnstileHostnameCompatible,
    errorMonitoringDsn,
    enableSpatial3D,
    warnings,
    errors,
    securityViolations,
  };
}

let cachedEnv: ValidatedAppEnv | null = null;

export function getValidatedAppEnv(): ValidatedAppEnv {
  if (cachedEnv) {
    return cachedEnv;
  }

  const metaEnv =
    typeof import.meta !== 'undefined' &&
    typeof import.meta.env === 'object' &&
    import.meta.env !== null
      ? (import.meta.env as Record<string, string | boolean | undefined>)
      : {};

  cachedEnv = parseAppEnv(metaEnv);

  if (cachedEnv.securityViolations.length > 0) {
    throw new Error(cachedEnv.securityViolations.join(' '));
  }

  return cachedEnv;
}
