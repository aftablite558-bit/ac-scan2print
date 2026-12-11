import {
  getApp,
  getApps,
  initializeApp,
  type FirebaseApp,
  type FirebaseOptions,
} from 'firebase/app';
import {
  getAnalytics,
  isSupported as isAnalyticsSupported,
  type Analytics,
} from 'firebase/analytics';
import {
  getAuth,
  onIdTokenChanged,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import type {ValidatedAppEnv} from './env';

export interface FirebaseFoundationStatus {
  initialized: boolean;
  app: FirebaseApp | null;
  analyticsEnabled: boolean;
  projectId: string | null;
}

export function buildFirebaseClientOptions(
  env: ValidatedAppEnv,
): FirebaseOptions | null {
  if (
    !env.firebaseApiKey ||
    !env.firebaseAuthDomain ||
    !env.firebaseProjectId ||
    !env.firebaseAppId
  ) {
    return null;
  }

  const options: FirebaseOptions = {
    apiKey: env.firebaseApiKey,
    authDomain: env.firebaseAuthDomain,
    projectId: env.firebaseProjectId,
    appId: env.firebaseAppId,
  };

  if (env.firebaseStorageBucket) {
    options.storageBucket = env.firebaseStorageBucket;
  }
  if (env.firebaseMessagingSenderId) {
    options.messagingSenderId = env.firebaseMessagingSenderId;
  }
  if (env.firebaseMeasurementId) {
    options.measurementId = env.firebaseMeasurementId;
  }

  return options;
}

let cachedAnalytics: Analytics | null = null;
let cachedAuth: Auth | null = null;

export function getOrInitializeFirebaseApp(
  env: ValidatedAppEnv,
): FirebaseApp | null {
  const options = buildFirebaseClientOptions(env);
  if (!options) {
    return null;
  }
  return getApps().length > 0 ? getApp() : initializeApp(options);
}

export function getFirebaseAuthClient(env: ValidatedAppEnv): Auth | null {
  if (cachedAuth) {
    return cachedAuth;
  }
  const app = getOrInitializeFirebaseApp(env);
  if (!app) {
    return null;
  }
  cachedAuth = getAuth(app);
  return cachedAuth;
}

export async function signInSuperAdminWithPassword(
  auth: Auth,
  email: string,
  password: string,
): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signOutFirebaseClient(auth: Auth): Promise<void> {
  await signOut(auth);
}

export function subscribeToFirebaseIdToken(
  auth: Auth,
  listener: (user: User | null) => void,
): () => void {
  return onIdTokenChanged(auth, listener);
}

export async function initializeFirebaseFoundation(
  env: ValidatedAppEnv,
): Promise<FirebaseFoundationStatus> {
  const options = buildFirebaseClientOptions(env);
  if (!options) {
    return {
      initialized: false,
      app: null,
      analyticsEnabled: false,
      projectId: null,
    };
  }

  const app = getApps().length > 0 ? getApp() : initializeApp(options);
  let analyticsEnabled = false;

  if (typeof window !== 'undefined' && options.measurementId) {
    try {
      const supported = await isAnalyticsSupported();
      if (supported) {
        cachedAnalytics ??= getAnalytics(app);
        analyticsEnabled = true;
      }
    } catch {
      analyticsEnabled = false;
    }
  }

  return {
    initialized: true,
    app,
    analyticsEnabled,
    projectId: options.projectId ?? null,
  };
}

export function getFirebaseAnalyticsInstance(): Analytics | null {
  return cachedAnalytics;
}
