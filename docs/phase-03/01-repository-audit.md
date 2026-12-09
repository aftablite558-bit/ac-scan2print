# AC Scan2Print — Phase 03: Repository Audit & Git Foundation

**Document ID:** `P3-AU-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 01)  
**Status:** Complete (Baseline Audited Before Code Modifications)  
**Source Authorities:** Architecture MD §2, §2.1, §3, §15 (Phase 03), §20; Phase 01 `01-prd-and-scope-lock.md` (`P1-DEC-01`); Phase 02 `01-design-system.md`–`10-phase-02-acceptance-report.md`

---

## 1. Repository Ownership & Scope Boundary Verification

- **Repository Identity:** Dedicated standalone frontend starter repository (`react-example` placeholder template in `package.json` prior to Phase 03 rename/alignment), confirmed **not** to contain any pre-existing Aman Computer Express/SQLite dashboard code or business logic.
- **Unrelated Features Check:** `/src/` contained only 3 minimal template files (`src/App.tsx` returning empty `<div></div>`, `src/main.tsx`, and `src/index.css` containing `@import "tailwindcss";`). There is no existing database, SQLite schema, backend API, or legacy dashboard to overwrite.
- **Locked Technology Alignment (`P1-DEC-01`):** Matches **Option A** — React 19 + Vite + TypeScript in this repository, planned Cloudflare Pages frontend hosting, Supabase cloud backend, and Firebase Auth (Super Admin only). No migration to Next.js or Vercel.

---

## 2. Baseline Inventory (Audited State Before Modifications)

### 2.1 Runtime, Package Manager & Dependencies
- **Node.js:** `v22.23.5`
- **npm:** `10.9.9`
- **Bun:** `1.4.5` (native repository lockfile present: `/bun.lock`; `bun install --frozen-lockfile --dry-run` succeeds cleanly in 9ms)
- **Production Dependencies (`package.json` baseline):**
  - `react`: `^19.0.1` (installed `19.3.1`)
  - `react-dom`: `^19.0.1` (installed `19.3.1`)
  - `vite`: `^8.3.0` (installed `8.4.2`)
  - `@vitejs/plugin-react`: `^6.1.1` (installed `6.3.1`)
  - `@tailwindcss/vite`: `^4.3.3` (installed `4.3.5`)
  - `lucide-react`: `^0.546.0` (installed `0.546.0`)
  - `motion`: `^12.23.24` (installed `12.43.0`)
  - `express`: `^4.21.2` (installed `4.22.3` — unused in static SPA baseline)
  - `dotenv`: `^17.2.3` (installed `17.4.2`)
  - `@google/genai`: `^2.4.0` (installed `2.32.0` — template pre-installed SDK; not used by AC Scan2Print free-first v1)
- **Dev Dependencies (`package.json` baseline):**
  - `typescript`: `^7.0.2` (installed `7.0.2` — Microsoft TS 7 native Go binary `tsgo`)
  - `tailwindcss`: `^4.3.3` (installed `4.3.5`)
  - `autoprefixer`: `^10.4.21` (installed `10.7.1`)
  - `esbuild`: `^0.25.0` (installed `0.25.12`)
  - `tsx`: `^4.21.0` (installed `4.23.15`)
  - `@types/node`: `^22.14.0`, `@types/react`: `^19.3.0`, `@types/react-dom`: `^19.3.0`, `@types/express`: `^4.17.21`

### 2.2 Source Directory Structure, Routes & Assets
- `/` root config: `.env.example`, `.gitignore`, `index.html`, `metadata.json`, `package.json`, `bun.lock`, `tsconfig.json`, `vite.config.ts`.
- `/src/`: `App.tsx` (empty `<div></div>`), `main.tsx`, `index.css` (`@import "tailwindcss";`). **Zero routes or components implemented yet.**
- `/public/assets/aistudio/`: Contains the 3 authoritative binding MD files (Architecture v1.1, UI/UX v1.2, Animation v1.1).
- `/docs/phase-01/` (9 files) and `/docs/phase-02/` (10 files).

### 2.3 Existing Configuration & Scripts
- **`package.json` scripts:** `dev` (`vite --port=3000 --host=0.0.0.0`), `build` (`vite build`), `preview`, `clean`, `lint` (`tsc --noEmit` only — no ESLint, no Prettier check, no `typecheck` alias, no `test` script).
- **`tsconfig.json`:** Targets `ES2022`, `moduleResolution: "bundler"`, `jsx: "react-jsx"`, `@/*` mapped to `./*`. **Missing `"strict": true` and strict flags** (`noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`).
- **`vite.config.ts`:** Mounts `@vitejs/plugin-react`, `@tailwindcss/vite`, preserves `copy-unbundled-src-assets` production hook and `DISABLE_HMR` server flag. Note minor Vite 8 warning: `__dirname` in ESM config triggers future-major notice (`import.meta.dirname` preferred).
- **`.env.example`:** Contains only placeholder `GEMINI_API_KEY` and `APP_URL`; missing frontend `VITE_*` variables and environment documentation.
- **Test & CI Infrastructure:** None present (no `tests/`, no CI workflow under `.github/workflows/`).

---

## 3. Identified Technical Debt, Risks & Compatibility Issues

| ID | Finding | Impact & Severity | Resolution Plan in Phase 03 |
|---|---|---|---|
| **TD-01** | `tsconfig.json` lacks `"strict": true` and unused-symbol/fallthrough checks. | **High** — Permits unsafe `any`, null dereferences, and silent bugs. | Enable strict TypeScript compiler checks cleanly without suppressing errors. |
| **TD-02** | `typescript@7.0.2` (native TS 7 `tsgo`) exports only `./lib/version.cjs`, not JS `ts.createSourceFile` AST APIs. | **High** — `typescript-eslint` (`>=4.8.4 <6.1.0`) conflicts with TS 7.0.2 peer/runtime requirements. | Configure ESLint v9/10 flat config using `@babel/eslint-parser` + `@babel/preset-typescript` + `@babel/preset-react` + `eslint-plugin-react-hooks` + `eslint-plugin-react-refresh`, keeping `tsc --noEmit` for full TS 7 strict type checking. |
| **TD-03** | Template `package.json` pins `esbuild: ^0.25.0` while `vite@8.4.2` declares `peerOptional esbuild: ^0.27.0 || ^0.28.0`; `package-lock.json` is absent while `bun.lock` is present. | **Medium** — Running strict `npm install` without `.npmrc` or `bun install` throws `ERESOLVE` on `vite` vs `esbuild`. | Document `bun install --frozen-lockfile` as the primary lockfile-verified install path in CI & README/docs, and preserve existing template packages safely without breaking container scripts. |
| **TD-04** | `package.json` `"lint"` ran `tsc --noEmit` rather than actual ESLint; no Prettier format check or automated test runner exists. | **Medium** — Syntax, hook bugs, formatting drift, and logic regressions go uncaught. | Separate clear scripts (`lint` running ESLint + TS verification or keeping `lint` / `typecheck` / `format:check` / `test` aligned with platform expectations). |
| **TD-05** | `vite.config.ts` uses `__dirname` inside an ES module. | **Low** — Vite 8 logs a deprecation warning during build. | Replace or keep safe `import.meta.dirname` where appropriate while keeping `copy-unbundled-src-assets` and `DISABLE_HMR` intact. |
| **TD-06** | No `.git` repository initialized yet and no GitHub credentials/remote configured in container. | **Medium** — Local commits/branches not tracked; remote push blocked externally. | Initialize local Git safely (`main` + `develop` branches), apply `.gitignore` & commit conventions, and explicitly report GitHub remote push as externally blocked pending owner repo authorization. |
| **TD-07** | Template `package.json` includes `@google/genai`, `express`, and `.env.example` `GEMINI_API_KEY` outside AC Scan2Print v1 free-first scope. | **Low** — Left untouched in `package.json` to avoid breaking container host assumptions, while AC Scan2Print runtime stays strictly free-first with zero client AI or secret leakage. | Document cleanly and never import `@google/genai` or `express` secrets in browser code. |

---

## 4. Git & GitHub Foundation Strategy

### 4.1 Branching & Workflow Model
- **`main`:** Protected production-ready branch corresponding to Cloudflare Pages **Production** deployments. Direct force-push forbidden; accepts PRs from `develop` or hotfix branches only after all CI checks pass.
- **`develop`:** Primary integration branch corresponding to Cloudflare Pages **Preview** deployments. Feature work merges here via pull request.
- **Feature Branch Naming Convention:**
  - `feat/p<phase>-<short-slug>` (e.g., `feat/p06-public-website`, `feat/p07-quick-print-upload`)
  - `fix/<short-slug>` (bug fixes)
  - `chore/<short-slug>` (CI, dependency, or docs updates)
  - `docs/<short-slug>` (specification updates)

### 4.2 Commit Message Convention (Conventional Commits)
Format: `<type>(<scope>): <imperative summary>`
- Types: `feat`, `fix`, `chore`, `docs`, `style`, `refactor`, `test`, `ci`, `build`
- Examples:
  - `chore(foundation): configure strict typescript, eslint, prettier and test runner`
  - `feat(shell): add design tokens and 24-route application shell`
  - `ci(github): add lockfile install, lint, typecheck, test and build workflow`

### 4.3 `.gitignore` & Secret Hygiene Rules
- Ignore `node_modules/`, `dist/`, `build/`, `coverage/`, `.wrangler/`, `.playwright-cli/`, `*.log`, `.env`, `.env.local`, `.env.*.local`, `*.pem`, `*.key`, `*.pfx`, `*.p12`.
- Keep `!.env.example` tracked so template variables are versioned safely.
- **GitHub Remote Blocker Note:** Local Git (`git version 2.34.1`) can be initialized locally, but no GitHub account credentials, `gh` CLI auth, or remote URL exist inside this isolated build container. Creating and pushing to a remote GitHub repository must be performed by the owner once credentials/remote URL are linked.
