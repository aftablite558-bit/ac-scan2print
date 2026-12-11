import {Navigate, Outlet, useLocation} from 'react-router-dom';
import {ShieldCheck} from 'lucide-react';
import {useAdminAuth} from '../../lib/useAdminAuth';
import {resolveAdminGuardDecision} from '../../lib/adminAuthLogic';

export function AdminAuthGuard() {
  const {status} = useAdminAuth();
  const location = useLocation();
  const decision = resolveAdminGuardDecision(status);

  if (decision.showLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-[#06101d] px-6">
        <div
          role="status"
          aria-live="polite"
          className="glass-smoked flex items-center gap-3 rounded-[var(--radius-panel)] px-6 py-4 text-sm font-semibold text-[#f7fcff]"
        >
          <ShieldCheck
            className="h-5 w-5 shrink-0 text-[#57f1ff]"
            aria-hidden="true"
          />
          <span>Verifying Super Admin session…</span>
        </div>
      </div>
    );
  }

  if (decision.redirectToLogin || !decision.allow) {
    return (
      <Navigate
        to="/admin/login"
        replace
        state={{from: `${location.pathname}${location.search}`}}
      />
    );
  }

  return <Outlet />;
}
