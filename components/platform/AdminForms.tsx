"use client";

import { useActionState, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Send,
} from "lucide-react";
import type { InstitutionId } from "@/data/catalog";
import {
  adminLoginAction,
  processApplicationActionHandler,
  verifyDocumentAction,
  type PlatformFormState,
} from "@/lib/platform/actions";
import { institutionList, type ApplicationStatus, type DocumentStatus } from "@/lib/platform/institutions";
import styles from "./platform.module.css";

const initialState: PlatformFormState = {};

export function AdminLoginForm({
  institutionId,
  placeholderUsername,
}: {
  institutionId: InstitutionId;
  placeholderUsername: string;
}) {
  const [state, action, pending] = useActionState(adminLoginAction, initialState);
  const [showPass, setShowPass] = useState(false);

  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="institutionId" value={institutionId} />
      <div className={styles.field}>
        <label htmlFor="admin-username">Nama Pengguna Admin</label>
        <input
          id="admin-username"
          name="username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          minLength={3}
          maxLength={40}
          placeholder={placeholderUsername}
        />
      </div>
      <div className={styles.field}>
        <label htmlFor="admin-password">Kata Sandi</label>
        <div style={{ position: "relative" }}>
          <input
            id="admin-password"
            name="password"
            type={showPass ? "text" : "password"}
            autoComplete="current-password"
            required
            style={{ paddingRight: 44 }}
          />
          <button
            type="button"
            onClick={() => setShowPass((v) => !v)}
            aria-label={showPass ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            style={{
              position: "absolute",
              top: 4,
              right: 4,
              width: 34,
              height: 34,
              border: 0,
              borderRadius: 7,
              background: "transparent",
              color: "#52645a",
              display: "grid",
              placeItems: "center",
            }}
          >
            {showPass ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </div>

      {state.message && (
        <div className={styles.alertError} role="alert">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{state.message}</span>
        </div>
      )}

      <button type="submit" className={styles.primary} disabled={pending} style={{ width: "100%" }}>
        {pending ? "Memverifikasi kredensial…" : "Masuk ke Dasbor Instansi"}
        <ArrowRight size={16} />
      </button>
    </form>
  );
}

export function DocumentVerifyForm({
  institutionId,
  documentId,
  currentStatus,
  currentNote,
}: {
  institutionId: InstitutionId;
  documentId: string;
  currentStatus: DocumentStatus;
  currentNote: string;
}) {
  const [state, action, pending] = useActionState(verifyDocumentAction, initialState);

  return (
    <form action={action} style={{ display: "grid", gap: 8, marginTop: 10 }}>
      <input type="hidden" name="institutionId" value={institutionId} />
      <input type="hidden" name="documentId" value={documentId} />
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
        <select
          name="decision"
          aria-label="Keputusan verifikasi dokumen"
          defaultValue={currentStatus === "menunggu" ? "terverifikasi" : currentStatus}
          style={{
            minHeight: 34,
            padding: "4px 10px",
            borderRadius: 8,
            border: "1px solid #bfcbbd",
            background: "#fffefa",
            fontSize: 12.5,
          }}
        >
          <option value="terverifikasi">Terverifikasi</option>
          <option value="perlu_revisi">Perlu Revisi</option>
          <option value="ditolak">Ditolak</option>
        </select>
        <input
          name="reviewNote"
          aria-label="Catatan verifikasi dokumen"
          defaultValue={currentNote}
          placeholder="Catatan verifikasi berkas (opsional)…"
          style={{
            flex: "1 1 200px",
            minHeight: 34,
            padding: "5px 10px",
            borderRadius: 8,
            border: "1px solid #bfcbbd",
            background: "#fffefa",
            fontSize: 12.5,
          }}
        />
        <button type="submit" className={styles.secondary} disabled={pending} style={{ minHeight: 34, padding: "5px 12px", fontSize: 12 }}>
          <Check size={14} /> {pending ? "Menyimpan…" : "Simpan"}
        </button>
      </div>
      {state.message && <span style={{ fontSize: 12, color: "#8c2e1c" }}>{state.message}</span>}
      {state.success && (
        <span style={{ fontSize: 12, color: "#1e6237", display: "inline-flex", alignItems: "center", gap: 4 }}>
          <CheckCircle2 size={13} /> {state.success}
        </span>
      )}
    </form>
  );
}

export function WorkflowProcessForm({
  institutionId,
  applicationId,
  currentStatus,
  suggestedNextInstitution,
}: {
  institutionId: InstitutionId;
  applicationId: string;
  currentStatus: ApplicationStatus;
  suggestedNextInstitution?: InstitutionId;
}) {
  const [state, action, pending] = useActionState(processApplicationActionHandler, initialState);
  const [selectedAction, setSelectedAction] = useState<string>(
    currentStatus === "disetujui" ? "terbit" : "ditinjau",
  );
  const otherInstitutions = institutionList.filter((i) => i.id !== institutionId);

  const needsNote = selectedAction === "perlu_revisi" || selectedAction === "ditolak";

  return (
    <form action={action} className={styles.form}>
      <input type="hidden" name="institutionId" value={institutionId} />
      <input type="hidden" name="applicationId" value={applicationId} />

      <div className={styles.field}>
        <label htmlFor="wf-action">Tindakan Pemrosesan</label>
        <select
          id="wf-action"
          name="action"
          value={selectedAction}
          onChange={(e) => setSelectedAction(e.target.value)}
        >
          {currentStatus !== "ditinjau" && <option value="ditinjau">Mulai Peninjauan (Under Review)</option>}
          <option value="perlu_revisi">Minta Revisi Pemohon (Request Revision)</option>
          <option value="diteruskan">Teruskan ke Instansi Lain (Forward Application)</option>
          {currentStatus !== "disetujui" && <option value="disetujui">Setujui Verifikasi (Approve)</option>}
          <option value="terbit">Terbitkan Dokumen / Rekomendasi Resmi (Issue Document)</option>
          <option value="ditolak">Tolak Permohonan (Reject)</option>
        </select>
      </div>

      {selectedAction === "diteruskan" && (
        <div className={styles.field}>
          <label htmlFor="wf-target">Instansi Tujuan Penerusan</label>
          <select
            id="wf-target"
            name="targetInstitutionId"
            defaultValue={
              suggestedNextInstitution && suggestedNextInstitution !== institutionId
                ? suggestedNextInstitution
                : otherInstitutions[0]?.id
            }
            required
          >
            {otherInstitutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.shortName} — {inst.name}
              </option>
            ))}
          </select>
          <small>
            Setelah diteruskan, antrean dan lencana notifikasi peta 3D akan otomatis berpindah ke instansi tujuan.
          </small>
        </div>
      )}

      <div className={styles.field}>
        <label htmlFor="wf-note">
          {needsNote ? "Alasan / Catatan Wajib untuk Pemohon" : "Catatan Verifikasi / Penerusan (Opsional)"}
        </label>
        <textarea
          id="wf-note"
          name="note"
          rows={3}
          required={needsNote}
          minLength={needsNote ? 5 : undefined}
          maxLength={1500}
          placeholder={
            selectedAction === "perlu_revisi"
              ? "Sebutkan dokumen atau informasi spesifik yang perlu diperbaiki pemohon…"
              : selectedAction === "diteruskan"
                ? "Tuliskan ringkasan hasil verifikasi awal untuk instansi tujuan…"
                : selectedAction === "terbit"
                  ? "Catatan pengesahan atau arahan tindak lanjut di portal resmi…"
                  : "Tuliskan catatan petugas (tercatat di riwayat permohonan)…"
          }
        />
      </div>

      {state.message && (
        <div className={styles.alertError} role="alert">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{state.message}</span>
        </div>
      )}

      <button
        type="submit"
        className={selectedAction === "ditolak" ? styles.danger : styles.primary}
        disabled={pending}
      >
        <Send size={15} />
        {pending
          ? "Memproses tindakan…"
          : selectedAction === "terbit"
            ? "Terbitkan Dokumen Resmi"
            : selectedAction === "diteruskan"
              ? "Teruskan ke Instansi Tujuan"
              : selectedAction === "perlu_revisi"
                ? "Kirim Permintaan Revisi"
                : selectedAction === "ditolak"
                  ? "Tolak Permohonan"
                  : selectedAction === "disetujui"
                    ? "Setujui Permohonan"
                    : "Simpan Status Peninjauan"}
      </button>
    </form>
  );
}
