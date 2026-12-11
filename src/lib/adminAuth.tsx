import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {type Auth, type User} from 'firebase/auth';
import {getValidatedAppEnv} from './env';
import {
  getFirebaseAuthClient,
  signInSuperAdminWithPassword,
  signOutFirebaseClient,
  subscribeToFirebaseIdToken,
} from './firebase';
import {
  ADMIN_MAX_SESSION_SECONDS,
  computeSameSecondRolloverDelayMs,
  decodeJwtAuthTimeSeconds,
  evaluateAdminSessionTiming,
  executeAdminLogout,
  executeLocalOnlyAdminSignOut,
  verifyAdminSessionWithBackend,
  type AdminAuthStatus,
  type AdminLogoutState,
  type VerifiedAdminSession,
} from './adminAuthLogic';
import {AdminAuthContext, type AdminAuthContextValue} from './useAdminAuth';

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as {code?: unknown}).code)
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Invalid Super Admin email or password.';
    case 'auth/too-many-requests':
      return 'Too many failed sign-in attempts. Please wait briefly before trying again.';
    case 'auth/user-disabled':
      return 'This account has been disabled in Firebase Authentication.';
    case 'auth/network-request-failed':
      return 'Network request failed while contacting authentication servers.';
    default:
      return 'Authentication failed. Verify your Super Admin credentials and try again.';
  }
}

