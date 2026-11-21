import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Map } from "lucide-react";
import Directory from "@/components/services/Directory";
import { agencies, categories } from "@/data/catalog";
import styles from "@/components/services/services.module.css";

export const metadata: Metadata = {
  title: "Direktori Layanan",
  description: "Temukan panduan NIB, pendampingan UMKM, SPP-IRT, sertifikasi halal, dan rujukan resmi untuk usaha Anda.",
};

type Query = Promise<Record<string, string | string[] | undefined>>;

export default async function DirectoryPage({ searchParams }: { searchParams: Query }) {
  const params = await searchParams;
  const get = (key: string) => typeof params[key] === "string" ? params[key] as string : "";
  const initial = {
    q: get("q"),
    kategori: categories.find((category) => category === get("kategori")) || "",
    instansi: Object.hasOwn(agencies, get("instansi")) ? get("instansi") : "",
  };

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
      <Directory initial={initial} key={JSON.stringify(initial)} />
    </main>
  );
}
