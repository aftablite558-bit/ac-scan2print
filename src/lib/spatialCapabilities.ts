/**
 * Spatial Capabilities & Quality Profile Detection (Phase 03 Task 09)
 * Authority: Animation MD §12, §13.4, §14, §24; Phase 02 `06-spatial-glass-placement-map.md`
 */

export type SpatialQualityProfile =
  'high' | 'balanced' | 'minimal' | 'fallback';

export interface SpatialCapabilityInput {
  enabledByEnv: boolean;
  prefersReducedMotion: boolean;
  webglAvailable: boolean;
  viewportWidth: number;
  deviceMemoryGb?: number;
  hardwareConcurrency?: number;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl2 = canvas.getContext('webgl2', {
      failIfMajorPerformanceCaveat: true,
    });
    if (gl2) {
      return true;
    }
    const gl1 =
      canvas.getContext('webgl', {failIfMajorPerformanceCaveat: true}) ??
      canvas.getContext('experimental-webgl');
    return Boolean(gl1);
  } catch {
    return false;
  }
}

export function selectSpatialQualityProfile(
  input: SpatialCapabilityInput,
): SpatialQualityProfile {
  if (!input.enabledByEnv || !input.webglAvailable) {
    return 'fallback';
  }
  if (input.prefersReducedMotion) {
    return 'minimal';
  }

  const lowMemory =
    typeof input.deviceMemoryGb === 'number' && input.deviceMemoryGb <= 2;
  const lowCores =
    typeof input.hardwareConcurrency === 'number' &&
    input.hardwareConcurrency <= 2;

  if (input.viewportWidth < 640 || lowMemory || lowCores) {
    return 'minimal';
  }
  if (input.viewportWidth < 1024) {
    return 'balanced';
  }
  return 'high';
}
