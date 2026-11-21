"use client";

import Link from "next/link";
import { RefreshCw } from "lucide-react";
import styles from "./assistance.module.css";

export default function AssistanceUnavailable({ reset }: { reset: () => void }) {
  return <main className={styles.page}><section className={styles.card} role="alert"><h1>Ruang pendampingan belum dapat dibuka</h1><p>Coba muat ulang halaman. Anda tetap dapat membaca panduan melalui direktori layanan.</p>
    <div className={styles.actions}><button type="button" className={styles.primary} onClick={reset}><RefreshCw size={16}/> Muat ulang</button><Link className={styles.secondary} href="/layanan">Direktori layanan</Link></div></section></main>;
}
