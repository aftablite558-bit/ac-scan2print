import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ADMIN_AUTH_ROUTE,
  ADMIN_ROUTES,
  ALL_APPROVED_ROUTES,
  PORTAL_ROUTES,
  PUBLIC_ROUTES,
} from '../src/routes/routeConfig.ts';

test('route registry matches exact 24 approved architecture routes across 3 surfaces', () => {
  assert.equal(PUBLIC_ROUTES.length, 8);
  assert.equal(PORTAL_ROUTES.length, 4);
  assert.equal(ADMIN_ROUTES.length, 11);
  assert.equal(ADMIN_AUTH_ROUTE.path, '/admin/login');
  assert.equal(ALL_APPROVED_ROUTES.length, 24);

  const uniquePaths = new Set(ALL_APPROVED_ROUTES.map((route) => route.path));
  assert.equal(uniquePaths.size, ALL_APPROVED_ROUTES.length);
});

test('public navbar keeps exact 7 items with /demo and /contact accessible via footer/CTAs', () => {
  const navLinks = PUBLIC_ROUTES.filter((route) => route.inTopNavbar);
  // 6 nav links + Quick Print CTA = 7 approved top-navbar items (P1-DEC-03)
  assert.equal(navLinks.length + 1, 7);

  const demo = PUBLIC_ROUTES.find((route) => route.path === '/demo');
  const contact = PUBLIC_ROUTES.find((route) => route.path === '/contact');
  assert.equal(demo?.inTopNavbar, false);
  assert.equal(contact?.inTopNavbar, false);
});

test('route registry enforces WebGL isolation and out-of-scope route bans', () => {
  const webglRoutes = ALL_APPROVED_ROUTES.filter(
    (route) => route.requiresWebGLOptional,
  );
  assert.deepEqual(
    webglRoutes.map((route) => route.path),
    ['/'],
  );

  const bannedPattern = /payment|checkout|upi|utr|staff|select-printer/i;
  for (const route of ALL_APPROVED_ROUTES) {
    assert.equal(
      bannedPattern.test(route.path),
      false,
      `Disallowed route path detected: ${route.path}`,
    );
  }
});
