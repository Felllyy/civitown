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

## Verification Results (Latest Run)
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`next typegen && tsc --noEmit`): **Passed**
- `npm test` (`lib/assistance/workflow.test.mjs`): **Passed** (1/1)
- `npm run build` (`next build`): **Passed**
- `npx playwright test` (`tests/auth-rbac.spec.ts`, `tests/platform.spec.ts`, `tests/village.spec.ts`, `tests/assistance.spec.ts`): **Passed** (8/8, covering all 12 auth/RBAC/3D scenarios)
- Live browser visual inspection (`1440×900` desktop & `390×844` mobile on `http://localhost:3000`): Verified `/masuk`, admin DPMPTSP `/` (auto-focus, highlight, locked building dimming & panel, reload persistence), `/admin/super`, and mobile `390×844` zero horizontal overflow with 0 console/page errors.

## Operator Provisioning
- Local development (`NODE_ENV !== "production"`) auto-seeds demo accounts (`warga.demo`, 5 institution admins, and `superadmin`) plus sample UMKM applications on first run.
- Production provisioning: `CIVITOWN_ADMIN_BOOTSTRAP_PASSWORD=... CIVITOWN_SUPER_ADMIN_PASSWORD=... node scripts/provision-institution-admins.mjs` (and `scripts/provision-staff.mjs`).
