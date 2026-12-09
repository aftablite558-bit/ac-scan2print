import {useState} from 'react';
import {Link, NavLink, Outlet, useLocation} from 'react-router-dom';
import {Menu, Printer, Shield, X} from 'lucide-react';
import {PUBLIC_ROUTES} from '../routes/routeConfig';
import {GlassButton} from '../components/ui/GlassButton';

const NAVBAR_ROUTES = PUBLIC_ROUTES.filter((route) => route.inTopNavbar);

function BrandLogoMark() {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#57f1ff]/50 bg-gradient-to-br from-[#19d9f2]/25 to-[#0a2340] shadow-[inset_0_1px_0_rgba(247,252,255,0.35)]">
      <Printer className="h-4 w-4 text-[#57f1ff]" aria-hidden="true" />
    </span>
  );
}

export function PublicShell() {
  const [openMenuPath, setOpenMenuPath] = useState<string | null>(null);
  const location = useLocation();
  const mobileMenuOpen = openMenuPath === location.pathname;

  const toggleMobileMenu = () => {
    setOpenMenuPath((prev) =>
      prev === location.pathname ? null : location.pathname,
    );
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>

      <header className="sticky top-0 z-40 px-[var(--gutter-page)] pt-4">
        <div className="mx-auto max-w-[var(--container-public-max)]">
          <div className="glass-crystal flex min-h-[68px] items-center justify-between gap-4 rounded-[var(--radius-panel)] px-4 py-2.5 lg:px-6">
            <Link
              to="/"
              className="flex shrink-0 items-center gap-3 rounded-xl text-[#f7fcff] no-underline"
            >
              <BrandLogoMark />
              <span className="flex flex-col">
                <span className="text-sm font-bold tracking-tight whitespace-nowrap sm:text-base">
                  AC Scan2Print
                </span>
                <span className="text-[11px] font-medium text-[#b9d0e2] whitespace-nowrap">
                  Aman Computer
                </span>
              </span>
            </Link>

            <nav
              aria-label="Main navigation"
              className="hidden items-center gap-1 lg:flex"
            >
              {NAVBAR_ROUTES.map((route) => (
                <NavLink
                  key={route.id}
                  to={route.path}
                  end={route.path === '/'}
                  className={({isActive}) =>
                    `inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] px-3.5 text-sm font-semibold whitespace-nowrap transition-colors duration-[var(--duration-fast)] ${
                      isActive
                        ? 'border border-[#57f1ff]/55 bg-[#19d9f2]/18 text-[#f7fcff] shadow-[0_0_18px_rgba(25,217,242,0.22)]'
                        : 'border border-transparent text-[#b9d0e2] hover:bg-white/6 hover:text-[#f7fcff]'
                    }`
                  }
                >
                  {route.title}
                </NavLink>
              ))}
            </nav>

            <div className="flex shrink-0 items-center gap-2">
              <div className="hidden sm:block">
                <GlassButton
                  variant="primary"
                  to="/quick-print"
                  className="whitespace-nowrap"
                >
                  Quick Print
                </GlassButton>
              </div>

              <button
                type="button"
                aria-expanded={mobileMenuOpen}
                aria-controls="public-mobile-navigation"
                aria-label={
                  mobileMenuOpen
                    ? 'Close navigation menu'
                    : 'Open navigation menu'
                }
                onClick={toggleMobileMenu}
                className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#dcf7ff]/25 bg-white/5 text-[#f7fcff] lg:hidden"
              >
                {mobileMenuOpen ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {mobileMenuOpen ? (
            <nav
              id="public-mobile-navigation"
              aria-label="Mobile navigation"
              className="glass-frosted mt-2 rounded-[var(--radius-panel)] p-4 lg:hidden"
            >
              <ul className="flex flex-col gap-1.5">
                {PUBLIC_ROUTES.map((route) => (
                  <li key={route.id}>
                    <NavLink
                      to={route.path}
                      end={route.path === '/'}
                      className={({isActive}) =>
                        `flex min-h-[44px] items-center rounded-xl px-4 text-sm font-semibold ${
                          isActive
                            ? 'border border-[#57f1ff]/50 bg-[#19d9f2]/18 text-[#f7fcff]'
                            : 'text-[#b9d0e2] hover:bg-white/6 hover:text-[#f7fcff]'
                        }`
                      }
                    >
                      {route.title}
                    </NavLink>
                  </li>
                ))}
              </ul>
              <div className="mt-3 border-t border-[#dcf7ff]/15 pt-3">
                <GlassButton
                  variant="primary"
                  to="/quick-print"
                  className="w-full"
                >
                  Open Quick Print
                </GlassButton>
              </div>
            </nav>
          ) : null}
        </div>
      </header>

      <main
        id="main-content"
        className="mx-auto w-full max-w-[var(--container-public-max)] flex-1 px-[var(--gutter-page)] py-8 sm:py-12"
      >
        <Outlet />
      </main>

      <footer className="mt-auto border-t border-[#dcf7ff]/15 bg-[#06101d]/75 px-[var(--gutter-page)] py-10">
        <div className="mx-auto grid max-w-[var(--container-public-max)] gap-8 md:grid-cols-3">
          <div>
            <div className="flex items-center gap-2.5">
              <BrandLogoMark />
              <div>
                <p className="text-sm font-bold text-[#f7fcff]">
                  AC Scan2Print — Aman Computer
                </p>
                <p className="text-xs text-[#b9d0e2]">
                  Walk-in QR Self-Service Printing
                </p>
              </div>
            </div>
            <p className="mt-3 max-w-sm text-xs leading-relaxed text-[#b9d0e2]">
              Shop hours, verified contact details, and map directions will be
              published during Phase 06 once owner contact info (P1-DEC-10) is
              supplied.
            </p>
          </div>

          <div>
            <h2 className="text-xs font-bold tracking-wider text-[#8cf5ff] uppercase">
              Public Pages
            </h2>
            <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
              {PUBLIC_ROUTES.map((route) => (
                <li key={route.id}>
                  <Link
                    to={route.path}
                    className="inline-flex min-h-[32px] items-center text-[#b9d0e2] transition-colors hover:text-[#f7fcff]"
                  >
                    {route.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h2 className="text-xs font-bold tracking-wider text-[#8cf5ff] uppercase">
              Portals
            </h2>
            <ul className="mt-3 flex flex-col gap-2 text-sm">
              <li>
                <Link
                  to="/quick-print"
                  className="inline-flex min-h-[32px] items-center font-semibold text-[#57f1ff] hover:underline"
                >
                  Quick Print Guest Portal
                </Link>
              </li>
              <li>
                <Link
                  to="/admin/login"
                  className="inline-flex min-h-[32px] items-center gap-1.5 text-[#b9d0e2] hover:text-[#f7fcff]"
                >
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  Super Admin Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </footer>
    </div>
  );
}
