import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, LogOut, MessagesSquare, UserRound } from "lucide-react";
import { AccountForm } from "@/components/assistance/Forms";
import { Breadcrumb } from "@/components/assistance/Shared";
import styles from "@/components/assistance/assistance.module.css";
import { currentAccount, returnPath } from "@/lib/assistance/session";
import { logoutAction } from "@/lib/assistance/actions";
import { listRequests } from "@/lib/assistance/store";

export const metadata: Metadata = { title: "Akun" };
export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ mode?: string; kembali?: string }> }) {
  const [account, query] = await Promise.all([currentAccount(), searchParams]);
  const back = returnPath(query.kembali);
  const register = query.mode === "daftar";
  if (account) {
    const requests = listRequests(account);
    return <main className={styles.page}><Breadcrumb current="Akun"/>
      <div className={styles.intro}><span className={styles.eyebrow}><UserRound size={14}/> Akun CIVITOWN</span><h1>Halo, {account.name}.</h1><p>Kelola akses ke ruang pendampingan Anda.</p></div>
      <section className={styles.accountSummary}><div className={styles.userStamp}><UserRound size={36}/></div>
        <div className={styles.profileText}><h2>{account.name}</h2><p>@{account.username} · {account.role === "petugas" ? "Petugas CIVITOWN" : "Akun warga"}</p></div>
        <form action={logoutAction}><button className={styles.secondary}>Keluar <LogOut size={16}/></button></form>
      </section>
      {account.role === "warga" && (
        <div className={styles.profileNext}><BadgeCheck size={22}/><div><h2>Dasbor UMKM & Perizinan</h2><p>Kelola profil usaha, ajukan perizinan, pantau status, dan unduh dokumen resmi Anda.</p></div><Link className={styles.primary} href="/dasbor">Buka dasbor UMKM <ArrowRight size={16}/></Link></div>
      )}
      <div className={styles.profileNext}><MessagesSquare size={22}/><div><h2>Ruang pendampingan</h2><p>{requests.length} permohonan {account.role === "petugas" ? "di antrean dan riwayat." : "di riwayat Anda."}</p></div><Link className={styles.secondary} href="/pendampingan">Buka ruang <ArrowRight size={16}/></Link></div>
    </main>;
  }
  const switchUrl = "/akun?" + new URLSearchParams({ mode: register ? "masuk" : "daftar", kembali: back });
  return <main className={styles.page}><Breadcrumb current="Akun"/>
    <div className={styles.authLayout}>
      <aside className={styles.authArt}>
        <div className={styles.authTag}><MessagesSquare size={18}/> Ruang pendampingan</div>
        <div className={styles.tickets} aria-hidden><div className={styles.ticketBack}/><div className={styles.ticketFront}><i/><b/><b/><b/><span><BadgeCheck size={36} strokeWidth={1.6}/></span></div></div>
        <div className={styles.authDescription}><h2>Pendampingan untuk usaha Anda.</h2><p>Diskusikan langkah perizinan dengan petugas CIVITOWN dan simpan riwayatnya dalam satu akun.</p></div>
      </aside>
      <section className={styles.authForm}><span className={styles.eyebrow}><UserRound size={14}/> Akun CIVITOWN</span>
        <h1>{register ? "Buat akun warga" : "Selamat datang"}</h1>
        <p>{register ? "Gunakan nama panggilan dan pilih nama pengguna untuk mengakses pendampingan." : "Masuk untuk mengajukan pendampingan atau membaca balasan petugas."}</p>
        <AccountForm key={register ? "register" : "login"} register={register} back={back}/>
        <p className={styles.switch}>{register ? "Sudah punya akun?" : "Belum punya akun?"} <Link href={switchUrl}>{register ? "Masuk" : "Daftar sebagai warga"}</Link></p>
      </section>
    </div>
  </main>;
}
