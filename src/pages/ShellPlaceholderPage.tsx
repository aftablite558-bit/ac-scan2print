import {Suspense, lazy} from 'react';
import {ArrowRight, Layers, ShieldCheck} from 'lucide-react';
import {
  ADMIN_AUTH_ROUTE,
  ADMIN_ROUTES,
  PORTAL_ROUTES,
  PUBLIC_ROUTES,
  type RouteDefinition,
} from '../routes/routeConfig';
import {SpatialCanvasBoundary} from '../components/spatial/SpatialCanvasBoundary';
import {GlassButton} from '../components/ui/GlassButton';
import {GlassSurface} from '../components/ui/GlassSurface';
import {StatusBadge} from '../components/ui/StatusBadge';

const EncryptedPdfUnlockWorkspace = lazy(() =>
  import('../components/portal/EncryptedPdfUnlockWorkspace').then((mod) => ({
    default: mod.EncryptedPdfUnlockWorkspace,
  })),
);

export interface ShellPlaceholderPageProps {
  route: RouteDefinition;
}

export function ShellPlaceholderPage({route}: ShellPlaceholderPageProps) {
  const isHome = route.path === '/' && Boolean(route.requiresWebGLOptional);
  const isAdmin = route.group === 'admin' || route.group === 'admin-auth';
  const isQuickPrintEntry = route.path === '/quick-print';

  if (isHome) {
    return (
      <div className="flex flex-col gap-10">
        <SpatialCanvasBoundary className="p-6 sm:p-10 lg:p-14">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="flex flex-col items-start gap-5 lg:col-span-7">
              <StatusBadge
                tone="cyan"
                label="Aman Computer • Walk-In Printing"
                className="whitespace-nowrap"
              />
              <h1 className="text-[length:var(--type-hero)] leading-[1.06] font-extrabold text-[#f7fcff]">
                Scan. Upload. Print.
              </h1>
              <p className="max-w-xl text-[length:var(--type-body-lg)] leading-relaxed text-[#b9d0e2]">
                {route.description}
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <GlassButton variant="primary" to="/quick-print">
                  Open Quick Print
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </GlassButton>
                <GlassButton variant="secondary" to="/demo">
                  View Demo Route
                </GlassButton>
              </div>
            </div>

            <div className="lg:col-span-5">
              <GlassSurface variant="frosted" className="p-6">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-semibold text-[#57f1ff]">
                    PHASE 03 SHELL
                  </span>
                  <StatusBadge tone="neutral" label="Foundation Active" />
                </div>
                <p className="mt-4 text-sm leading-relaxed text-[#b9d0e2]">
                  Approved customer format scope is locked to PDF, JPG, and PNG
                  (max 15 MB per file, up to 50 copies). Files are purged
                  automatically after verified print completion.
                </p>
                <div className="mt-5 grid grid-cols-3 gap-2 text-center font-mono text-xs font-semibold text-[#f7fcff]">
                  <div className="glass-crystal rounded-xl px-3 py-2.5">
                    PDF
                  </div>
                  <div className="glass-crystal rounded-xl px-3 py-2.5">
                    JPG
                  </div>
                  <div className="glass-crystal rounded-xl px-3 py-2.5">
                    PNG
                  </div>
                </div>
              </GlassSurface>
            </div>
          </div>
        </SpatialCanvasBoundary>

        <section
          aria-labelledby="shell-architecture-heading"
          className="grid gap-6 md:grid-cols-3"
        >
          <h2 id="shell-architecture-heading" className="sr-only">
            Application Surface Architecture
          </h2>

          <GlassSurface variant="frosted" className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#57f1ff]">
                SURFACE 01
              </span>
              <Layers className="h-4 w-4 text-[#57f1ff]" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-[length:var(--type-card)] font-bold text-[#f7fcff]">
              Public Website ({PUBLIC_ROUTES.length} Routes)
            </h3>
            <p className="mt-2 text-sm text-[#b9d0e2]">
              Marketing, how-it-works, pricing overview, demo, support, and
              contact routes scheduled for Phase 06.
            </p>
          </GlassSurface>

          <GlassSurface variant="frosted" className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#57f1ff]">
                SURFACE 02
              </span>
              <Layers className="h-4 w-4 text-[#57f1ff]" aria-hidden="true" />
            </div>
            <h3 className="mt-3 text-[length:var(--type-card)] font-bold text-[#f7fcff]">
              Quick Print Portal ({PORTAL_ROUTES.length} Routes)
            </h3>
            <p className="mt-2 text-sm text-[#b9d0e2]">
              Calm, mobile-first guest portal without WebGL shaders, scheduled
              across Phases 07 and 14.
            </p>
          </GlassSurface>

          <GlassSurface variant="smoked" className="p-6">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#57f1ff]">
                SURFACE 03
              </span>
              <ShieldCheck
                className="h-4 w-4 text-[#57f1ff]"
                aria-hidden="true"
              />
            </div>
            <h3 className="mt-3 text-[length:var(--type-card)] font-bold text-[#f7fcff]">
              Super Admin ({ADMIN_ROUTES.length} Modules + Login)
            </h3>
            <p className="mt-2 text-sm text-[#b9d0e2]">
              Dedicated operational modules behind single Super Admin sign-in
              (Phase 05 & Phases 09–14).
            </p>
          </GlassSurface>
        </section>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6">
      <GlassSurface
        as="section"
        variant={isAdmin ? 'smoked' : 'frosted'}
        className="p-6 sm:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <StatusBadge
            tone="cyan"
            label={`Target: ${route.phaseImplemented}`}
          />
          <span className="font-mono text-xs text-[#b9d0e2]">{route.path}</span>
        </div>

        <h1 className="mt-4 text-[length:var(--type-page)] font-extrabold text-[#f7fcff]">
          {route.title}
        </h1>
        <p className="mt-3 max-w-2xl text-[length:var(--type-body-lg)] leading-relaxed text-[#b9d0e2]">
          {route.description}
        </p>

        <div className="mt-6 rounded-[var(--radius-card)] border border-[#dcf7ff]/15 bg-[#06101d]/65 p-4 text-sm text-[#b9d0e2]">
          <p className="font-semibold text-[#f7fcff]">
            Phase 03 Foundation Shell Active
          </p>
          <p className="mt-1">
            This route structure, layout boundary, and navigation contract are
            established in Phase 03. Backend workflows, database persistence,
            authentication, hardware discovery, and feature UI belong to{' '}
            {route.phaseImplemented}.
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          {route.group === 'portal' ? (
            <GlassButton variant="secondary" to="/order/demo-token">
              Inspect Order Status Route
            </GlassButton>
          ) : null}
          {route.group === 'admin-auth' ? (
            <GlassButton variant="primary" to="/admin">
              Preview Admin Shell Layout
            </GlassButton>
          ) : null}
          {route.group === 'admin' ? (
            <GlassButton variant="secondary" to={ADMIN_AUTH_ROUTE.path}>
              Go to Admin Login Route
            </GlassButton>
          ) : null}
          <GlassButton variant="ghost" to="/">
            Return to Home
          </GlassButton>
        </div>
      </GlassSurface>

      {isQuickPrintEntry ? (
        <Suspense
          fallback={
            <GlassSurface
              variant="frosted"
              className="p-6 text-sm text-[#b9d0e2]"
            >
              Loading browser PDF processor…
            </GlassSurface>
          }
        >
          <EncryptedPdfUnlockWorkspace />
        </Suspense>
      ) : null}
    </div>
  );
}
