# CIVITOWN — Development Progress & Handoff

## Current Status
CIVITOWN is an integrated **role-aware 3D UMKM licensing & multi-institution government service platform** fronted by a **Central Authentication Portal (`/masuk`)**, unified server-verified RBAC/IBAC session architecture, a **Role-Aware 3D Village environment**, citizen UMKM dashboard (`/dasbor`), 5 isolated Institution Admin dashboards (`/admin/[institution]`), and a cross-institution **Super Admin dashboard (`/admin/super`)**.

## Seven service buildings

Each directory service has its own selectable building, thumbnail, map pin and camera destination. The original five locations retain their numbers. Balai Tata Ruang (06) serves PBG and spatial planning. Rumah Lingkungan (07) serves SPPL. Both stand on the northern terrace.

The five institution dashboards aggregate their buildings. For example, DPMPTSP manages Pusat Perizinan and Balai Informasi. An application appears at the building handling its current review stage.

## Unified Auth, Central Portal & Role-Aware 3D Village

### 1. Root-Cause Fix for Admin → Citizen Role Reversion
- **Root Cause Identified**:
  1. Two separate, independent cookies (`civitown_sid` and `civitown_admin_sid`) previously did not mutually exclude or clear each other on login/logout.
  2. `app/layout.tsx`, `components/navigation/Header.tsx`, `app/page.tsx`, and `components/home/Explorer.tsx` never read the active admin session—causing clicking `"Jelajahi Desa"` (`/`) while logged in as an admin to render the public/citizen view and drop admin navigation state.
- **Architectural Fix (`lib/auth/`)**:
  - `lib/auth/types.ts`: Shared `AuthIdentity`, `AuthRole` (`warga | petugas | admin_instansi | super_admin`), `AuthPermissions`, and authorization helpers (`canManageInstitution`, `canManageBuilding`, `isBuildingLockedForAuth`, `homePathForAuth`).
  - `lib/auth/session.ts`: Single server-side source of truth (`getCurrentAuth()`) verifying HTTP-only cookies against SQLite (`civitown_super_sid`, `civitown_admin_sid`, `civitown_sid`) with strict single-session mutual exclusion (`clearAllAuthCookies()` wipes all 3 cookies & revokes DB tokens on every login switch and logout).
  - `lib/auth/context.tsx`: `<AuthProvider initialAuth={auth}>` hydrated from `app/layout.tsx` and refreshed via `revalidatePath("/", "layout")` on every auth Server Action.
  - `components/navigation/Header.tsx`: Fully role-aware desktop & mobile navigation with active institution/role identity badge and unified `Keluar` logout (no citizen links shown to admins; no admin controls shown to citizens).

### 2. Central Authentication Portal (`/masuk`)
- Entry point `/` redirects unauthenticated visitors to `/masuk` (preserving `?lokasi=...` via validated `kembali` path).
- Split-stage editorial design with CIVITOWN's miniature 3D village preview (`/world/overview.webp` + dynamic institution building preview `/world/[buildingId].webp`) and 3 role tabs:
  - **Masyarakat / UMKM** (Masuk & Daftar Baru)
  - **Admin Instansi** (5 existing institutions: `DPMPTSP`, `Dinas Koperasi & UMKM`, `Dinas Kesehatan`, `Dinas Lingkungan Hidup`, `Dinas PUPR` — strict server DB check verifies credentials match the registered institution; dropdown selection alone never grants access)
  - **Super Admin** (cross-institution governance via `super_admins` & `super_admin_sessions` tables in `lib/platform/store.ts`)

### 3. Role-Aware 3D Village (`components/home/Explorer.tsx`, `components/world/`)
- **Masyarakat / UMKM (`warga`)**: Citizens can explore all seven service buildings and see counters for their own submissions.
- **Admin Instansi (`admin_instansi`)**:
  - Camera automatically focuses on their institution’s primary building on entering `/`.
  - Buildings managed by the institution show an emerald highlight, live review counters and a dashboard shortcut.
  - Buildings managed by other institutions are visually dimmed in Three.js (`#9ba59f`, higher roughness) with `🔒 Terkunci` pin indicators.
  - Clicking a locked building opens a read-only public info panel with an informative `"Di Luar Kewenangan Instansi"` banner, disabled management control (`Kelola Terkunci`), zero leaked queue counts, and a 1-click return button to their own building.
- **Super Admin (`super_admin`)**: Full unlocked access to all seven buildings with live counters and direct links to `/admin/[institution]` and `/admin/super`.

