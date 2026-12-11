import {Suspense, lazy} from 'react';
import {BrowserRouter, Route, Routes} from 'react-router-dom';
import {AdminAuthGuard} from './components/admin/AdminAuthGuard';
import {ErrorBoundary} from './components/ui/ErrorBoundary';
import {PublicShell} from './layouts/PublicShell';
import {AdminAuthProvider} from './lib/adminAuth';
import {ShellPlaceholderPage} from './pages/ShellPlaceholderPage';
import {
  ADMIN_AUTH_ROUTE,
  ADMIN_ROUTES,
  PORTAL_ROUTES,
  PUBLIC_ROUTES,
} from './routes/routeConfig';

const PortalShell = lazy(() =>
  import('./layouts/PortalShell').then((mod) => ({default: mod.PortalShell})),
);
const AdminShell = lazy(() =>
  import('./layouts/AdminShell').then((mod) => ({default: mod.AdminShell})),
);
const AdminLoginPage = lazy(() =>
  import('./pages/AdminLoginPage').then((mod) => ({
    default: mod.AdminLoginPage,
  })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((mod) => ({default: mod.NotFoundPage})),
);

function RouteLoadingFallback() {
  return (
    <div className="flex min-h-[50dvh] items-center justify-center px-6">
      <div className="glass-frosted rounded-[var(--radius-panel)] px-6 py-4 text-sm font-semibold text-[#b9d0e2]">
        Loading surface…
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary boundaryName="application-root">
      <AdminAuthProvider>
        <BrowserRouter>
          <Suspense fallback={<RouteLoadingFallback />}>
            <Routes>
              <Route element={<PublicShell />}>
                {PUBLIC_ROUTES.map((route) => (
                  <Route
                    key={route.id}
                    path={route.path}
                    element={<ShellPlaceholderPage route={route} />}
                  />
                ))}
                <Route
                  path={ADMIN_AUTH_ROUTE.path}
                  element={<AdminLoginPage />}
                />
              </Route>

              <Route element={<PortalShell />}>
                {PORTAL_ROUTES.map((route) => (
                  <Route
                    key={route.id}
                    path={route.path}
                    element={<ShellPlaceholderPage route={route} />}
                  />
                ))}
              </Route>

              <Route element={<AdminAuthGuard />}>
                <Route element={<AdminShell />}>
                  {ADMIN_ROUTES.map((route) => (
                    <Route
                      key={route.id}
                      path={route.path}
                      element={<ShellPlaceholderPage route={route} />}
                    />
                  ))}
                </Route>
              </Route>

              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AdminAuthProvider>
    </ErrorBoundary>
  );
}
