"use client";

import Image from "next/image";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  Building2,
  Compass,
  Eye,
  EyeOff,
  Landmark,
  Lock,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import type { InstitutionId } from "@/data/catalog";
import { locations } from "@/components/world/locations";
import {
  centralAdminAuthAction,
  centralCitizenAuthAction,
  centralSuperAdminAuthAction,
  type AuthActionState,
} from "@/lib/auth/actions";
import { institutionList, institutions } from "@/lib/platform/institutions";
import styles from "./portal.module.css";

export type PortalTab = "warga" | "admin" | "super";

const initialState: AuthActionState = {};

export default function CentralPortal({
  initialTab = "warga",
  initialMode = "masuk",
  initialInstitution = "dpmptsp",
  returnTo = "/",
}: {
  initialTab?: PortalTab;
  initialMode?: "masuk" | "daftar";
  initialInstitution?: InstitutionId;
  returnTo?: string;
}) {
  const [tab, setTab] = useState<PortalTab>(initialTab);
  const [citizenMode, setCitizenMode] = useState<"masuk" | "daftar">(initialMode);
  const [selectedInstitution, setSelectedInstitution] = useState<InstitutionId>(initialInstitution);
  const [showPassword, setShowPassword] = useState(false);

  const [citizenState, citizenAction, citizenPending] = useActionState(
    centralCitizenAuthAction,
    initialState,
  );
  const [adminState, adminAction, adminPending] = useActionState(
    centralAdminAuthAction,
    initialState,
  );
  const [superState, superAction, superPending] = useActionState(
    centralSuperAdminAuthAction,
    initialState,
  );

  const activeInst = institutions[selectedInstitution];

  return (
    <main className={styles.portalPage}>
      <div className={styles.stage}>
        {/* Left: Immersive Miniature 3D Village Preview */}
        <section className={styles.visualPane} aria-label="Identitas portal CIVITOWN">
          <div className={styles.visualContours} aria-hidden="true" />

          <div className={styles.visualTop}>
            <span className={styles.kicker}>
              <Compass size={13} aria-hidden="true" />
              Gerbang Autentikasi Terpadu · CIVITOWN
            </span>

            {tab === "warga" && (
              <>
                <h1>
                  Masuk ke Desa <em>Civitown.</em>
                </h1>
                <p className={styles.visualLead}>
                  Satu pintu akses menuju desa 3D interaktif, pengajuan legalitas UMKM, unggah
                  berkas persyaratan, serta pemantauan progres lintas instansi pemerintah.
                </p>
              </>
            )}

            {tab === "admin" && (
              <>
                <h1>
                  Workspace 3D <em>{activeInst.shortName}.</em>
                </h1>
                <p className={styles.visualLead}>
                  Lingkungan kerja administratif terisolasi untuk verifikasi berkas, tindak lanjut
                  permohonan, dan kendali gedung {activeInst.shortName} pada peta desa 3D.
                </p>
              </>
            )}

            {tab === "super" && (
              <>
                <h1>
                  Kendali Lintas <em>5 Instansi.</em>
                </h1>
                <p className={styles.visualLead}>
                  Pemantauan menyeluruh antrean perizinan, audit aktivitas verifikasi, dan akses
                  penuh seluruh gedung instansi pada lingkungan desa 3D CIVITOWN.
                </p>
              </>
            )}
          </div>

          <div className={styles.dioramaCard}>
            <div className={styles.dioramaImageWrap}>
              <Image
                src="/world/overview.webp"
                alt="Miniatur desa layanan digital CIVITOWN dengan lima gedung instansi"
                fill
                priority
                sizes="(max-width: 920px) 92vw, 560px"
                className={styles.dioramaImage}
              />
              <span className={styles.dioramaOverlayBadge}>
                <i />
                {tab === "admin"
                  ? `Fokus Otomatis · ${activeInst.code}`
                  : tab === "super"
                    ? "Mode Pengawasan · 5 Gedung Aktif"
                    : "Desa 3D Interaktif · 5 Instansi"}
              </span>
            </div>

            {tab === "admin" ? (
              <div className={styles.buildingPreview}>
                <Image
                  src={`/world/${activeInst.buildingId}.webp`}
                  alt={`Gedung ${activeInst.shortName}`}
                  width={112}
                  height={78}
                  className={styles.buildingThumb}
                />
                <div>
                  <h2>{activeInst.name}</h2>
                  <p>{activeInst.description}</p>
                </div>
              </div>
            ) : (
              <div className={styles.instStrip} aria-label="Lima instansi di Desa CIVITOWN">
                {[...institutionList]
                  .sort((a, b) => locations[a.buildingId].number.localeCompare(locations[b.buildingId].number))
                  .map((inst) => (
                  <span key={inst.id} className={styles.instPill}>
                    <span style={{ backgroundColor: locations[inst.buildingId].ink }}>
                      {locations[inst.buildingId].number}
                    </span>
                    {inst.shortName}
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className={styles.visualFooter}>
            <div className={styles.trustItem}>
              <strong>
                <ShieldCheck size={14} aria-hidden="true" /> Sesi Konsisten
              </strong>
              <span>Identitas & peran terjaga di seluruh halaman dan desa 3D.</span>
            </div>
            <div className={styles.trustItem}>
              <strong>
                <Lock size={14} aria-hidden="true" /> Isolasi Instansi
              </strong>
              <span>Kewenangan admin dibatasi ketat pada instansi terdaftar.</span>
            </div>
            <div className={styles.trustItem}>
              <strong>
                <Building2 size={14} aria-hidden="true" /> Desa Role-Aware
              </strong>
              <span>Kamera dan panel 3D menyesuaikan peran akun aktif Anda.</span>
            </div>
          </div>
        </section>

        {/* Right: Role-Based Authentication Form */}
        <section className={styles.formPane} aria-label="Formulir autentikasi CIVITOWN">
          <div className={styles.formHeader}>
            <span className={styles.formEyebrow}>
              <Lock size={13} aria-hidden="true" /> Verifikasi Identitas & Kewenangan
            </span>
            <h2>
              {tab === "warga"
                ? citizenMode === "daftar"
                  ? "Daftar Akun UMKM"
                  : "Masuk Masyarakat & UMKM"
                : tab === "admin"
                  ? "Masuk Admin Instansi"
                  : "Masuk Super Admin"}
            </h2>
            <p>
              {tab === "warga"
                ? "Gunakan akun warga untuk menjelajahi desa 3D, mengajukan perizinan, dan memantau status usaha."
                : tab === "admin"
                  ? "Pilih instansi tempat Anda bertugas lalu verifikasi dengan akun administrator resmi."
                  : "Masuk sebagai Koordinator Utama CIVITOWN untuk kendali lintas 5 instansi."}
            </p>
          </div>

          <div className={styles.roleTabs} role="tablist" aria-label="Pilih peran akses">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "warga"}
              className={styles.roleTab}
              onClick={() => {
                setTab("warga");
                setShowPassword(false);
              }}
            >
              <UserRound size={17} aria-hidden="true" />
              <span>Masyarakat / UMKM</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "admin"}
              className={styles.roleTab}
              onClick={() => {
                setTab("admin");
                setShowPassword(false);
              }}
            >
              <Landmark size={17} aria-hidden="true" />
              <span>Admin Instansi</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "super"}
              className={styles.roleTab}
              onClick={() => {
                setTab("super");
                setShowPassword(false);
              }}
            >
              <ShieldCheck size={17} aria-hidden="true" />
              <span>Super Admin</span>
            </button>
          </div>

          {/* TAB 1: MASYARAKAT / UMKM */}
          {tab === "warga" && (
            <div role="tabpanel" aria-label="Masuk atau daftar akun masyarakat">
              <div className={styles.modeSwitch} role="group" aria-label="Mode akun masyarakat">
                <button
                  type="button"
                  className={styles.modeBtn}
                  data-active={citizenMode === "masuk"}
                  onClick={() => setCitizenMode("masuk")}
                >
                  Masuk Akun
                </button>
                <button
                  type="button"
                  className={styles.modeBtn}
                  data-active={citizenMode === "daftar"}
                  onClick={() => setCitizenMode("daftar")}
                >
                  Daftar Baru
                </button>
              </div>

              <form action={citizenAction} className={styles.form} noValidate>
                <input type="hidden" name="mode" value={citizenMode} />
                <input type="hidden" name="kembali" value={returnTo} />

                {citizenState.message && (
                  <div className={styles.alertError} role="alert">
                    <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{citizenState.message}</span>
                  </div>
                )}

                {citizenMode === "daftar" && (
                  <div className={styles.field}>
                    <label htmlFor="portal-citizen-name">Nama Lengkap / Panggilan</label>
                    <input
                      id="portal-citizen-name"
                      name="name"
                      type="text"
                      required
                      autoComplete="name"
                      defaultValue={citizenState.values?.name ?? ""}
                      placeholder="Contoh: Dewi Lestari"
                    />
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="portal-citizen-username">Nama Pengguna</label>
                  <input
                    id="portal-citizen-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    defaultValue={citizenState.values?.username ?? ""}
                    placeholder="Contoh: warga.demo"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="portal-citizen-password">Kata Sandi</label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="portal-citizen-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete={citizenMode === "daftar" ? "new-password" : "current-password"}
                      placeholder={
                        citizenMode === "daftar"
                          ? "Minimal 10 karakter"
                          : "Masukkan kata sandi akun Anda"
                      }
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <button type="submit" className={styles.submitBtn} disabled={citizenPending}>
                  {citizenPending
                    ? "Memverifikasi..."
                    : citizenMode === "daftar"
                      ? "Buat Akun & Masuk ke Desa"
                      : "Masuk ke Desa CIVITOWN"}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: ADMIN INSTANSI */}
          {tab === "admin" && (
            <div role="tabpanel" aria-label="Masuk sebagai admin instansi">
              <form action={adminAction} className={styles.form} noValidate>
                {adminState.message && (
                  <div className={styles.alertError} role="alert">
                    <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{adminState.message}</span>
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="portal-admin-institution">Pilih Instansi Pemerintah</label>
                  <select
                    id="portal-admin-institution"
                    name="institutionId"
                    value={selectedInstitution}
                    onChange={(event) => setSelectedInstitution(event.target.value as InstitutionId)}
                  >
                    {institutionList.map((inst) => (
                      <option key={inst.id} value={inst.id}>
                        {inst.shortName} — {inst.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label htmlFor="portal-admin-username">Nama Pengguna Admin Instansi</label>
                  <input
                    id="portal-admin-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    defaultValue={adminState.values?.username ?? ""}
                    placeholder={`Contoh: ${activeInst.defaultAdminUsername}`}
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="portal-admin-password">Kata Sandi Admin</label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="portal-admin-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi administrator"
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className={styles.securityNote}>
                  <Lock size={14} aria-hidden="true" />
                  <span>
                    Pemilihan instansi di atas tidak memberikan hak akses otomatis. Server memverifikasi
                    kecocokan akun terhadap instansi <strong>{activeInst.shortName}</strong> yang terdaftar.
                  </span>
                </div>

                <button type="submit" className={styles.submitBtn} disabled={adminPending}>
                  {adminPending ? "Memverifikasi Instansi..." : `Masuk Workspace ${activeInst.shortName}`}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}

          {/* TAB 3: SUPER ADMIN */}
          {tab === "super" && (
            <div role="tabpanel" aria-label="Masuk sebagai Super Admin">
              <form action={superAction} className={styles.form} noValidate>
                {superState.message && (
                  <div className={styles.alertError} role="alert">
                    <AlertCircle size={16} aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }} />
                    <span>{superState.message}</span>
                  </div>
                )}

                <div className={styles.field}>
                  <label htmlFor="portal-super-username">Nama Pengguna Super Admin</label>
                  <input
                    id="portal-super-username"
                    name="username"
                    type="text"
                    required
                    autoComplete="username"
                    defaultValue={superState.values?.username ?? ""}
                    placeholder="Contoh: superadmin"
                  />
                </div>

                <div className={styles.field}>
                  <label htmlFor="portal-super-password">Kata Sandi Super Admin</label>
                  <div className={styles.passwordWrap}>
                    <input
                      id="portal-super-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      required
                      autoComplete="current-password"
                      placeholder="Masukkan kata sandi Super Admin"
                    />
                    <button
                      type="button"
                      className={styles.eyeBtn}
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                <div className={styles.securityNote}>
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span>
                    Super Admin memiliki kewenangan pengawasan lintas 5 instansi dan tercatat pada log
                    audit keamanan sistem CIVITOWN.
                  </span>
                </div>

                <button type="submit" className={styles.submitBtn} disabled={superPending}>
                  {superPending ? "Memverifikasi..." : "Masuk sebagai Super Admin"}
                  <ArrowRight size={16} aria-hidden="true" />
                </button>
              </form>
            </div>
          )}

          <div className={styles.formFooter}>
            <span>Ingin meninjau daftar layanan publik?</span>
            <Link href="/layanan">
              <BookOpen size={14} aria-hidden="true" />
              Direktori Layanan
              <ArrowRight size={13} aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