export function AdminAuthProvider({children}: {children: ReactNode}) {
  const env = useMemo(() => getValidatedAppEnv(), []);
  const authClient = useMemo<Auth | null>(
    () => getFirebaseAuthClient(env),
    [env],
  );

  const [status, setStatus] = useState<AdminAuthStatus>(() =>
    authClient ? 'loading' : 'config_error',
  );
  const [session, setSession] = useState<VerifiedAdminSession | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(() =>
    authClient ? null : 'MISSING_FIREBASE_CONFIG',
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    authClient
      ? null
      : 'Firebase client configuration is incomplete. Check VITE_FIREBASE_* settings.',
  );
  const [logoutState, setLogoutState] = useState<AdminLogoutState>('idle');
  const [logoutNotice, setLogoutNotice] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    ADMIN_MAX_SESSION_SECONDS,
  );

  const currentUserRef = useRef<User | null>(null);
  const interactiveSignInPendingRef = useRef(false);
  const lastRevokedEpochSecRef = useRef<number | null>(null);
  const requestEpochRef = useRef(0);

  const signOutLocal = useCallback(async () => {
    if (authClient) {
      await signOutFirebaseClient(authClient);
    }
  }, [authClient]);

  const verifyUserSession = useCallback(
    async (
      user: User,
      trigger: 'login' | 'resume',
      forceRefresh: boolean = false,
    ): Promise<boolean> => {
      const myEpoch = ++requestEpochRef.current;

      let idToken: string;
      try {
        idToken = await user.getIdToken(forceRefresh);
      } catch {
        if (myEpoch !== requestEpochRef.current) return false;
        await signOutLocal().catch(() => undefined);
        setSession(null);
        setStatus('unauthenticated');
        setErrorCode('TOKEN_FETCH_FAILED');
        setErrorMessage(
          'Could not obtain session token. Please sign in again.',
        );
        return false;
      }

      const authTimeSeconds = decodeJwtAuthTimeSeconds(idToken);
      if (authTimeSeconds !== null) {
        const localTiming = evaluateAdminSessionTiming(authTimeSeconds);
        if (!localTiming.valid) {
          if (myEpoch !== requestEpochRef.current) return false;
          await signOutLocal().catch(() => undefined);
          setSession(null);
          setStatus('expired');
          setErrorCode(
            localTiming.reason === 'FUTURE_AUTH_TIME'
              ? 'AUTH_TIME_IN_FUTURE'
              : 'SESSION_EXPIRED',
          );
          setErrorMessage(
            localTiming.reason === 'FUTURE_AUTH_TIME'
              ? 'Session timestamp is invalid. Please sign in again.'
              : 'Your 8-hour Super Admin session has expired. Please sign in again.',
          );
          return false;
        }
      }

      const outcome = await verifyAdminSessionWithBackend({
        idToken,
        trigger,
        supabaseUrl: env.supabaseUrl,
        supabaseAnonKey: env.supabaseAnonKey,
        signOutLocal,
      });

      if (myEpoch !== requestEpochRef.current) {
        return false;
      }

      if (outcome.status === 'authorized' && outcome.session) {
        const timing = evaluateAdminSessionTiming(
          outcome.session.authTimeSeconds,
        );
        setSession(outcome.session);
        setRemainingSeconds(timing.remainingSeconds);
        setStatus('authorized');
        setErrorCode(null);
        setErrorMessage(null);
        setLogoutState('idle');
        setLogoutNotice(null);
        return true;
      }

      setSession(null);
      setStatus(outcome.status);
      setErrorCode(outcome.errorCode);
      setErrorMessage(outcome.errorMessage);
      return false;
    },
    [env.supabaseAnonKey, env.supabaseUrl, signOutLocal],
  );

  // Subscribe to Firebase ID token lifecycle (mount / auto-refresh / sign-out)
  useEffect(() => {
    if (!authClient) {
      return;
    }

    const unsubscribe = subscribeToFirebaseIdToken(authClient, (user) => {
      currentUserRef.current = user;

      if (!user) {
        requestEpochRef.current += 1;
        setSession(null);
        setStatus((prev) => {
          if (
            prev === 'forbidden' ||
            prev === 'expired' ||
            prev === 'revoked'
          ) {
            return prev;
          }
          return 'unauthenticated';
        });
        return;
      }

      // If signIn() explicitly handles this login, do not fire duplicate 'resume' RPC
      if (interactiveSignInPendingRef.current) {
        return;
      }

      void verifyUserSession(user, 'resume');
    });

    return () => {
      unsubscribe();
    };
  }, [authClient, verifyUserSession]);

  // Client-side fixed 8-hour auth_time countdown & automatic hard expiry
  useEffect(() => {
    if (status !== 'authorized' || !session) {
      return;
    }

    const syncTiming = () => {
      const timing = evaluateAdminSessionTiming(session.authTimeSeconds);
      setRemainingSeconds(timing.remainingSeconds);
      if (!timing.valid) {
        requestEpochRef.current += 1;
        setSession(null);
        setStatus('expired');
        setErrorCode('SESSION_EXPIRED');
        setErrorMessage(
          'Your 8-hour Super Admin session has expired. Please sign in again.',
        );
        void signOutLocal().catch(() => undefined);
      }
    };

    syncTiming();
    const interval = window.setInterval(syncTiming, 1000);
    return () => window.clearInterval(interval);
  }, [session, signOutLocal, status]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      if (!authClient) {
        setStatus('config_error');
        setErrorCode('MISSING_FIREBASE_CONFIG');
        setErrorMessage(
          'Firebase client configuration is incomplete. Cannot sign in.',
        );
        return false;
      }

      setErrorCode(null);
      setErrorMessage(null);
      setLogoutNotice(null);
      setLogoutState('idle');

      // Prevent same-second post-logout auth_time collision in this browser tab
      const rolloverDelayMs = computeSameSecondRolloverDelayMs(
        lastRevokedEpochSecRef.current,
      );
      if (rolloverDelayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, rolloverDelayMs));
      }

      interactiveSignInPendingRef.current = true;
      try {
        const user = await signInSuperAdminWithPassword(
          authClient,
          email.trim(),
          password,
        );
        currentUserRef.current = user;
        return await verifyUserSession(user, 'login', true);
      } catch (err) {
        setSession(null);
        setStatus('unauthenticated');
        setErrorCode('FIREBASE_AUTH_FAILED');
        setErrorMessage(mapFirebaseAuthError(err));
        return false;
      } finally {
        interactiveSignInPendingRef.current = false;
      }
    },
    [authClient, verifyUserSession],
  );

  const signOut = useCallback(async () => {
    setLogoutState('signing_out');
    setLogoutNotice(null);

    const activeUser = currentUserRef.current;
    let idToken: string | null = null;
    if (activeUser) {
      try {
        idToken = await activeUser.getIdToken(false);
      } catch {
        idToken = null;
      }
    }

    const result = await executeAdminLogout({
      idToken,
      supabaseUrl: env.supabaseUrl,
      supabaseAnonKey: env.supabaseAnonKey,
      signOutLocal,
    });

    if (result.outcome === 'CONFIRMED_SERVER_REVOCATION') {
      if (result.tokensValidAfterEpochSec !== null) {
        lastRevokedEpochSecRef.current = result.tokensValidAfterEpochSec;
      }
      requestEpochRef.current += 1;
      setSession(null);
      setStatus('unauthenticated');
      setErrorCode(null);
      setErrorMessage(null);
      setLogoutState('logged_out_confirmed');
      setLogoutNotice(result.message);
      return;
    }

    if (result.outcome === 'ALREADY_EXPIRED_OR_REVOKED') {
      requestEpochRef.current += 1;
      setSession(null);
      setStatus('expired');
      setErrorCode('SESSION_EXPIRED');
      setErrorMessage(result.message);
      setLogoutState('logged_out_confirmed');
      setLogoutNotice(result.message);
      return;
    }

    // Server revocation failed: keep local session alive until user retries OR chooses Sign Out Locally Only
    setLogoutState('server_revocation_failed');
    setLogoutNotice(result.message);
  }, [env.supabaseAnonKey, env.supabaseUrl, signOutLocal]);

  const signOutLocallyOnly = useCallback(async () => {
    const result = await executeLocalOnlyAdminSignOut(signOutLocal);
    requestEpochRef.current += 1;
    setSession(null);
    setStatus('unauthenticated');
    setErrorCode('LOCAL_ONLY_SIGN_OUT');
    setErrorMessage(result.message);
    setLogoutState('logged_out_local_only');
    setLogoutNotice(result.message);
  }, [signOutLocal]);

  const clearNotices = useCallback(() => {
    setErrorCode(null);
    setErrorMessage(null);
    setLogoutNotice(null);
  }, []);

  const value = useMemo<AdminAuthContextValue>(
    () => ({
      status,
      session,
      errorCode,
      errorMessage,
      logoutState,
      logoutNotice,
      remainingSeconds,
      signIn,
      signOut,
      signOutLocallyOnly,
      clearNotices,
    }),
    [
      clearNotices,
      errorCode,
      errorMessage,
      logoutNotice,
      logoutState,
      remainingSeconds,
      session,
      signIn,
      signOut,
      signOutLocallyOnly,
      status,
    ],
  );

  return (
    <AdminAuthContext.Provider value={value}>
      {children}
    </AdminAuthContext.Provider>
  );
}
