# CIVITOWN — Development Progress & Handoff

## Current Status
CIVITOWN has been extended from an interactive UMKM information & assistance village into a **full, integrated UMKM licensing and multi-institution administrative platform**, while preserving the existing 3D village landing page, visual identity, typography, non-3D directory, and assistance workflow.

## Implemented Capabilities

### 1. Centralized Database & Strict Multi-Institution RBAC (`lib/platform/`)
- **Centralized SQLite Schema (`lib/platform/store.ts`)**: Extends the existing `CIVITOWN_DB_PATH` SQLite database (`node:sqlite`, WAL mode) with all platform entities alongside existing `accounts`, `sessions`, `requests`, and `events`:
  - `user_profiles`, `institutions`, `institution_admins`, `admin_sessions`, `admin_login_attempts`, `businesses`, `licensing_requirements`, `workflow_stages`, `applications`, `application_documents`, `application_history`, `notifications`, `issued_documents`, `audit_logs`.
- **Separate Institution Authentication & RBAC (`lib/platform/session.ts`)**: Dedicated `httpOnly` cookie (`civitown_admin_sid`) strictly bound to one `institutionId`, rate-limited scrypt auth, and server-enforced cross-institution isolation (e.g., DPMPTSP admins cannot access Dinas Kesehatan's internal dashboard or act on applications assigned to other institutions).
- **Secure Document Uploads & Issued Certificates (`app/api/documents/[id]/route.ts`, `app/api/issued/[id]/route.ts`)**: Stores uploaded PDF/JPG/PNG/WebP files (max 5 MB) outside `public/` with auth-gated download checks; generates printable/downloadable official CIVITOWN certificates/recommendation letters with verification codes, validity dates, and transparent legal notes when external OSS/BPOM/SIHALAL/SIMBG completion applies.

### 2. Upgraded Interactive 3D Map (`components/world/`, `components/home/Explorer.tsx`, `app/api/map-stats/route.ts`)
- **Live Dynamic Floating Notification Badges**: Every 3D building displays live database-driven counters (`01 Menunggu` on desktop; compact numeric corner badges on mobile) backed by SQLite and refreshed via `/api/map-stats`. Counters update dynamically as applications are submitted, forwarded, or processed.
- **Expanded Institution Panel**: Clicking any building opens its institution details (full institution name, description, live pending application & document review counters, internal service links, collapsible contact & hours, `Buka panduan`, and dedicated **`ADMIN LOGIN`** button for that institution).

### 3. Internal Service Workflows (`data/catalog.ts`, `app/layanan/[id]/page.tsx`, `components/platform/ServiceApplicationForm.tsx`)
- Replaced external portal redirects on service cards with internal CIVITOWN service workflow pages across 7 services:
  - `perizinan` (NIB / OSS — DPMPTSP), `umkm` (Pendampingan UMKM — Dinas Koperasi & UMKM), `pangan` (SPP-IRT — Dinas Kesehatan), `halal` (Sertifikasi Halal — Fasilitasi UMKM/DLH + Rujukan SIHALAL BPJPH), `bangunan` (Persyaratan Bangunan PBG/SLF — Dinas PUPR), `lingkungan` (Persetujuan Lingkungan SPPL — Dinas Lingkungan Hidup), and `informasi` (KBLI & Pemetaan Perizinan — DPMPTSP).
- Each page includes eligibility, required documents checklist, configurable risk/KBLI workflow preview, inline multi-file application form, live citizen application status, and honest official referral handoffs for legally national systems (OSS, SPPIRT BPOM, SIHALAL BPJPH, SIMBG, Amdalnet).

### 4. Public Citizen UMKM Dashboard & Real-Time Tracking (`app/dasbor/`, `app/dasbor/permohonan/[id]/page.tsx`)
- **6 Integrated Sections**: Overview KPIs, My Business (`Usaha Saya` — create/edit UMKM profiles with KBLI & risk classification), Licensing Services, Application Tracking, Document Center (uploaded & issued documents with download), and Notifications (unread count + mark read).
- **Real-Time Tracking & Revision Resubmission**: 8 statuses (`diajukan`, `ditinjau`, `perlu_revisi`, `diajukan_ulang`, `diteruskan`, `disetujui`, `ditolak`, `terbit`), visual stage progress timeline, timestamped officer history, and inline revision resubmission upload form.

### 5. Five Separate Institution Admin Dashboards (`app/admin/`)
- Portal directory (`/admin`) + isolated login & dashboard per institution:
  1. `/admin/dpmptsp/login` & `/admin/dpmptsp` (**DPMPTSP**)
  2. `/admin/dinas-umkm/login` & `/admin/dinas-umkm` (**Dinas Koperasi & UMKM**)
  3. `/admin/dinkes/login` & `/admin/dinkes` (**Dinas Kesehatan**)
  4. `/admin/dlh/login` & `/admin/dlh` (**Dinas Lingkungan Hidup**)
  5. `/admin/pupr/login` & `/admin/pupr` (**Dinas PUPR**)
- Full application verification workspace (`/admin/[institution]/permohonan/[id]`): per-document verify/revise/reject, workflow actions (Review, Request Revision, Forward to another institution, Approve, Reject, Issue Official Document), and institution audit logs.

## Verification Results (Latest Run)
- `npm run lint` (`eslint .`): **Passed** (0 errors, 0 warnings)
- `npm run typecheck` (`next typegen && tsc --noEmit`): **Passed**
- `npm test` (`lib/assistance/workflow.test.mjs`): **Passed** (1/1)
- `npm run build` (`next build`): **Passed**
- `npm run test:e2e` (`playwright test` — 7 specs including `tests/platform.spec.ts`, `tests/village.spec.ts`, `tests/assistance.spec.ts`): **Passed** (7/7)
- Live browser visual inspection (`1440×900` desktop & `390×844` mobile): Verified 3D map with dynamic badges, expanded institution panel, `/layanan/bangunan`, `/admin`, `/admin/dpmptsp`, `/dasbor`, and mobile responsive layout.

## Operator Provisioning
- Local development auto-seeds sample UMKM applications and demo accounts on an empty DB (`NODE_ENV !== "production"`).
- In production, provision the 5 institution admin accounts using `CIVITOWN_ADMIN_BOOTSTRAP_PASSWORD` with `node scripts/provision-institution-admins.mjs` (and staff accounts with `scripts/provision-staff.mjs`).
