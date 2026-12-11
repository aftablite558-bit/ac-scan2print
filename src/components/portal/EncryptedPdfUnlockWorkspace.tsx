import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileCheck2,
  FileLock2,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {getBrowserPdfJs} from '../../lib/pdfBrowserWorker';
import {
  bytesContainPdfEncryptDictionary,
  inspectAndPreparePdfInBrowser,
  PdfProcessingError,
  renderUnlockedPdfPageToCanvas,
  type LockedPdfSession,
  type PreparedPdfResult,
} from '../../lib/pdfProcessor';
import {GlassButton} from '../ui/GlassButton';
import {GlassSurface} from '../ui/GlassSurface';
import {StatusBadge} from '../ui/StatusBadge';

type WorkspacePhase =
  | {state: 'idle'}
  | {state: 'loading'; fileName: string}
  | {
      state: 'needs-password';
      session: LockedPdfSession;
      errorMessage: string | null;
      submitting: boolean;
    }
  | {
      state: 'ready';
      prepared: PreparedPdfResult;
      currentPage: number;
    }
  | {state: 'error'; message: string};

export function EncryptedPdfUnlockWorkspace() {
  const [phase, setPhase] = useState<WorkspacePhase>({state: 'idle'});
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const activeSessionRef = useRef<LockedPdfSession | null>(null);
  const activePreparedRef = useRef<PreparedPdfResult | null>(null);

  const releaseActiveResources = async () => {
    if (activeSessionRef.current) {
      activeSessionRef.current.dispose();
      activeSessionRef.current = null;
    }
    if (activePreparedRef.current) {
      await activePreparedRef.current.dispose();
      activePreparedRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      void releaseActiveResources();
    };
  }, []);

  useEffect(() => {
    if (phase.state !== 'ready' || !canvasRef.current) {
      return;
    }
    let cancelled = false;
    void renderUnlockedPdfPageToCanvas(
      phase.prepared,
      phase.currentPage,
      canvasRef.current,
      1.25,
    ).catch(() => {
      if (!cancelled) {
        setPhase({
          state: 'error',
          message: 'Unable to render decrypted PDF preview in browser.',
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [phase]);

  const handleReset = async () => {
    setPasswordInput('');
    setShowPassword(false);
    await releaseActiveResources();
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setPhase({state: 'idle'});
  };

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setPasswordInput('');
    setShowPassword(false);
    await releaseActiveResources();
    setPhase({state: 'loading', fileName: file.name});

    try {
      const arrayBuffer = await file.arrayBuffer();
      const rawBytes = new Uint8Array(arrayBuffer);
      const outcome = await inspectAndPreparePdfInBrowser({
        fileName: file.name,
        rawBytes,
        pdfjs: getBrowserPdfJs(),
      });

      // Clear caller copy immediately
      rawBytes.fill(0);

      if (outcome.status === 'NEEDS_PASSWORD') {
        activeSessionRef.current = outcome.session;
        setPhase({
          state: 'needs-password',
          session: outcome.session,
          errorMessage: null,
          submitting: false,
        });
        return;
      }

      activePreparedRef.current = outcome.prepared;
      setPhase({
        state: 'ready',
        prepared: outcome.prepared,
        currentPage: 1,
      });
    } catch (err) {
      const message =
        err instanceof PdfProcessingError
          ? err.message
          : 'Could not read this PDF file. Please select a valid PDF up to 15 MB.';
      setPhase({state: 'error', message});
    }
  };

  const handlePasswordSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (phase.state !== 'needs-password' || phase.submitting) {
      return;
    }

    const activeSession = phase.session;
    const enteredPassword = passwordInput;

    setPhase({
      state: 'needs-password',
      session: activeSession,
      errorMessage: null,
      submitting: true,
    });

    const unlockResult =
      await activeSession.unlockWithPassword(enteredPassword);

    if (unlockResult.status === 'UNLOCKED') {
      // Clear password string from React state immediately after unlock
      setPasswordInput('');
      setShowPassword(false);
      activeSessionRef.current = null;
      activePreparedRef.current = unlockResult.prepared;
      setPhase({
        state: 'ready',
        prepared: unlockResult.prepared,
        currentPage: 1,
      });
      return;
    }

    if (unlockResult.status === 'INCORRECT_PASSWORD') {
      setPhase({
        state: 'needs-password',
        session: activeSession,
        errorMessage: unlockResult.message,
        submitting: false,
      });
      return;
    }

    activeSession.dispose();
    activeSessionRef.current = null;
    setPasswordInput('');
    setPhase({
      state: 'error',
      message: unlockResult.message,
    });
  };

  const hasEncryptionInOutput =
    phase.state === 'ready' &&
    bytesContainPdfEncryptDictionary(phase.prepared.decryptedBytes);

  return (
    <GlassSurface
      as="section"
      variant="frosted"
      className="p-6 sm:p-8"
      aria-labelledby="pdf-prepare-heading"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="pdf-prepare-heading"
            className="text-[length:var(--type-card)] font-bold text-[#f7fcff]"
          >
            PDF Document Check &amp; Browser Unlock
          </h2>
          <p className="mt-1 text-sm text-[#b9d0e2]">
            Protected PDFs are unlocked locally in your browser before transfer.
            Your password never leaves this device.
          </p>
        </div>
        <StatusBadge
          tone={phase.state === 'ready' ? 'success' : 'cyan'}
          label={
            phase.state === 'ready'
              ? 'Print-Ready PDF'
              : phase.state === 'needs-password'
                ? 'Password Required'
                : 'Client-Side Check'
          }
        />
      </div>

      <div className="mt-5">
        <label
          htmlFor="pdf-file-input"
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-[var(--radius-card)] border border-dashed border-[#57f1ff]/45 bg-[#06101d]/60 px-5 py-6 text-center transition-colors hover:border-[#57f1ff] hover:bg-[#0a2340]/55"
        >
          <UploadCloud className="h-7 w-7 text-[#57f1ff]" aria-hidden="true" />
          <span className="text-sm font-semibold text-[#f7fcff]">
            Select PDF to check &amp; preview (max 15 MB, up to 100 pages)
          </span>
          <span className="text-xs text-[#b9d0e2]">
            Unencrypted PDFs preview immediately. Password-protected PDFs unlock
            in browser memory first.
          </span>
          <input
            ref={fileInputRef}
            id="pdf-file-input"
            type="file"
            accept="application/pdf,.pdf"
            onChange={(e) => {
              void handleFileChange(e);
            }}
            className="sr-only"
          />
        </label>
      </div>

      {phase.state === 'loading' ? (
        <div
          className="mt-5 rounded-[var(--radius-control)] border border-[#dcf7ff]/20 bg-[#06101d]/70 p-4 text-sm text-[#b9d0e2]"
          role="status"
          aria-live="polite"
        >
          Checking{' '}
          <span className="font-semibold text-[#f7fcff]">{phase.fileName}</span>{' '}
          in browser memory…
        </div>
      ) : null}

      {phase.state === 'error' ? (
        <div
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[#ff647c]/50 bg-[#ff647c]/12 p-4 text-sm text-[#ffd5dc]"
          role="alert"
        >
          <span>{phase.message}</span>
          <GlassButton
            variant="ghost"
            onClick={() => {
              void handleReset();
            }}
          >
            Try another file
          </GlassButton>
        </div>
      ) : null}

      {phase.state === 'needs-password' ? (
        <form
          onSubmit={(e) => {
            void handlePasswordSubmit(e);
          }}
          className="mt-5 rounded-[var(--radius-card)] border border-[#ffbe55]/45 bg-[#06101d]/80 p-5"
        >
          <div className="flex items-start gap-3">
            <FileLock2
              className="mt-0.5 h-5 w-5 shrink-0 text-[#ffbe55]"
              aria-hidden="true"
            />
            <div>
              <h3 className="text-base font-bold text-[#f7fcff]">
                Unlock Protected PDF
              </h3>
              <p className="mt-1 text-sm text-[#b9d0e2]">
                <span className="font-semibold text-[#f7fcff]">
                  {phase.session.fileName}
                </span>{' '}
                is password protected. Enter its password once to decrypt it in
                your browser for preview and printing.
              </p>
            </div>
          </div>

          <div className="mt-4">
            <label
              htmlFor="pdf-password-input"
              className="block text-xs font-semibold text-[#b9d0e2]"
            >
              PDF Password
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="pdf-password-input"
                type={showPassword ? 'text' : 'password'}
                autoComplete="off"
                spellCheck={false}
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter document password"
                className="min-h-[44px] flex-1 rounded-[var(--radius-control)] border border-[#dcf7ff]/30 bg-[#07172a] px-3.5 text-sm text-[#f7fcff] placeholder:text-[#b9d0e2]/50"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
                className="glass-crystal flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-control)] text-[#b9d0e2] hover:text-[#f7fcff]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {phase.errorMessage ? (
            <p
              className="mt-3 text-sm font-medium text-[#ff95a6]"
              role="alert"
              aria-live="polite"
            >
              {phase.errorMessage}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <GlassButton
              type="submit"
              variant="primary"
              disabled={phase.submitting}
            >
              {phase.submitting ? 'Decrypting PDF…' : 'Unlock & Prepare PDF'}
            </GlassButton>
            <GlassButton
              variant="ghost"
              onClick={() => {
                void handleReset();
              }}
            >
              Cancel
            </GlassButton>
          </div>
        </form>
      ) : null}

      {phase.state === 'ready' ? (
        <div className="mt-5 flex flex-col gap-4 rounded-[var(--radius-card)] border border-[#36d69a]/40 bg-[#06101d]/75 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <FileCheck2
                className="h-5 w-5 shrink-0 text-[#36d69a]"
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-bold text-[#f7fcff]">
                  {phase.prepared.fileName}
                </p>
                <p className="text-xs text-[#b9d0e2]">
                  {phase.prepared.wasEncrypted
                    ? 'Decrypted in browser • Original encrypted buffer cleared'
                    : 'Unencrypted PDF verified locally'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                void handleReset();
              }}
              aria-label="Remove loaded document"
              className="glass-crystal inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-control)] px-3 text-xs font-semibold text-[#b9d0e2] hover:text-[#ff95a6]"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Remove
            </button>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-[var(--radius-control)] border border-[#dcf7ff]/15 bg-[#07172a]/80 p-3">
              <dt className="text-[#b9d0e2]">Detected Pages</dt>
              <dd
                data-testid="decrypted-page-count"
                className="mt-1 font-mono text-base font-bold text-[#f7fcff] tabular-nums"
              >
                {phase.prepared.pageCount}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-[#dcf7ff]/15 bg-[#07172a]/80 p-3">
              <dt className="text-[#b9d0e2]">Upload Payload</dt>
              <dd className="mt-1 font-mono text-base font-bold text-[#f7fcff] tabular-nums">
                {(phase.prepared.byteSize / 1024).toFixed(1)} KB
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-[#dcf7ff]/15 bg-[#07172a]/80 p-3">
              <dt className="text-[#b9d0e2]">Transfer State</dt>
              <dd
                data-testid="transfer-encryption-state"
                className="mt-1 font-mono text-sm font-bold text-[#36d69a]"
              >
                {hasEncryptionInOutput ? 'Encrypted' : 'Unencrypted'}
              </dd>
            </div>
            <div className="rounded-[var(--radius-control)] border border-[#dcf7ff]/15 bg-[#07172a]/80 p-3">
              <dt className="text-[#b9d0e2]">Duplex Sheets (1 copy)</dt>
              <dd className="mt-1 font-mono text-base font-bold text-[#57f1ff] tabular-nums">
                {Math.ceil(phase.prepared.pageCount / 2)}
              </dd>
            </div>
          </dl>

          <div className="flex flex-col items-center gap-3 rounded-[var(--radius-control)] border border-[#dcf7ff]/15 bg-[#07172a]/90 p-4">
            <canvas
              ref={canvasRef}
              data-testid="pdf-preview-canvas"
              aria-label={`Decrypted PDF preview page ${phase.currentPage} of ${phase.prepared.pageCount}`}
              className="max-h-[420px] max-w-full rounded-lg bg-white shadow-md"
            />
            {phase.prepared.pageCount > 1 ? (
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Previous page"
                  disabled={phase.currentPage <= 1}
                  onClick={() =>
                    setPhase((prev) =>
                      prev.state === 'ready'
                        ? {
                            ...prev,
                            currentPage: Math.max(1, prev.currentPage - 1),
                          }
                        : prev,
                    )
                  }
                  className="glass-crystal flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-control)] text-[#f7fcff] disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="font-mono text-xs text-[#b9d0e2] tabular-nums">
                  Page {phase.currentPage} / {phase.prepared.pageCount}
                </span>
                <button
                  type="button"
                  aria-label="Next page"
                  disabled={phase.currentPage >= phase.prepared.pageCount}
                  onClick={() =>
                    setPhase((prev) =>
                      prev.state === 'ready'
                        ? {
                            ...prev,
                            currentPage: Math.min(
                              prev.prepared.pageCount,
                              prev.currentPage + 1,
                            ),
                          }
                        : prev,
                    )
                  }
                  className="glass-crystal flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-control)] text-[#f7fcff] disabled:opacity-40"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </GlassSurface>
  );
}
