# AC Scan2Print — Phase 03: Cloudflare Pages Deployment Foundation *(SUPERSEDED / REMOVED)*

**Document ID:** `P3-CF-01`  
**Phase:** PHASE 03 — Repository & Engineering Foundation (Task 06)  
**Status:** **SUPERSEDED & REMOVED IN PHASE 03 CORRECTION — MIGRATED TO FIREBASE HOSTING**

> **Notice:** Per Phase 03 Correction, **Firebase Hosting (`https://scan2print-ac.web.app`)** is the ONLY approved frontend hosting platform. All Cloudflare Pages deployment infrastructure (`wrangler.toml.example`, `public/_redirects`, `public/_headers`, `.wrangler/` ignore rules) has been removed. **Cloudflare Turnstile (`VITE_TURNSTILE_SITE_KEY`) remains intact** for bot protection.
>
> Refer to **`/docs/phase-03/11-firebase-hosting-migration.md`** for the authoritative Firebase Hosting configuration (`firebase.json`, `.firebaserc`, CI workflow, security headers, caching, and SPA fallback).
