import assert from 'node:assert/strict';
import test from 'node:test';
import {parseAppEnv} from '../src/lib/env.ts';

test('parseAppEnv defaults cleanly for shell startup without optional secrets', () => {
  const result = parseAppEnv({});
  assert.equal(result.appEnv, 'development');
  assert.equal(result.appName, 'AC Scan2Print');
  assert.equal(result.enableSpatial3D, true);
  assert.equal(result.errors.length, 0);
  assert.equal(result.securityViolations.length, 0);
  assert.equal(result.missingFirebaseFields.length, 6);
});

test('parseAppEnv accepts provided storageBucket, appId, and messagingSenderId without errors and names only missing keys', () => {
  const partial = parseAppEnv({
    VITE_FIREBASE_STORAGE_BUCKET: 'example-bucket.firebasestorage.app',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '123456789012',
    VITE_FIREBASE_APP_ID: '1:123456789012:web:abcdef123456',
  });

  assert.equal(partial.errors.length, 0);
  assert.equal(partial.securityViolations.length, 0);
  assert.deepEqual(partial.missingFirebaseFields, [
    'VITE_FIREBASE_API_KEY',
    'VITE_FIREBASE_AUTH_DOMAIN',
    'VITE_FIREBASE_PROJECT_ID',
  ]);
  assert.equal(partial.warnings.length, 1);
});

test('parseAppEnv validates full Firebase, Turnstile hostname, Sentry DSN, and production settings', () => {
  const production = parseAppEnv({
    VITE_APP_ENV: 'production',
    VITE_APP_NAME: 'AC Scan2Print',
    VITE_PUBLIC_SITE_URL: 'https://scan2print-ac.web.app',
    VITE_TURNSTILE_SITE_KEY: '0x4AAAAAAGoEh7M-QBrL_aCY64R5jxeI8e8',
    VITE_ERROR_MONITORING_DSN:
      'https://b7881fc0c08187e2804281420722f663@o4512573279109120.ingest.us.sentry.io/4512573304930304',
    VITE_ENABLE_SPATIAL_3D: 'false',
    VITE_FIREBASE_API_KEY: 'AIzaSyExamplePublicKey',
    VITE_FIREBASE_AUTH_DOMAIN: 'aman-computer-scan2print.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'aman-computer-scan2print',
    VITE_FIREBASE_STORAGE_BUCKET:
      'aman-computer-scan2print.firebasestorage.app',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '133728196415',
    VITE_FIREBASE_APP_ID: '1:133728196415:web:7adf4fa8ff69ba8fe0a58a',
    VITE_FIREBASE_MEASUREMENT_ID: 'G-TC20TBJX35',
  });

  assert.equal(production.appEnv, 'production');
  assert.equal(production.publicSiteUrl, 'https://scan2print-ac.web.app');
  assert.equal(production.turnstileHostnameCompatible, true);
  assert.equal(production.firebaseMeasurementId, 'G-TC20TBJX35');
  assert.equal(production.missingFirebaseFields.length, 0);
  assert.equal(production.enableSpatial3D, false);
  assert.equal(production.errors.length, 0);

  const mismatchedTurnstileHost = parseAppEnv({
    VITE_APP_ENV: 'production',
    VITE_PUBLIC_SITE_URL: 'https://wrong-host.example.com',
    VITE_TURNSTILE_SITE_KEY: '0x4AAAAAAGoEh7M-QBrL_aCY64R5jxeI8e8',
  });
  assert.equal(mismatchedTurnstileHost.turnstileHostnameCompatible, false);
  assert.equal(mismatchedTurnstileHost.errors.length, 1);

  const invalid = parseAppEnv({
    VITE_APP_ENV: 'staging',
    VITE_PUBLIC_SITE_URL: 'ftp://invalid.example.com',
    VITE_SUPABASE_URL: 'not-a-url',
    VITE_ERROR_MONITORING_DSN: 'bad-dsn',
  });
  assert.equal(invalid.errors.length, 4);
});

test('parseAppEnv flags forbidden backend secrets in VITE_* variables', () => {
  const result = parseAppEnv({
    VITE_SUPABASE_SERVICE_ROLE: 'secret-value',
    VITE_QZ_SIGNING_PRIVATE_KEY: 'pem-body',
    VITE_TURNSTILE_SECRET_KEY: 'never-expose-turnstile-secret',
    VITE_FIREBASE_ADMIN_SECRET: 'never-expose-admin-secret',
  });
  assert.equal(result.securityViolations.length, 4);
});
