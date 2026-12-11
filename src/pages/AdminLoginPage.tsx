import {useEffect, useId, useState, type FormEvent} from 'react';
import {Navigate, useLocation} from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import {GlassButton} from '../components/ui/GlassButton';
import {GlassSurface} from '../components/ui/GlassSurface';
import {useAdminAuth} from '../lib/useAdminAuth';
import {sanitizeAdminRedirectTarget} from '../lib/adminAuthLogic';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AdminLoginPage() {
  const {
    status,
    errorCode,
    errorMessage,
    logoutState,
    logoutNotice,
    signIn,
    clearNotices,
  } = useAdminAuth();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const emailId = useId();
  const passwordId = useId();
  const alertId = useId();

  useEffect(() => {
    document.title = 'Super Admin Sign In — AC Scan2Print';
  }, []);

  const rawFrom =
    typeof location.state === 'object' &&
    location.state !== null &&
    'from' in location.state
      ? (location.state as {from?: unknown}).from
      : undefined;
  const redirectTarget = sanitizeAdminRedirectTarget(rawFrom);

  if (status === 'authorized') {
    return <Navigate to={redirectTarget} replace />;
  }

  const activeAlert = validationError ?? errorMessage;
  const showSuccessNotice =
    !activeAlert && logoutState === 'logged_out_confirmed' && logoutNotice;
  const isConfigBlocked = status === 'config_error';

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);
    clearNotices();

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !EMAIL_PATTERN.test(trimmedEmail)) {
      setValidationError('Enter a valid Super Admin email address.');
      return;
    }
    if (!password) {
      setValidationError('Enter your Super Admin password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(trimmedEmail, password);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-[440px] flex-col py-6 sm:py-12">
      <GlassSurface
        as="section"
        variant="smoked"
        aria-labelledby="admin-login-heading"
        className="p-6 sm:p-8"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#57f1ff]/45 bg-[#0a2340] text-[#57f1ff]">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs font-semibold text-[#8cf5ff]">
              AC Scan2Print · Aman Computer
            </p>
            <h1
              id="admin-login-heading"
              className="text-2xl font-extrabold tracking-tight text-[#f7fcff]"
            >
              Super Admin Sign In
            </h1>
          </div>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-[#b9d0e2]">
          Authorized Super Admin access only. Staff accounts are disabled.
        </p>

        {activeAlert ? (
          <div
            id={alertId}
            role="alert"
            className={`mt-5 flex items-start gap-3 rounded-[var(--radius-control)] border px-4 py-3 text-sm ${
              errorCode === 'LOCAL_ONLY_SIGN_OUT'
                ? 'border-[#ffbe55]/50 bg-[#ffbe55]/12 text-[#ffd996]'
                : 'border-[#ff647c]/55 bg-[#ff647c]/14 text-[#ffb8c3]'
            }`}
          >
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{activeAlert}</span>
          </div>
        ) : null}

        {showSuccessNotice ? (
          <div
            role="status"
            className="mt-5 flex items-start gap-3 rounded-[var(--radius-control)] border border-[#36d69a]/45 bg-[#36d69a]/12 px-4 py-3 text-sm text-[#7ef2c5]"
          >
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{logoutNotice}</span>
          </div>
        ) : null}

        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="mt-6 flex flex-col gap-5"
          aria-describedby={activeAlert ? alertId : undefined}
        >
          <div className="flex flex-col gap-2">
            <label
              htmlFor={emailId}
              className="text-sm font-semibold text-[#f7fcff]"
            >
              Email Address
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              required
              disabled={submitting || isConfigBlocked}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (validationError) setValidationError(null);
              }}
              placeholder="owner@amancomputer.in"
              className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#dcf7ff]/25 bg-[#06101d]/80 px-3.5 py-2.5 text-sm text-[#f7fcff] placeholder-[#b9d0e2]/55 transition-colors focus:border-[#57f1ff] disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>

          <div className="flex flex-col gap-2">
            <label
              htmlFor={passwordId}
              className="text-sm font-semibold text-[#f7fcff]"
            >
              Password
            </label>
            <div className="relative flex items-center">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                required
                disabled={submitting || isConfigBlocked}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (validationError) setValidationError(null);
                }}
                placeholder="Enter Super Admin password"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#dcf7ff]/25 bg-[#06101d]/80 py-2.5 pr-12 pl-3.5 text-sm text-[#f7fcff] placeholder-[#b9d0e2]/55 transition-colors focus:border-[#57f1ff] disabled:cursor-not-allowed disabled:opacity-60"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                aria-pressed={showPassword}
                disabled={submitting || isConfigBlocked}
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-0 inline-flex h-11 w-11 items-center justify-center rounded-r-[var(--radius-control)] text-[#b9d0e2] transition-colors hover:text-[#f7fcff] disabled:opacity-50"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          <GlassButton
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={isConfigBlocked}
            className="mt-1 w-full whitespace-nowrap"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>{submitting ? 'Verifying Session…' : 'Sign In'}</span>
          </GlassButton>
        </form>

        <div className="mt-6 border-t border-[#dcf7ff]/15 pt-4 text-xs leading-relaxed text-[#b9d0e2]">
          <p>
            Sessions automatically expire 8 hours after sign-in and require
            server-side verification before loading shop controls.
          </p>
        </div>
      </GlassSurface>
    </div>
  );
}
