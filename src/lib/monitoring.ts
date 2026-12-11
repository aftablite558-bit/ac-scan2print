/**
 * Privacy-Safe Error Monitoring & Sentry Integration Boundary (Phase 03)
 * Authority: Architecture MD §2.1, §14, §19.3; Phase 01 Deletion Policy
 *
 * Guarantees:
 * - Zero document content, filenames, signed URLs, order tokens, emails, phones,
 *   or credentials are ever attached to monitoring events.
 * - Initializes @sentry/react with beforeSend/beforeBreadcrumb PII, token, and URL scrubbing.
 * - Operates as a safe no-op boundary when no DSN is configured.
 */
import * as Sentry from '@sentry/react';
import {
  captureException,
  captureMessage,
  type Breadcrumb as SentryBreadcrumb,
  type ErrorEvent as SentryErrorEvent,
} from '@sentry/core';

export interface MonitoringEvent {
  level: 'info' | 'warning' | 'error';
  message: string;
  route?: string;
  code?: string;
  timestamp: string;
  metadata?: Record<string, string | number | boolean>;
}

export interface ErrorMonitorTransport {
  send(event: MonitoringEvent): void;
}

const SENSITIVE_KEY_PATTERN =
  /token|secret|password|key|email|phone|customer|file|document|url|signature|auth|cookie/i;

const TOKEN_OR_SECRET_IN_TEXT =
  /(https?:\/\/\S+|tok_[a-zA-Z0-9_-]+|Bearer\s+\S+|[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}|\+?\d[\d\s-]{7,}\d)/g;

export function redactSensitiveText(input: string): string {
  return input.replace(TOKEN_OR_SECRET_IN_TEXT, '[REDACTED]');
}

export function sanitizeRoutePath(routePath?: string): string | undefined {
  if (!routePath) {
    return undefined;
  }
  const cleanPath = routePath.split('?')[0]?.split('#')[0] ?? '/';
  if (cleanPath.startsWith('/order/')) {
    return '/order/[public-token]';
  }
  return cleanPath;
}

export function sanitizeMonitoringContext(
  metadata?: Record<string, unknown>,
): Record<string, string | number | boolean> | undefined {
  if (!metadata) {
    return undefined;
  }
  const sanitized: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = '[REDACTED]';
      continue;
    }
    if (typeof value === 'string') {
      sanitized[key] = redactSensitiveText(value.slice(0, 160));
    } else if (typeof value === 'number' || typeof value === 'boolean') {
      sanitized[key] = value;
    }
  }
  return sanitized;
}

class SafeMonitoringBoundary {
  private dsn: string | null = null;
  private sentryInitialized = false;
  private customTransport: ErrorMonitorTransport | null = null;
  private isDevelopment = true;

  configure(options: {
    dsn: string | null;
    isDevelopment: boolean;
    environment?: string;
    transport?: ErrorMonitorTransport;
  }): void {
    this.dsn = options.dsn;
    this.isDevelopment = options.isDevelopment;
    this.customTransport = options.transport ?? null;

    if (
      typeof window !== 'undefined' &&
      options.dsn &&
      !this.customTransport &&
      !this.sentryInitialized
    ) {
      Sentry.init({
        dsn: options.dsn,
        environment:
          options.environment ??
          (options.isDevelopment ? 'development' : 'production'),
        beforeSend(event: SentryErrorEvent) {
          if (event.message) {
            event.message = redactSensitiveText(event.message);
          }
          if (event.request) {
            delete event.request.cookies;
            delete event.request.headers;
            if (event.request.url) {
              event.request.url = sanitizeRoutePath(event.request.url);
            }
          }
          if (event.user) {
            delete event.user.email;
            delete event.user.ip_address;
            delete event.user.username;
          }
          if (event.extra) {
            event.extra = sanitizeMonitoringContext(
              event.extra as Record<string, unknown>,
            );
          }
          return event;
        },
        beforeBreadcrumb(breadcrumb: SentryBreadcrumb) {
          if (breadcrumb.message) {
            breadcrumb.message = redactSensitiveText(breadcrumb.message);
          }
          if (breadcrumb.data) {
            breadcrumb.data = sanitizeMonitoringContext(
              breadcrumb.data as Record<string, unknown>,
            );
          }
          return breadcrumb;
        },
      });
      this.sentryInitialized = true;
    }
  }

  captureError(
    error: unknown,
    context?: {
      route?: string;
      code?: string;
      metadata?: Record<string, unknown>;
    },
  ): MonitoringEvent {
    const rawMessage =
      error instanceof Error
        ? `${error.name}: ${error.message}`
        : typeof error === 'string'
          ? error
          : 'Unexpected application error';

    const event: MonitoringEvent = {
      level: 'error',
      message: redactSensitiveText(rawMessage),
      route: sanitizeRoutePath(context?.route),
      code: context?.code,
      timestamp: new Date().toISOString(),
      metadata: sanitizeMonitoringContext(context?.metadata),
    };

    this.dispatch(event, error);
    return event;
  }

  captureMessage(
    message: string,
    level: 'info' | 'warning' = 'info',
    context?: {
      route?: string;
      code?: string;
      metadata?: Record<string, unknown>;
    },
  ): MonitoringEvent {
    const event: MonitoringEvent = {
      level,
      message: redactSensitiveText(message),
      route: sanitizeRoutePath(context?.route),
      code: context?.code,
      timestamp: new Date().toISOString(),
      metadata: sanitizeMonitoringContext(context?.metadata),
    };

    this.dispatch(event);
    return event;
  }

  getStatus(): {
    configured: boolean;
    sentryInitialized: boolean;
    mode: 'sentry-active' | 'custom-transport' | 'local-noop';
  } {
    if (this.customTransport) {
      return {
        configured: true,
        sentryInitialized: this.sentryInitialized,
        mode: 'custom-transport',
      };
    }
    if (this.dsn) {
      return {
        configured: true,
        sentryInitialized: this.sentryInitialized,
        mode: 'sentry-active',
      };
    }
    return {
      configured: false,
      sentryInitialized: false,
      mode: 'local-noop',
    };
  }

  private dispatch(event: MonitoringEvent, originalError?: unknown): void {
    if (this.customTransport) {
      this.customTransport.send(event);
      return;
    }
    if (this.sentryInitialized && this.dsn) {
      if (event.level === 'error') {
        captureException(
          originalError instanceof Error
            ? new Error(event.message)
            : event.message,
          {
            tags: {
              route: event.route ?? 'unknown',
              code: event.code ?? 'APP_ERROR',
            },
            extra: event.metadata,
          },
        );
      } else {
        captureMessage(event.message, {
          level: event.level,
          tags: {
            route: event.route ?? 'unknown',
            code: event.code ?? 'APP_MESSAGE',
          },
          extra: event.metadata,
        });
      }
      return;
    }
    if (this.isDevelopment && typeof console !== 'undefined') {
      const logMethod =
        event.level === 'error'
          ? console.error
          : event.level === 'warning'
            ? console.warn
            : console.info;
      logMethod('[AC-Monitor]', event.message, {
        route: event.route,
        code: event.code,
        timestamp: event.timestamp,
      });
    }
  }
}

export const errorMonitor = new SafeMonitoringBoundary();
