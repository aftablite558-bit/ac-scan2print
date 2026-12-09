import assert from 'node:assert/strict';
import test from 'node:test';
import {
  errorMonitor,
  redactSensitiveText,
  sanitizeMonitoringContext,
  sanitizeRoutePath,
  type MonitoringEvent,
} from '../src/lib/monitoring.ts';

test('redactSensitiveText scrubs signed URLs, bearer tokens, emails, and phones', () => {
  const raw =
    'Upload failed for https://supabase.co/storage/v1/object/sign/docs?token=abc with email user@example.com phone +91 9876543210 Bearer xyz123';
  const scrubbed = redactSensitiveText(raw);
  assert.equal(scrubbed.includes('supabase.co'), false);
  assert.equal(scrubbed.includes('user@example.com'), false);
  assert.equal(scrubbed.includes('9876543210'), false);
  assert.equal(scrubbed.includes('xyz123'), false);
});

test('sanitizeRoutePath masks order public tokens and strips query strings', () => {
  assert.equal(
    sanitizeRoutePath('/order/tok_abc12345?refresh=1#status'),
    '/order/[public-token]',
  );
  assert.equal(sanitizeRoutePath('/quick-print?source=qr'), '/quick-print');
});

test('sanitizeMonitoringContext redacts sensitive metadata keys and forwards scrubbed event', () => {
  const metadata = sanitizeMonitoringContext({
    fileName: 'aadhaar.pdf',
    customerPhone: '9999999999',
    orderToken: 'tok_123',
    retryCount: 2,
    surface: 'portal',
  });
  assert.deepEqual(metadata, {
    fileName: '[REDACTED]',
    customerPhone: '[REDACTED]',
    orderToken: '[REDACTED]',
    retryCount: 2,
    surface: 'portal',
  });

  const captured: MonitoringEvent[] = [];
  errorMonitor.configure({
    dsn: null,
    isDevelopment: false,
    transport: {
      send(event) {
        captured.push(event);
      },
    },
  });

  const event = errorMonitor.captureError(
    new Error('Failed for https://secret.example/doc.pdf'),
    {
      route: '/order/tok_secret_999',
      code: 'TEST_ERR',
      metadata: {
        documentUrl: 'https://signed.example/file.pdf',
        step: 'review',
      },
    },
  );

  assert.equal(captured.length, 1);
  assert.equal(event.route, '/order/[public-token]');
  assert.equal(event.message.includes('secret.example'), false);
  assert.equal(event.metadata?.documentUrl, '[REDACTED]');
  assert.equal(event.metadata?.step, 'review');

  errorMonitor.configure({
    dsn: 'https://public@o1.ingest.us.sentry.io/1',
    isDevelopment: false,
  });
  assert.equal(errorMonitor.getStatus().configured, true);
  assert.equal(errorMonitor.getStatus().mode, 'sentry-active');

  errorMonitor.configure({dsn: null, isDevelopment: false});
  assert.equal(errorMonitor.getStatus().mode, 'local-noop');
});
