import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import styles from "@/components/assistance/assistance.module.css";

export default function MissingRequest() {
  return <main className={styles.page}><section className={styles.card}><h1>Permohonan tidak ditemukan</h1><p>Periksa nomor permohonan atau pilih permohonan dari riwayat akun Anda.</p><Link className={styles.secondary} href="/pendampingan"><ArrowLeft size={16}/> Kembali ke pendampingan</Link></section></main>;
}
