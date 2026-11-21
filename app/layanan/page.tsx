import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Map } from "lucide-react";
import Directory from "@/components/services/Directory";
import styles from "@/components/services/services.module.css";

export const metadata: Metadata = {
  title: "Direktori Layanan",
  description: "Temukan panduan NIB, pendampingan UMKM, SPP-IRT, sertifikasi halal, dan rujukan resmi untuk usaha Anda.",
};

type Search = Record<string, string | string[] | undefined>;

export default async function DirectoryPage({ searchParams }: { searchParams: Promise<Search> }) {
  const query = await searchParams;
  const initial = new URLSearchParams();
  for (const key of ["q", "instansi", "kategori"]) {
    const entry = query[key];
    const value = Array.isArray(entry) ? entry[0] : entry;
    if (value) initial.set(key, value);
  }

  return (
    <main className={styles.page} id="main-content">
      <nav aria-label="Jejak navigasi" className={styles.breadcrumb}>
        <Link href="/">Desa</Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">Direktori layanan</span>
      </nav>
      <header className={styles.directoryIntro}>
        <div>
          <h1>Direktori layanan<span>.</span></h1>
          <p>Pilih panduan sesuai kebutuhan usaha Anda, dari mengurus NIB hingga menyiapkan sertifikasi produk.</p>
        </div>
        <Link href="/" className={styles.mapLink}><Map size={17} aria-hidden="true" />Lihat peta desa</Link>
      </header>
      <Directory initialSearch={initial.toString()} />
    </main>
  );
}
