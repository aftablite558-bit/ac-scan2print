import assert from 'node:assert/strict';
import test from 'node:test';
import {parseAppEnv} from '../src/lib/env.ts';
import {buildFirebaseClientOptions} from '../src/lib/firebase.ts';

test('buildFirebaseClientOptions returns null when required Firebase Web keys are missing', () => {
  const env = parseAppEnv({
    VITE_FIREBASE_STORAGE_BUCKET:
      'aman-computer-scan2print.firebasestorage.app',
  });
  assert.equal(buildFirebaseClientOptions(env), null);
});

test('buildFirebaseClientOptions constructs valid FirebaseOptions including optional measurementId', () => {
  const env = parseAppEnv({
    VITE_FIREBASE_API_KEY: 'AIzaSyExamplePublicKey',
    VITE_FIREBASE_AUTH_DOMAIN: 'aman-computer-scan2print.firebaseapp.com',
    VITE_FIREBASE_PROJECT_ID: 'aman-computer-scan2print',
    VITE_FIREBASE_STORAGE_BUCKET:
      'aman-computer-scan2print.firebasestorage.app',
    VITE_FIREBASE_MESSAGING_SENDER_ID: '133728196415',
    VITE_FIREBASE_APP_ID: '1:133728196415:web:7adf4fa8ff69ba8fe0a58a',
    VITE_FIREBASE_MEASUREMENT_ID: 'G-TC20TBJX35',
  });

  assert.deepEqual(buildFirebaseClientOptions(env), {
    apiKey: 'AIzaSyExamplePublicKey',
    authDomain: 'aman-computer-scan2print.firebaseapp.com',
    projectId: 'aman-computer-scan2print',
    appId: '1:133728196415:web:7adf4fa8ff69ba8fe0a58a',
    storageBucket: 'aman-computer-scan2print.firebasestorage.app',
    messagingSenderId: '133728196415',
    measurementId: 'G-TC20TBJX35',
  });
});
