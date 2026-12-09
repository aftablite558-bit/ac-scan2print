import {Link, NavLink, Outlet, useLocation} from 'react-router-dom';
import {HelpCircle, Phone, Printer} from 'lucide-react';
import {PORTAL_ROUTES} from '../routes/routeConfig';

const STEP_ROUTES = PORTAL_ROUTES.filter(
  (route) => route.path !== '/order/:publicToken',
);

export function PortalShell() {
  const location = useLocation();
  const isStatusRoute = location.pathname.startsWith('/order/');

  return (
    <div className="flex min-h-dvh flex-col bg-[#07172a]/70">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#dcf7ff]/15 bg-[#06101d]/85 px-[var(--gutter-page)] py-3 backdrop-blur-md">
        <div className="mx-auto flex max-w-[var(--container-portal-max)] items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-[#f7fcff] no-underline"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#57f1ff]/45 bg-[#0a2340] text-[#57f1ff]">
              <Printer className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex flex-col">
              <span className="text-sm font-bold tracking-tight whitespace-nowrap">
                AC Scan2Print
              </span>
              <span className="text-[11px] text-[#b9d0e2] whitespace-nowrap">
                Quick Print Portal
              </span>
            </span>
          </Link>

          <nav
            aria-label="Portal utility navigation"
            className="flex items-center gap-2"
          >
            <Link
              to="/support"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#b9d0e2] transition-colors hover:bg-white/6 hover:text-[#f7fcff]"
            >
              <HelpCircle className="h-4 w-4" aria-hidden="true" />
              <span>Help</span>
            </Link>
            <Link
              to="/contact"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-[#b9d0e2] transition-colors hover:bg-white/6 hover:text-[#f7fcff]"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Contact</span>
            </Link>
          </nav>
        </div>
      </header>

      <div className="border-b border-[#dcf7ff]/10 bg-[#0a2340]/45 px-[var(--gutter-page)] py-3">
        <nav
          aria-label="Quick Print workflow routes"
          className="mx-auto flex max-w-[var(--container-portal-max)] flex-wrap items-center gap-2"
        >
          {STEP_ROUTES.map((step, index) => (
            <NavLink
              key={step.id}
              to={step.path}
              end
              className={({isActive}) =>
                `inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  isActive
                    ? 'border-[#19d9f2] bg-[#19d9f2]/18 text-[#f7fcff]'
                    : 'border-[#dcf7ff]/20 bg-white/4 text-[#b9d0e2] hover:text-[#f7fcff]'
                }`
              }
            >
              <span className="font-mono text-[#57f1ff]">0{index + 1}</span>
              <span>{step.title}</span>
            </NavLink>
          ))}
          <span
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-xs font-semibold ${
              isStatusRoute
                ? 'border-[#19d9f2] bg-[#19d9f2]/18 text-[#f7fcff]'
                : 'border-[#dcf7ff]/15 bg-white/4 text-[#b9d0e2]'
            }`}
          >
            <span className="font-mono text-[#57f1ff]">04</span>
            <span>Order Status (/order/:publicToken)</span>
          </span>
        </nav>
      </div>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[var(--container-portal-max)] flex-1 px-[var(--gutter-page)] py-8"
      >
        <Outlet />
      </main>
    </div>
  );
}
