-- ============================================================================
-- AC Scan2Print — Phase 04 Migration 0001: Extensions & Authoritative Enums
-- Authority: Architecture MD §8, §10, §12, §19.4; Phase 01 P1-DEC-07..09
-- Repeatable & non-destructive.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status') THEN
    CREATE TYPE public.order_status AS ENUM (
      'DRAFT',
      'VALIDATING',
      'READY_TO_SUBMIT',
      'QUOTED',
      'SUBMITTED',
      'QUEUED',
      'DISPATCHED',
      'PRINTING',
      'PRINT_COMPLETED',
      'DOCUMENTS_PURGING',
      'COMPLETED',
      'VALIDATION_FAILED',
      'ROUTING_BLOCKED',
      'BRIDGE_OFFLINE',
      'PRINTER_OFFLINE',
      'PRINT_FAILED',
      'PARTIALLY_PRINTED',
      'PRINT_OUTCOME_UNCERTAIN',
      'DELETION_PENDING',
      'DELETION_FAILED',
      'CANCELLED',
      'EXPIRED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'collection_status') THEN
    CREATE TYPE public.collection_status AS ENUM (
      'NOT_READY',
      'READY_FOR_COLLECTION',
      'COLLECTED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'print_job_status') THEN
    CREATE TYPE public.print_job_status AS ENUM (
      'CREATED',
      'READY',
      'QUEUED',
      'CLAIMED',
      'DISPATCHED_TO_BRIDGE',
      'SUBMITTED_TO_QZ',
      'PRINTING',
      'COMPLETED',
      'FAILED',
      'TIMED_OUT',
      'NEEDS_RECONCILIATION',
      'CANCELLED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deletion_status') THEN
    CREATE TYPE public.deletion_status AS ENUM (
      'NOT_READY',
      'PENDING',
      'IN_PROGRESS',
      'PURGED',
      'PARTIAL_FAILURE',
      'FAILED',
      'RETRY_SCHEDULED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'document_processing_status') THEN
    CREATE TYPE public.document_processing_status AS ENUM (
      'UPLOAD_INTENT',
      'UPLOADED',
      'VALIDATING',
      'VALID',
      'VALIDATION_FAILED',
      'PRINT_READY',
      'PURGED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'capability_support') THEN
    CREATE TYPE public.capability_support AS ENUM (
      'YES',
      'NO',
      'UNKNOWN'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'verification_signal_status') THEN
    CREATE TYPE public.verification_signal_status AS ENUM (
      'VERIFIED',
      'NOT_VERIFIED',
      'UNKNOWN',
      'NOT_SUPPORTED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'print_color_mode') THEN
    CREATE TYPE public.print_color_mode AS ENUM (
      'BW',
      'COLOUR'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'print_side_mode') THEN
    CREATE TYPE public.print_side_mode AS ENUM (
      'SINGLE',
      'DUPLEX'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'bridge_device_status') THEN
    CREATE TYPE public.bridge_device_status AS ENUM (
      'UNREGISTERED',
      'PAIRED_PENDING',
      'ONLINE',
      'DEGRADED',
      'OFFLINE',
      'REVOKED'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_severity') THEN
    CREATE TYPE public.notification_severity AS ENUM (
      'INFO',
      'WARNING',
      'CRITICAL'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'actor_type') THEN
    CREATE TYPE public.actor_type AS ENUM (
      'GUEST',
      'SUPER_ADMIN',
      'BRIDGE_DEVICE',
      'SYSTEM_WORKER'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'storage_object_kind') THEN
    CREATE TYPE public.storage_object_kind AS ENUM (
      'ORIGINAL_UPLOAD',
      'PRINT_READY',
      'PREVIEW',
      'THUMBNAIL',
      'TEMP_FRAGMENT',
      'BRIDGE_CACHE'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'deletion_outcome') THEN
    CREATE TYPE public.deletion_outcome AS ENUM (
      'PENDING',
      'DELETED',
      'ALREADY_ABSENT',
      'FAILED',
      'ESCALATED'
    );
  END IF;
END
$$;
