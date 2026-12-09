import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App';
import {getValidatedAppEnv} from './lib/env';
import {initializeFirebaseFoundation} from './lib/firebase';
import {errorMonitor} from './lib/monitoring';
import './index.css';

const validatedEnv = getValidatedAppEnv();

errorMonitor.configure({
  dsn: validatedEnv.errorMonitoringDsn,
  isDevelopment: validatedEnv.appEnv === 'development',
  environment: validatedEnv.appEnv,
});

void initializeFirebaseFoundation(validatedEnv);

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root mount element "#root" was not found.');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
