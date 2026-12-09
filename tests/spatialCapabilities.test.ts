import assert from 'node:assert/strict';
import test from 'node:test';
import {selectSpatialQualityProfile} from '../src/lib/spatialCapabilities.ts';

test('selectSpatialQualityProfile degrades to fallback when disabled or WebGL unsupported', () => {
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: false,
      prefersReducedMotion: false,
      webglAvailable: true,
      viewportWidth: 1440,
    }),
    'fallback',
  );
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: true,
      prefersReducedMotion: false,
      webglAvailable: false,
      viewportWidth: 1440,
    }),
    'fallback',
  );
});

test('selectSpatialQualityProfile respects reduced motion and low-resource devices', () => {
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: true,
      prefersReducedMotion: true,
      webglAvailable: true,
      viewportWidth: 1440,
    }),
    'minimal',
  );
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: true,
      prefersReducedMotion: false,
      webglAvailable: true,
      viewportWidth: 360,
    }),
    'minimal',
  );
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: true,
      prefersReducedMotion: false,
      webglAvailable: true,
      viewportWidth: 1280,
      deviceMemoryGb: 2,
    }),
    'minimal',
  );
});

test('selectSpatialQualityProfile chooses balanced for tablet and high for desktop', () => {
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: true,
      prefersReducedMotion: false,
      webglAvailable: true,
      viewportWidth: 768,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
    }),
    'balanced',
  );
  assert.equal(
    selectSpatialQualityProfile({
      enabledByEnv: true,
      prefersReducedMotion: false,
      webglAvailable: true,
      viewportWidth: 1440,
      deviceMemoryGb: 8,
      hardwareConcurrency: 8,
    }),
    'high',
  );
});
