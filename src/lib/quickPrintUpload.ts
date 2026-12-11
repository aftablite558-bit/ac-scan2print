/**
 * AC Scan2Print — Decrypted Document HTTPS Upload & Server Validation Client (Phase 04)
 * Guarantees:
 * - NEVER accepts or transmits a PDF password to any API, query string, or storage.
 * - Verifies uploaded PDF bytes contain zero /Encrypt metadata prior to HTTPS upload.
 * - Transfers ONLY decrypted bytes to short-lived private Supabase Storage signed URL.
 * - Triggers server-side magic-byte / size / page validation (`NOT_SCANNED` AV policy).
 */

import {
  assertBytesReadyForPrivateStorageUpload,
  type PreparedPdfResult,
} from './pdfProcessor';

export interface CreateDraftUploadResponse {
  orderId: string;
  orderRef: string;
  draftSessionToken: string;
  documentId: string;
  storageBucket: 'print-uploads-raw';
  storageObjectKey: string;
  signedUploadUrl: string;
  expiresInSeconds: number;
  draftExpiresAt: string;
}

export interface ValidateDocumentResponse {
  valid: boolean;
  malwareScanEngineConfigured: boolean;
  malwareScanRequired: boolean;
  malwareScanPolicy: 'NOT_SCANNED' | 'CLEAN' | 'INFECTED';
  document: {
    id: string;
    page_count: number;
    byte_size: number;
    processing_status: string;
    malware_scan_status: string;
  };
}

export async function transferDecryptedPdfOverHttps(input: {
  prepared: Pick<
    PreparedPdfResult,
    'fileName' | 'mimeType' | 'decryptedBytes' | 'byteSize'
  >;
  functionsBaseUrl: string;
  anonKey: string;
  turnstileToken?: string;
  draftSessionToken?: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  draft: CreateDraftUploadResponse;
  validation: ValidateDocumentResponse;
}> {
  // Hard invariant: never allow raw encrypted PDF bytes over the wire
  assertBytesReadyForPrivateStorageUpload(input.prepared.decryptedBytes);

  const fetchFn = input.fetchImpl ?? fetch;
  const baseUrl = input.functionsBaseUrl.replace(/\/+$/, '');
  const commonHeaders: Record<string, string> = {
    'Content-Type': 'application/json',
    apikey: input.anonKey,
    Authorization: `Bearer ${input.anonKey}`,
  };

  // 1. Create draft upload intent (NO password field exists anywhere in payload)
  const draftRes = await fetchFn(`${baseUrl}/create-draft-upload`, {
    method: 'POST',
    headers: commonHeaders,
    body: JSON.stringify({
      turnstileToken: input.turnstileToken,
      draftSessionToken: input.draftSessionToken,
      fileName: input.prepared.fileName,
      declaredMimeType: input.prepared.mimeType,
      declaredByteSize: input.prepared.decryptedBytes.byteLength,
    }),
  });

  if (!draftRes.ok) {
    throw new Error(`Draft upload initialization failed (${draftRes.status}).`);
  }

  const draft = (await draftRes.json()) as CreateDraftUploadResponse;

  // 2. Upload ONLY the decrypted PDF bytes over HTTPS to private Supabase Storage
  const uploadBody = new Blob([new Uint8Array(input.prepared.decryptedBytes)], {
    type: 'application/pdf',
  });
  const putRes = await fetchFn(draft.signedUploadUrl, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/pdf',
    },
    body: uploadBody,
  });

  if (!putRes.ok) {
    throw new Error(
      `Encrypted-stripped HTTPS upload failed (${putRes.status}).`,
    );
  }

  // 3. Server validates the decrypted PDF (magic bytes, no /Encrypt, page count, limits)
  const validateRes = await fetchFn(`${baseUrl}/validate-uploaded-document`, {
    method: 'POST',
    headers: commonHeaders,
    body: JSON.stringify({
      draftSessionToken: draft.draftSessionToken,
      documentId: draft.documentId,
    }),
  });

  if (!validateRes.ok) {
    throw new Error(
      `Server document validation rejected file (${validateRes.status}).`,
    );
  }

  const validation = (await validateRes.json()) as ValidateDocumentResponse;
  return {draft, validation};
}
