"use client";

import { useActionState, useState } from "react";
import { AlertCircle, ArrowRight, Check, Eye, EyeOff, Send } from "lucide-react";
import { accountAction, newRequestAction, replyAction, type FormState } from "@/lib/assistance/actions";
import type { Role, Status } from "@/lib/assistance/store";
import styles from "./assistance.module.css";

const initial: FormState = {};
function ErrorMessage({ message }: { message?: string }) {
  return message ? <p className={styles.error} role="alert"><AlertCircle size={17} aria-hidden/>{message}</p> : null;
}

export function AccountForm({ register, back }: { register: boolean; back: string }) {
  const [state, action, pending] = useActionState(accountAction, initial);
  const [showPassword, setShowPassword] = useState(false);
  return <form className={styles.form} action={action}>
    <input type="hidden" name="mode" value={register ? "daftar" : "masuk"}/>
    <input type="hidden" name="kembali" value={back}/>
    {register && <label>Nama panggilan<input name="name" autoComplete="nickname" required minLength={2} maxLength={70} defaultValue={state.values?.name} placeholder="Nama yang akan dilihat petugas"/></label>}
    <div className={styles.field}><label htmlFor="ct-username">Nama pengguna</label><input id="ct-username" aria-describedby={register ? "ct-username-hint" : undefined} name="username" autoComplete="username" autoCapitalize="none" required minLength={3} maxLength={40} pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]*" defaultValue={state.values?.username} spellCheck={false}/>{register && <small id="ct-username-hint">3–40 karakter. Anda dapat memakai huruf, angka, titik, garis bawah, atau tanda hubung.</small>}</div>
    <div className={styles.field}><label htmlFor="ct-password">Kata sandi</label>
      <div className={styles.password}><input id="ct-password" name="password" type={showPassword ? "text" : "password"} required minLength={register ? 10 : 1} maxLength={128} autoComplete={register ? "new-password" : "current-password"} aria-describedby={register ? "ct-password-hint" : undefined}/>
        <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button>
      </div>{register && <small id="ct-password-hint">Gunakan minimal 10 karakter.</small>}
    </div>
    <ErrorMessage message={state.message}/>
    <button className={styles.primary} disabled={pending}>{pending ? "Memproses…" : register ? "Buat akun warga" : "Masuk ke akun"}<ArrowRight size={17} aria-hidden/></button>
  </form>;
}

export function RequestForm({ options, preset, actionKey }: { options: { id: string; title: string }[]; preset: string; actionKey: string }) {
  const [state, action, pending] = useActionState(newRequestAction, initial);
  return <form action={action} className={styles.form}>
    <input type="hidden" name="key" value={actionKey}/>
    <div className={styles.field}><label htmlFor="ct-service">Layanan</label><select id="ct-service" name="service" defaultValue={state.values?.service ?? preset} required>
      <option value="" disabled>Pilih layanan terkait</option>{options.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
    </select></div>
    <label>Topik permohonan<input name="subject" defaultValue={state.values?.subject} required minLength={5} maxLength={120} placeholder="Contoh: Memilih bidang usaha di OSS"/></label>
    <div className={styles.field}><label htmlFor="ct-request-body">Apa yang ingin Anda tanyakan?</label><textarea id="ct-request-body" aria-describedby="ct-private-fields" name="body" defaultValue={state.values?.body} required minLength={15} maxLength={3000} rows={5} placeholder="Ceritakan kebutuhan dan langkah yang sudah Anda coba."/><small id="ct-private-fields">Jaga privasi Anda. Hindari mencantumkan NIK, nomor dokumen, alamat lengkap, atau kata sandi.</small></div>
    <ErrorMessage message={state.message}/>
    <button className={styles.primary} disabled={pending}>{pending ? "Mengirim…" : "Kirim permohonan"}<Send size={16} aria-hidden/></button>
  </form>;
}

export function ReplyForm({ id, status, role, actionKey }: { id: string; status: Status; role: Role; actionKey: string }) {
  const [state, action, pending] = useActionState(replyAction, initial);
  const [intent, setIntent] = useState("balas");
  const needsMessage = intent === "balas" || intent === "perlu_info";
  return <form action={action} className={styles.form}>
    <input type="hidden" name="id" value={id}/><input type="hidden" name="status" value={status}/><input type="hidden" name="key" value={actionKey}/>
    <div className={styles.field}><label htmlFor="ct-intent">Tindakan</label><select id="ct-intent" name="tindakan" value={intent} onChange={(e) => setIntent(e.target.value)}>
      <option value="balas">Kirim balasan</option>
      {role === "petugas" && status !== "ditinjau" && <option value="ditinjau">Mulai peninjauan</option>}
      {role === "petugas" && status !== "perlu_info" && <option value="perlu_info">Minta klarifikasi warga</option>}
      <option value="selesai">Tandai permohonan selesai</option>
    </select></div>
    <label>{needsMessage ? "Pesan" : "Catatan (opsional)"}<textarea name="body" rows={4} required={needsMessage} minLength={needsMessage ? 2 : undefined} maxLength={3000} defaultValue={state.values?.body}/></label>
    {intent === "selesai" && <p className={styles.hint}>Percakapan akan ditutup. Riwayatnya tetap tersedia di ruang pendampingan.</p>}
    <ErrorMessage message={state.message}/>
    <button disabled={pending} className={styles.primary}>{pending ? "Menyimpan…" : intent === "balas" ? "Kirim balasan" : "Simpan perubahan"}<Check size={16} aria-hidden/></button>
  </form>;
}
