import {createContext, useContext} from 'react';
import type {
  AdminAuthStatus,
  AdminLogoutState,
  VerifiedAdminSession,
} from './adminAuthLogic';

export interface AdminAuthContextValue {
  status: AdminAuthStatus;
  session: VerifiedAdminSession | null;
  errorCode: string | null;
  errorMessage: string | null;
  logoutState: AdminLogoutState;
  logoutNotice: string | null;
  remainingSeconds: number;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  signOutLocallyOnly: () => Promise<void>;
  clearNotices: () => void;
}

export const AdminAuthContext = createContext<AdminAuthContextValue | null>(
  null,
);

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider.');
  }
  return ctx;
}
