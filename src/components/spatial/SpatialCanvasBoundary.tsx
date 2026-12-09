import {Suspense, lazy, useState, type ReactNode} from 'react';
import {getValidatedAppEnv} from '../../lib/env';
import {
  detectWebGLSupport,
  prefersReducedMotion,
  selectSpatialQualityProfile,
  type SpatialQualityProfile,
} from '../../lib/spatialCapabilities';
import {ErrorBoundary} from '../ui/ErrorBoundary';

const LazySpatialStage = lazy(() => import('./LazySpatialStage'));

export interface SpatialCanvasBoundaryProps {
  children: ReactNode;
  className?: string;
}

function StaticSpatialFallback() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="absolute -top-24 left-1/4 h-72 w-72 rounded-full opacity-45 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(25,217,242,0.34) 0%, rgba(22,139,206,0.08) 65%, transparent 100%)',
        }}
      />
      <div
        className="absolute -right-12 bottom-6 h-64 w-64 rounded-full opacity-35 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(255,138,69,0.22) 0%, rgba(16,56,92,0.12) 65%, transparent 100%)',
        }}
      />
      <div className="absolute inset-0 bg-gradient-to-br from-[#19d9f2]/10 via-transparent to-[#07172a]/60" />
    </div>
  );
}

function resolveInitialSpatialProfile(): SpatialQualityProfile {
  if (typeof window === 'undefined') {
    return 'fallback';
  }
  const env = getValidatedAppEnv();
  return selectSpatialQualityProfile({
    enabledByEnv: env.enableSpatial3D,
    prefersReducedMotion: prefersReducedMotion(),
    webglAvailable: detectWebGLSupport(),
    viewportWidth: window.innerWidth,
    deviceMemoryGb:
      typeof navigator !== 'undefined' && 'deviceMemory' in navigator
        ? Number(
            (navigator as Navigator & {deviceMemory?: number}).deviceMemory,
          )
        : undefined,
    hardwareConcurrency:
      typeof navigator !== 'undefined'
        ? navigator.hardwareConcurrency
        : undefined,
  });
}

export function SpatialCanvasBoundary({
  children,
  className = '',
}: SpatialCanvasBoundaryProps) {
  const [profile] = useState<SpatialQualityProfile>(
    resolveInitialSpatialProfile,
  );
  const [contextLost, setContextLost] = useState(false);

  const canRenderWebGL = profile !== 'fallback' && !contextLost;

  return (
    <div
      data-spatial-profile={canRenderWebGL ? profile : 'fallback'}
      className={`glass-liquid-edge relative overflow-hidden rounded-[var(--radius-hero)] ${className}`.trim()}
    >
      <StaticSpatialFallback />
      {canRenderWebGL ? (
        <ErrorBoundary
          boundaryName="spatial-canvas"
          fallback={<StaticSpatialFallback />}
        >
          <Suspense fallback={<StaticSpatialFallback />}>
            <LazySpatialStage
              profile={profile}
              onContextLost={() => setContextLost(true)}
            />
          </Suspense>
        </ErrorBoundary>
      ) : null}
      <div className="relative z-10">{children}</div>
    </div>
  );
}
