import {useState} from 'react';
import {Link, NavLink, Outlet, useLocation} from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Bell,
  Clock3,
  FileWarning,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  MonitorCheck,
  Printer,
  QrCode,
  ReceiptText,
  RefreshCw,
  Settings,
  Users,
  X,
} from 'lucide-react';
import {useAdminAuth} from '../lib/useAdminAuth';
import {formatRemainingSessionDuration} from '../lib/adminAuthLogic';
import {ADMIN_ROUTES} from '../routes/routeConfig';

const ADMIN_ICON_BY_ID: Record<string, typeof LayoutDashboard> = {
  'adm-dashboard': LayoutDashboard,
  'adm-orders': ReceiptText,
  'adm-customers': Users,
  'adm-files': FileWarning,
  'adm-printers': Printer,
  'adm-print-system': MonitorCheck,
  'adm-pricing': IndianRupee,
  'adm-qr-codes': QrCode,
  'adm-reports': BarChart3,
  'adm-notifications': Bell,
  'adm-settings': Settings,
};

export function AdminShell() {
  const [openSidebarPath, setOpenSidebarPath] = useState<string | null>(null);
  const location = useLocation();
  const {
    session,
    remainingSeconds,
    logoutState,
    logoutNotice,
    signOut,
    signOutLocallyOnly,
  } = useAdminAuth();

  const sidebarOpen = openSidebarPath === location.pathname;
  const setSidebarOpen = (open: boolean) => {
    setOpenSidebarPath(open ? location.pathname : null);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col gap-5 p-4">
      <Link
        to="/admin"
        className="flex items-center gap-3 rounded-xl px-2 py-1.5 text-[#f7fcff] no-underline"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#57f1ff]/45 bg-[#0a2340] text-[#57f1ff]">
          <Activity className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="flex flex-col">
          <span className="text-sm font-bold tracking-tight">
            AC Scan2Print
          </span>
          <span className="text-[11px] text-[#b9d0e2]">Admin Console</span>
        </span>
      </Link>

      <nav
        aria-label="Admin sidebar navigation"
        className="flex-1 overflow-y-auto"
      >
        <ul className="flex flex-col gap-1">
          {ADMIN_ROUTES.map((route) => {
            const Icon = ADMIN_ICON_BY_ID[route.id] ?? LayoutDashboard;
            return (
              <li key={route.id}>
                <NavLink
                  to={route.path}
                  end={route.path === '/admin'}
                  className={({isActive}) =>
                    `flex min-h-[44px] items-center gap-3 rounded-xl border px-3 py-2 text-sm font-medium transition-colors ${
                      isActive
                        ? 'border-[#57f1ff]/50 bg-[#19d9f2]/15 text-[#f7fcff]'
                        : 'border-transparent text-[#b9d0e2] hover:bg-white/5 hover:text-[#f7fcff]'
                    }`
                  }
                >
                  <Icon
                    className="h-4 w-4 shrink-0 text-[#57f1ff]"
                    aria-hidden="true"
                  />
                  <span className="truncate">{route.title}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-[#dcf7ff]/15 pt-3">
        <Link
          to="/"
          className="flex min-h-[44px] items-center justify-center rounded-xl border border-[#dcf7ff]/20 bg-white/4 px-3 text-xs font-semibold text-[#b9d0e2] hover:text-[#f7fcff]"
        >
          Back to Public Website
        </Link>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-[#06101d]">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <div className="mx-auto flex min-h-dvh max-w-[var(--container-admin-max)]">
        <aside
          aria-label="Desktop admin sidebar"
          className="glass-smoked hidden w-72 shrink-0 border-y-0 border-l-0 lg:block"
        >
          {sidebarContent}
        </aside>

        {sidebarOpen ? (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close admin sidebar overlay"
              onClick={() => setSidebarOpen(false)}
              className="fixed inset-0 bg-[#06101d]/75 backdrop-blur-sm"
            />
            <aside
              aria-label="Mobile admin sidebar"
              className="glass-smoked relative z-10 h-full w-72 max-w-[85vw]"
            >
              <div className="flex justify-end px-4 pt-3">
                <button
                  type="button"
                  aria-label="Close admin sidebar"
                  onClick={() => setSidebarOpen(false)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#dcf7ff]/25 text-[#f7fcff]"
                >
                  <X className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
              {sidebarContent}
            </aside>
          </div>
        ) : null}

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="glass-smoked sticky top-0 z-30 flex min-h-[64px] items-center justify-between gap-3 border-x-0 border-t-0 px-4 py-2.5 sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-expanded={sidebarOpen}
                aria-label="Open admin sidebar"
                onClick={() => setSidebarOpen(true)}
                className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#dcf7ff]/25 bg-white/5 text-[#f7fcff] lg:hidden"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
              <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
                <span className="font-semibold whitespace-nowrap text-[#8cf5ff]">
                  Super Admin
                </span>
                {session?.email ? (
                  <>
                    <span aria-hidden="true" className="text-[#b9d0e2]/55">
                      ·
                    </span>
                    <span className="truncate text-[#b9d0e2]">
                      {session.email}
                    </span>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden items-center gap-1.5 font-mono text-xs text-[#b9d0e2] tabular-nums sm:flex">
                <Clock3
                  className="h-3.5 w-3.5 shrink-0 text-[#57f1ff]"
                  aria-hidden="true"
                />
                <span>
                  {formatRemainingSessionDuration(remainingSeconds)} left
                </span>
              </div>

              <button
                type="button"
                disabled={logoutState === 'signing_out'}
                onClick={() => void signOut()}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-[#dcf7ff]/20 bg-white/5 px-3.5 text-xs font-semibold whitespace-nowrap text-[#f7fcff] transition-colors hover:border-[#57f1ff]/50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <LogOut
                  className="h-3.5 w-3.5 shrink-0 text-[#57f1ff]"
                  aria-hidden="true"
                />
                <span>
                  {logoutState === 'signing_out' ? 'Signing Out…' : 'Sign Out'}
                </span>
              </button>
            </div>
          </header>

          {logoutState === 'server_revocation_failed' && logoutNotice ? (
            <div
              role="alert"
              className="border-b border-[#ffbe55]/45 bg-[#ffbe55]/12 px-4 py-3 text-sm text-[#ffd996] sm:px-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{logoutNotice}</span>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void signOut()}
                    className="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border border-[#57f1ff]/60 bg-[#19d9f2]/20 px-3.5 text-xs font-semibold whitespace-nowrap text-[#f7fcff] hover:bg-[#19d9f2]/30"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Retry Server Sign Out</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void signOutLocallyOnly()}
                    className="inline-flex min-h-[44px] cursor-pointer items-center rounded-xl border border-[#ff647c]/50 bg-[#ff647c]/18 px-3.5 text-xs font-semibold whitespace-nowrap text-[#ffb8c3] hover:bg-[#ff647c]/28"
                  >
                    <span>Sign Out Locally Only</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <main id="main-content" className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
            <Outlet />
          </main>
        </div>
      </div>
    </div>
  );
}
