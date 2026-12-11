import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

interface FirebaseHeaderRule {
  source: string;
  headers: Array<{key: string; value: string}>;
}

interface FirebaseJsonConfig {
  hosting?: {
    site?: string;
    public?: string;
    rewrites?: Array<{source: string; destination: string}>;
    headers?: FirebaseHeaderRule[];
  };
}

const ROOT_DIR = path.resolve(import.meta.dirname, '..');

test('firebase.json configures SPA fallback, dist public dir, scan2print-ac site, and security headers', () => {
  const raw = fs.readFileSync(path.join(ROOT_DIR, 'firebase.json'), 'utf8');
  const config = JSON.parse(raw) as FirebaseJsonConfig;

  assert.equal(config.hosting?.site, 'scan2print-ac');
  assert.equal(config.hosting?.public, 'dist');

  const spaRewrite = config.hosting?.rewrites?.find(
    (rule) => rule.source === '**' && rule.destination === '/index.html',
  );
  assert.ok(spaRewrite, 'Expected SPA catch-all rewrite to /index.html');

  const globalHeaders =
    config.hosting?.headers?.find((entry) => entry.source === '**')?.headers ??
    [];
  const headerKeys = new Set(globalHeaders.map((item) => item.key));
  assert.ok(headerKeys.has('X-Content-Type-Options'));
  assert.ok(headerKeys.has('X-Frame-Options'));
  assert.ok(headerKeys.has('Referrer-Policy'));
  assert.ok(headerKeys.has('Permissions-Policy'));
});

test('.firebaserc binds default project to aman-computer-scan2print and Cloudflare Pages config files are removed', () => {
  const rcRaw = fs.readFileSync(path.join(ROOT_DIR, '.firebaserc'), 'utf8');
  const rc = JSON.parse(rcRaw) as {projects?: Record<string, string>};
  assert.equal(rc.projects?.default, 'aman-computer-scan2print');

  assert.equal(
    fs.existsSync(path.join(ROOT_DIR, 'wrangler.toml.example')),
    false,
  );
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'public/_redirects')), false);
  assert.equal(fs.existsSync(path.join(ROOT_DIR, 'public/_headers')), false);
});

test('ci.yml preserves verify checks and triggers deploy_firebase_hosting on push to main without blocking on unset FIREBASE_DEPLOY_ENABLED', () => {
  const ciRaw = fs.readFileSync(
    path.join(ROOT_DIR, '.github/workflows/ci.yml'),
    'utf8',
  );

  for (const checkCmd of [
    'bun install --frozen-lockfile',
    'bun run format:check',
    'bun run lint',
    'bun run typecheck',
    'bun run test',
    'bun run build',
  ]) {
    assert.ok(ciRaw.includes(checkCmd), `Expected CI check "${checkCmd}"`);
  }

  assert.ok(ciRaw.includes("github.event_name == 'push'"));
  assert.ok(ciRaw.includes("github.ref == 'refs/heads/main'"));
  assert.equal(ciRaw.includes("vars.FIREBASE_DEPLOY_ENABLED == 'true'"), false);
  assert.ok(ciRaw.includes("vars.FIREBASE_DEPLOY_ENABLED != 'false'"));
  assert.ok(ciRaw.includes('secrets.FIREBASE_SERVICE_ACCOUNT_SCAN2PRINT'));
  assert.ok(ciRaw.includes('aman-computer-scan2print'));
});
