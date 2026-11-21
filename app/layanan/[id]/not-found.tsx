import Link from "next/link";
import { ArrowLeft, BookOpen } from "lucide-react";
import styles from "@/components/services/services.module.css";

export default function MissingGuide() {
  return (
    <main className={styles.page} id="main-content">
      <div className={styles.empty}>
        <BookOpen size={32} strokeWidth={1.4} aria-hidden="true" />
        <h1>Panduan tidak ditemukan</h1>
        <p>Cari layanan melalui direktori untuk melihat panduan yang tersedia.</p>
        <Link className={styles.primary} href="/layanan"><ArrowLeft size={16} aria-hidden="true" />Buka direktori</Link>
      </div>
    </main>
  );
}
