# AC Scan2Print — Phase 03: Engineering Foundation

**Document ID:** `P3-ENG-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 02)  
**Status:** Complete & Verified  
**Authority:** `P1-DEC-01`, Architecture MD §4, §15 (`Phase 03`)

---

## 1. Locked Stack & Package Metadata

- **Package Name:** `ac-scan2print` (`version: 0.1.0`, `"type": "module"`, `"private": true`)
- **Frontend Stack (`P1-DEC-01`):** React `19.3.1` (`^19.0.1`), Vite `8.4.2`, TypeScript `7.0.2`, Tailwind CSS `4.3.5` (`@tailwindcss/vite`), React Router DOM `7.18.7`, Lucide React `0.546.0`
- **Package Manager Strategy:** `bun.lock` (`bun 1.4.5`) is the authoritative frozen lockfile in the repository. `npm install --dry-run` reports an upstream peer conflict between template-pinned `esbuild@^0.25.0` and `vite@8.4.2` (`peerOptional esbuild@^0.27.0 || ^0.28.0`), whereas `bun install --frozen-lockfile --dry-run` resolves cleanly in `90ms`.

---

## 2. TypeScript Strict Configuration (`/tsconfig.json`)

- Enabled strict compiler safety options:
  - `"strict": true`
  - `"noUnusedLocals": true`
  - `"noUnusedParameters": true`
  - `"noFallthroughCasesInSwitch": true`
  - `"noUncheckedIndexedAccess": true`
  - `"forceConsistentCasingInFileNames": true`
  - `"allowJs": false`
- Included source roots: `["src", "tests", "vite.config.ts"]`

---

## 3. ESLint, Babel 8 Parser & Prettier Formatting

- **Parser Reality Finding (`TD-01`):** Installed `typescript@7.0.2` (`tsgo`) exposes only `./lib/version.cjs` at its package root and does not provide the legacy `typescript.js` compiler AST API expected by `typescript-eslint`. Therefore, `/eslint.config.mjs` pairs:
  - `@babel/eslint-parser@8.1.5` + `@babel/preset-typescript` + `@babel/preset-react`
  - `eslint-plugin-react-hooks@7.1.1` (including React 19 `react-hooks/set-state-in-effect`)
  - `eslint-plugin-react-refresh@0.5.8`
  - `tsc --noEmit` executed directly inside `npm run lint` (`eslint . && tsc --noEmit`) for full TypeScript 7 type checking.
- **Formatting Configuration (`/.prettierrc.json` & `/.prettierignore`):**
  - `semi: true`, `singleQuote: true`, `trailingComma: "all"`, `bracketSpacing: false`, `printWidth: 80`, `tabWidth: 2`.
  - Ignores `dist`, `node_modules`, `bun.lock`, `.playwright-cli`, `.wrangler`, `docs`.

---

## 4. Directory Structure & Verified Scripts

```text
/
├── .github/workflows/ci.yml
├── public/
│   ├── _headers
│   └── _redirects
├── src/
│   ├── components/
│   │   ├── spatial/ (LazySpatialStage.tsx, SpatialCanvasBoundary.tsx)
│   │   └── ui/      (ErrorBoundary.tsx, GlassButton.tsx, GlassSurface.tsx, StatusBadge.tsx)
│   ├── layouts/     (AdminShell.tsx, PortalShell.tsx, PublicShell.tsx)
│   ├── lib/         (env.ts, monitoring.ts, spatialCapabilities.ts)
│   ├── pages/       (NotFoundPage.tsx, ShellPlaceholderPage.tsx)
│   ├── routes/      (routeConfig.ts)
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── tests/           (env.test.ts, monitoring.test.ts, routeConfig.test.ts, spatialCapabilities.test.ts)
├── wrangler.toml.example
├── eslint.config.mjs
├── tsconfig.json
└── vite.config.ts
```

### Verified Scripts (`package.json`)
| Script | Command | Purpose |
|---|---|---|
| `dev` | `vite --port=3000 --host=0.0.0.0` | Local development server (`DISABLE_HMR` honored) |
| `build` | `vite build` | Production bundle output to `dist/` |
| `lint` | `eslint . && tsc --noEmit` | Combined React/Hooks ESLint + TS 7 typecheck |
| `typecheck` | `tsc --noEmit` | Standalone TypeScript strict check |
| `format` / `format:check` | `prettier --write .` / `prettier --check .` | Code formatting verification |
| `test` | `tsx --test tests/*.test.ts` | Node built-in test runner over TS unit suites |