### 4. Full-Stack RBAC + IBAC Enforcement & Super Admin (`/admin/super`, `/api/*`)
- Protected APIs:
  - `GET /api/auth/me` (`401` unauthenticated, `200` with verified `AuthIdentity`)
  - `GET /api/admin/[institution]/applications` (`401` unauthenticated, `403` cross-institution or citizen, `200` authorized admin or Super Admin)
  - `GET /api/map-stats` (`401` unauthenticated; role-scoped via `getScopedBuildingMapStats` so institution admins receive `locked: true` and `0` counts for other institutions, and citizens only receive their own active submission counts)
  - `GET /api/documents/[id]` & `GET /api/issued/[id]` updated to unified `getCurrentAuth()` supporting citizen owner, authorized institution admin, and Super Admin.
- Super Admin dashboard (`/admin/super`): Global KPIs, 5 institution cards, cross-institution application review table, and security audit log; strictly blocks non-Super-Admin roles.
- Responsive fix in `components/platform/platform.module.css` (`minmax(0, 1fr)` & `min-width: 0`) eliminating mobile horizontal overflow on data tables.

## Complete UI/UX Architectural Transformation (Reference-Inspired Editorial System)
- **Full-Viewport 3D Showcase Architecture (`app/page.tsx`, `app/home.css`, `components/home/Explorer.tsx`)**:
  - Transformed `/` into a full-viewport (`calc(100dvh - 24px)`) rounded architectural canvas with integrated floating pill top navigation (`Header.tsx` overlay mode with mathematical desktop centering & scrolled brand pill backdrop), left vertical floating utility dock (`SidebarRail.tsx` with 6 citizen shortcuts `Beranda`, `Jelajahi Desa`, `Direktori Layanan`, `Pendampingan`, `Riwayat Pengajuan`, `Akun`, dark hover tooltips, and live state sync), subtle left sky mist veil, and 3 distinct interaction states:
    1. **Homepage Showcase State (`data-state="showcase"`)**: Two-line editorial headline (`Satu Desa. / Beragam Layanan.`), asymmetrical right-center 3D framing with free wheel page-scrolling, and 3 floating bottom bento cards (Featured Building spotlight, live SQLite metrics strip, dark obsidian-pine CTA card).
    2. **Village Exploration State (`data-state="explore"`)**: Collapses hero headline & bottom bento dock smoothly, glides the 3D village to center full-bleed with wheel zoom active, opens `Denah desa`, and provides `Ringkasan Beranda` return pill.
    3. **Building Focus State (`data-state="focus"`)**: Glides camera right-offset on desktop so the focused 3D building stands cleanly beside the floating institutional detail card (`left: 98px`), with `‹ 1/7 ›` tour controls and full RBAC/IBAC authority badges.
- **Enhanced 3D Studio Presentation (`components/world/Interactive.tsx`, `components/world/village.module.css`)**:
  - Warm ivory/golden procedural PMREM studio lighting, tuned 3-point sunlit/dusk light rig, specular canal water vs matte roof material separation, desktop asymmetrical showcase/explore/focus camera choreography, and compact numbered circle pins below `860px` container width for zero tablet/mobile pin collisions.
- **Asymmetrical Below-the-Fold & Cohesive Subpages**:
  - Replaced uniform 3-card grid below the fold with an asymmetrical editorial bento (lead NIB card + stacked UMKM/SPP-IRT duo + numbered architectural directory index rows `04`–`07` + dark obsidian-pine callout).
  - Polished `/masuk` split-stage above-the-fold framing (`portal.module.css`), mobile scrollable tabs & balanced 5th KPI card on `/dasbor` & `/admin/*` (`platform.module.css`), bulletproof single-chevron institution filter on `/layanan` (`Directory.tsx`, `services.module.css`), and styled `app/not-found.tsx`.

## Verification Results (Latest Run)
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`next typegen && tsc --noEmit`): **Passed**
- `npm test` (`lib/assistance/workflow.test.mjs`, `lib/platform/map-stats.test.mjs`): **Passed** (2/2)
- `npm run build` (`next build`): **Passed**
- `npx playwright test` (`tests/auth-rbac.spec.ts`, `tests/platform.spec.ts`, `tests/village.spec.ts`, `tests/assistance.spec.ts`): **Passed** (9/9, covering all 7 3D buildings, 3 homepage states, RBAC/IBAC isolation, and no-JS directory search)
- Live multi-viewport visual QA (`1440×900`, `1280×800`, `820×1180`, `390×844` on `http://localhost:3000`): Verified Showcase State, Exploration State, Building Focus State, below-the-fold editorial content, `/masuk`, `/layanan`, `/dasbor`, and Admin DPMPTSP `/admin/dpmptsp` & `/` with zero pin overlaps, zero horizontal overflow, and zero console/page errors.

## Operator Provisioning
- Local development (`NODE_ENV !== "production"`) auto-seeds demo accounts (`warga.demo`, 5 institution admins, and `superadmin`) plus sample UMKM applications on first run.
- Production provisioning: `CIVITOWN_ADMIN_BOOTSTRAP_PASSWORD=... CIVITOWN_SUPER_ADMIN_PASSWORD=... node scripts/provision-institution-admins.mjs` (and `scripts/provision-staff.mjs`).
