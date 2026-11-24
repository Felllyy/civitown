import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronRight, Landmark, MapPin, ShieldCheck } from "lucide-react";
import { institutionList } from "@/lib/platform/institutions";
import { currentInstitutionAdmin } from "@/lib/platform/session";
import { ensureLocalPlatformSeed, getBuildingMapStats } from "@/lib/platform/store";
import styles from "@/components/platform/platform.module.css";

export const metadata: Metadata = {
  title: "Portal Admin Instansi",
  description: "Pilih instansi pemerintah CIVITOWN untuk masuk ke dasbor verifikasi dan pemrosesan perizinan sesuai kewenangan.",
};
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AdminPortalIndexPage() {
  await ensureLocalPlatformSeed();
  const [activeAdmin, mapStats] = await Promise.all([
    currentInstitutionAdmin(),
    Promise.resolve(getBuildingMapStats()),
  ]);

  return (
    <main className={styles.page}>
      <nav aria-label="Jejak navigasi" className={styles.crumb}>
        <Link href="/">Desa</Link>
        <ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">Portal Admin Instansi</span>
      </nav>

      <header className={styles.hero}>
        <div>
          <span className={styles.eyebrow}>
            <ShieldCheck size={14} /> Kontrol Akses Berbasis Instansi (RBAC)
          </span>
          <h1>Portal Instansi Pemerintah.</h1>
          <p>
            Setiap instansi memiliki halaman login, akun administrator, antrean permohonan, dan riwayat verifikasi tersendiri sesuai kewenangannya.
          </p>
        </div>
        {activeAdmin && (
          <Link href={`/admin/${activeAdmin.institutionId}`} className={styles.primary}>
            Lanjut ke Dasbor {activeAdmin.username} <ArrowRight size={15} />
          </Link>
        )}
      </header>

      <section className={styles.gridCards} aria-label="Daftar instansi pemerintah">
        {institutionList.map((inst) => {
          const stat = mapStats[inst.buildingId];
          const isCurrent = activeAdmin?.institutionId === inst.id;
          return (
            <article key={inst.id} className={styles.instCard}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <span className={styles.instChip} style={{ backgroundColor: inst.color }}>
                  <Landmark size={12} /> {inst.code}
                </span>
                <Image
                  src={`/world/${inst.buildingId}.webp`}
                  alt=""
                  width={76}
                  height={54}
                  style={{ objectFit: "contain" }}
                />
              </div>
              <h2 style={{ fontSize: 19, color: "#183e31", lineHeight: 1.2 }}>{inst.shortName}</h2>
              <p style={{ fontSize: 12.5, fontWeight: 600, color: "#4b6254" }}>{inst.name}</p>
              <p style={{ fontSize: 13, color: "#52645a", lineHeight: 1.5 }}>{inst.description}</p>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 4 }}>
                <div style={{ background: "#f2f6eb", border: "1px solid #d5e0cd", borderRadius: 9, padding: "8px 10px" }}>
                  <strong style={{ display: "block", fontSize: 18, fontFamily: "ui-monospace, monospace", color: "#183e31" }}>
                    {String(stat?.pendingApplications ?? 0).padStart(2, "0")}
                  </strong>
                  <span style={{ fontSize: 11, color: "#52645a" }}>Menunggu</span>
                </div>
                <div style={{ background: "#f2f6eb", border: "1px solid #d5e0cd", borderRadius: 9, padding: "8px 10px" }}>
                  <strong style={{ display: "block", fontSize: 18, fontFamily: "ui-monospace, monospace", color: "#183e31" }}>
                    {String(stat?.documentsToReview ?? 0).padStart(2, "0")}
                  </strong>
                  <span style={{ fontSize: 11, color: "#52645a" }}>Berkas verifikasi</span>
                </div>
              </div>

              <div style={{ fontSize: 12, color: "#566a5e", marginTop: 2 }}>
                {inst.phone} · {inst.serviceHours}
              </div>

              <div style={{ marginTop: "auto", paddingTop: 10, display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Link
                  href={isCurrent ? `/admin/${inst.id}` : `/admin/${inst.id}/login`}
                  className={styles.primary}
                  style={{ flex: 1 }}
                >
                  {isCurrent ? "Buka Dasbor" : "ADMIN LOGIN"} <ArrowRight size={14} />
                </Link>
                <Link
                  href={`/?lokasi=${inst.buildingId}`}
                  className={styles.secondary}
                  aria-label={`Lihat ${inst.shortName} di peta desa`}
                  title="Lihat di peta desa"
                  style={{ paddingInline: 11 }}
                >
                  <MapPin size={15} />
                </Link>
              </div>
            </article>
          );
        })}
      </section>
    </main>
  );
}
