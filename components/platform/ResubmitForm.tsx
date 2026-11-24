"use client";

import { useActionState } from "react";
import { AlertCircle, RefreshCw } from "lucide-react";
import type { DocumentSpec, ServiceId } from "@/data/catalog";
import { resubmitApplicationAction, type PlatformFormState } from "@/lib/platform/actions";
import styles from "./platform.module.css";

const initialState: PlatformFormState = {};

export default function ResubmitForm({
  applicationId,
  serviceId,
  requiredDocuments,
}: {
  applicationId: string;
  serviceId: ServiceId;
  requiredDocuments: DocumentSpec[];
}) {
  const [state, action, pending] = useActionState(resubmitApplicationAction, initialState);

  return (
    <form action={action} className={styles.form} encType="multipart/form-data">
      <input type="hidden" name="applicationId" value={applicationId} />
      <input type="hidden" name="serviceId" value={serviceId} />

      <div className={styles.field}>
        <label htmlFor="resubmit-note">Penjelasan Perbaikan Revisi</label>
        <textarea
          id="resubmit-note"
          name="note"
          required
          minLength={5}
          maxLength={2000}
          rows={3}
          placeholder="Jelaskan dokumen atau data yang telah Anda perbaiki sesuai catatan petugas."
        />
      </div>

      {requiredDocuments.map((doc) => (
        <div key={doc.code} className={styles.field}>
          <label htmlFor={`rev_${doc.code}`}>
            Unggah Ulang: {doc.label} <span style={{ color: "#5c6f63", fontSize: 11.5 }}>(Opsional jika tidak direvisi)</span>
          </label>
          <input
            id={`rev_${doc.code}`}
            name={`doc_${doc.code}`}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
          />
          <small>{doc.acceptedFormats}</small>
        </div>
      ))}

      {state.message && (
        <div className={styles.alertError} role="alert">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{state.message}</span>
        </div>
      )}

      <button type="submit" className={styles.primary} disabled={pending}>
        <RefreshCw size={15} />
        {pending ? "Mengirim perbaikan…" : "Ajukan Ulang Permohonan"}
      </button>
    </form>
  );
}
