# CIVITOWN — Development Progress & Handoff

## Current Status
Production-ready, visually polished, and fully verified across lint, TypeScript, unit tests, production build, isolated production smoke tests, and Playwright E2E tests (desktop & mobile).

## What Is Complete

### 1. Interactive 3D Indonesian Government-Service Village (`components/world/`)
- **Original 3D Model (`public/world/village.glb`)**: 947 KB Meshopt-compressed diorama generated from Blender (`components/world/model/*.py`) featuring 5 interactive UMKM public-service buildings (`Pusat Perizinan`, `Sentra UMKM`, `Layanan Pangan`, `Paviliun Halal`, `Balai Informasi`), alun-alun fountain, irrigation canal with bridges, rice paddies, tropical landscaping, citizens, vehicles, and swaying reeds.
- **Lighting, Materials & Atmosphere (`Interactive.tsx`, `Atmosphere.tsx`)**:
  - Procedural `PMREMGenerator` studio-sky environment map + multi-light directional/hemisphere/rim rig with soft 2048px PCF shadows.
  - Smooth **Siang / Senja** (daylight / golden-hour dusk) atmosphere toggle with warm twilight lighting, adapted stage backdrop, and glowing amber halos on all 12 street lamps (`LampGlow`).
  - Procedural GPU-light effects with full unmount disposal and zero raycast interference: architectural `SelectionBeacon` around hovered/selected buildings, `FountainSpray`, `CanalGlints`, drifting `CloudShadows`, and soaring `Birds` (*kuntul* flock).
- **Village Motion & Camera (`movement.ts`, `Interactive.tsx`)**:
  - Smooth ease-in/out citizen walks with turnaround interpolation and idle breathing/glancing for stationary citizens; smoother vehicle cornering and subtle suspension bob.
  - Calibrated overview framing (no clipped palm tops), damped orbit/pan/zoom, click-to-focus, north compass alignment (`Luruskan arah utara`), camera reset, and smooth 2D-poster-to-3D crossfade (`Village.tsx`, `village.module.css`).
  - HUD-aware pin visibility (`data-visible` / `data-receded`) so off-focus pins never collide with status badges, compass, or toolbar controls.

### 2. UI/UX, Navigation & Responsive Polish (`components/home/`, `components/navigation/`, `app/`)
- **Building Panel & Tour (`Explorer.tsx`, `app/home.css`)**: Animated floating panel (desktop) / bottom sheet (mobile) with numbered agency badges, concise preparation details, guide & official portal links, keyboard/button prev-next building tour (`1/5`–`5/5`), and synchronized status bar.
- **Minimap (`LocationMenu.tsx`)**: Top-down SVG village plan with canal, bridges, rice terraces, alun-alun, building footprints, synchronized active pin state, and click-outside dismissal.
- **Responsive Fixes & Global Polish**:
  - Fixed mobile `/akun` card overlap where the ticket illustration collided with the heading (`components/assistance/assistance.module.css`).
  - Sticky frosted header (`app/globals.css`), active-route mobile navigation indicator (`Header.tsx`), frosted compass badge, and subtle micro-interactions respecting `prefers-reduced-motion`.

### 3. Public-Service Guides & Persistent Assistance Workflow
- **Non-3D Accessibility**: Full 2D illustrated fallback when WebGL is unavailable, searchable `/layanan` directory (works even with JavaScript disabled), and 5 statically generated guides (`/layanan/[id]`) with verified official government portal links (`data/catalog.ts`).
- **Assistance & Auth (`lib/assistance/`, `app/pendampingan/`, `app/akun/`)**: Scoped citizen & staff accounts (`scrypt` password hashing, `httpOnly` `sameSite: lax` sessions, login throttling), persistent SQLite (`node:sqlite`, WAL mode) storage, citizen submission/replies, and staff review/clarification/resolution dashboard.

## Verification Results (Latest Run)
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`next typegen && tsc --noEmit`): **Passed**
- `npm test` (`lib/assistance/workflow.test.mjs`): **Passed** (1/1)
- `npm run build` (`next build`): **Passed** (all static & dynamic routes compiled cleanly)
- `npm run test:e2e` (`playwright test` against isolated production `next start`): **Passed** (6/6 — covers citizen/staff consultation E2E, all 5 3D buildings, zoom/north/reset, siang/senja toggle, minimap sync, tour prev/next, fullscreen, 2D fallback, directory search/history, JS-disabled search, and mobile layout/non-overlap checks)
- Production smoke test (`next start` on isolated DB): **Passed** (HTTP 200 across `/`, `/layanan`, all 5 `/layanan/[id]`, `/pendampingan`, `/akun`, `village.glb`, `overview.webp`, `compact.webp`, plus security headers verified)

## Deployment Readiness & Current Blockers
- **Ready**: Build succeeds cleanly, `.env.example` documents `CIVITOWN_DB_PATH` and staff provisioning vars (`scripts/provision-staff.mjs`), `next.config.ts` sets strict security headers, and `package.json` pins `node >=24.12.0 <25`.
- **Hosting Requirement**: `lib/assistance/store.ts` uses Node 24's local `node:sqlite` (`CIVITOWN_DB_PATH`). Deploy on a Node 24 host with a **persistent writable volume** (e.g., Docker/VPS, Railway volume, Fly.io volume, Render disk), **or** migrate `lib/assistance/store.ts` to a managed database (e.g., Turso/LibSQL or Postgres) before deploying to ephemeral serverless platforms (Vercel/Netlify).
- **Live Deploy Blocked Locally**: No `git remote` is configured, no cloud CLI (`vercel`, `netlify`, `flyctl`, `railway`) is authenticated locally, and Marketplace deployment plugins require user sign-in.

## Out of Scope / Deferred
- **CIVI Chatbot**: Explicitly deferred per project instructions (not implemented).
