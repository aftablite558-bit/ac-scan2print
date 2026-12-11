/**
 * Browser-only PDF.js runtime binding using Vite static asset worker URL.
 * Kept isolated from pdfProcessor.ts so pure logic runs identically in Node tests.
 */
import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs';
import pdfWorkerUrl from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type {PdfJsModuleLike} from './pdfProcessor';

let workerConfigured = false;

export function getBrowserPdfJs(): PdfJsModuleLike {
  if (!workerConfigured && typeof window !== 'undefined') {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
    workerConfigured = true;
  }
  return pdfjsLib as unknown as PdfJsModuleLike;
}
