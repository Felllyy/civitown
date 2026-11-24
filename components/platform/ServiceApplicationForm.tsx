"use client";

import { useActionState, useState } from "react";
import { AlertCircle, CheckCircle2, FileUp, Send } from "lucide-react";
import type { DocumentSpec, ServiceId } from "@/data/catalog";
import { submitApplicationAction, type PlatformFormState } from "@/lib/platform/actions";
import {
  businessCategories,
  businessScaleLabels,
  institutions,
  kbliPresets,
  resolveWorkflowStages,
  riskLevelLabels,
  type RiskLevel,
} from "@/lib/platform/institutions";
import type { BusinessRecord } from "@/lib/platform/store";
import styles from "./platform.module.css";

const initialState: PlatformFormState = {};

export default function ServiceApplicationForm({
  serviceId,
  serviceTitle,
  requiredDocuments,
  businesses,
}: {
  serviceId: ServiceId;
  serviceTitle: string;
  requiredDocuments: DocumentSpec[];
  businesses: BusinessRecord[];
}) {
  const [state, action, pending] = useActionState(submitApplicationAction, initialState);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(
    businesses[0]?.id ?? "__new__",
  );
  const [newRisk, setNewRisk] = useState<RiskLevel>("rendah");
  const [newKbli, setNewKbli] = useState<string>("10792");
  const [newKbliTitle, setNewKbliTitle] = useState<string>("Industri Kue Basah & Makanan Ringan");

  const activeBusiness = businesses.find((b) => b.id === selectedBusinessId);
  const activeRisk: RiskLevel = activeBusiness ? activeBusiness.riskLevel : newRisk;
  const activeKbli = activeBusiness ? activeBusiness.kbliCode : newKbli;
  const computedStages = resolveWorkflowStages(serviceId, activeRisk, activeKbli);

  return (
    <form action={action} className={styles.form} encType="multipart/form-data">
      <input type="hidden" name="serviceId" value={serviceId} />

      <div className={styles.field}>
        <label htmlFor="app-business">Pilih Usaha UMKM</label>
        <select
          id="app-business"
          name="businessId"
          value={selectedBusinessId}
          onChange={(e) => setSelectedBusinessId(e.target.value)}
        >
          {businesses.map((biz) => (
            <option key={biz.id} value={biz.id}>
              {biz.name} · KBLI {biz.kbliCode} ({riskLevelLabels[biz.riskLevel]})
            </option>
          ))}
          <option value="__new__">+ Daftarkan usaha UMKM baru sekarang</option>
        </select>
      </div>

      {selectedBusinessId === "__new__" && (
        <div className={styles.cardMuted} style={{ display: "grid", gap: 13 }}>
          <strong style={{ fontSize: 14, color: "#183e31" }}>Profil Usaha UMKM Baru</strong>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="nb-name">Nama Usaha</label>
              <input id="nb-name" name="newBusinessName" required minLength={2} maxLength={100} placeholder="Contoh: Keripik Sari Nusantara" />
            </div>
            <div className={styles.field}>
              <label htmlFor="nb-cat">Kategori Usaha</label>
              <select id="nb-cat" name="newBusinessCategory" defaultValue={businessCategories[0]}>
                {businessCategories.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="nb-preset">Pilih Referensi KBLI (Opsional)</label>
              <select
                id="nb-preset"
                defaultValue="10792"
                onChange={(e) => {
                  const found = kbliPresets.find((k) => k.code === e.target.value);
                  if (found) {
                    setNewKbli(found.code);
                    setNewKbliTitle(found.title);
                    setNewRisk(found.defaultRisk);
                  }
                }}
              >
                {kbliPresets.map((k) => (
                  <option key={k.code} value={k.code}>
                    {k.code} — {k.title}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="nb-risk">Klasifikasi Risiko Usaha</label>
              <select
                id="nb-risk"
                name="newBusinessRisk"
                value={newRisk}
                onChange={(e) => setNewRisk(e.target.value as RiskLevel)}
              >
                {Object.entries(riskLevelLabels).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="nb-kbli">Kode KBLI</label>
              <input id="nb-kbli" name="newBusinessKbli" value={newKbli} onChange={(e) => setNewKbli(e.target.value)} required minLength={4} maxLength={10} />
            </div>
            <div className={styles.field}>
              <label htmlFor="nb-kbli-title">Uraian Bidang KBLI</label>
              <input id="nb-kbli-title" name="newBusinessKbliTitle" value={newKbliTitle} onChange={(e) => setNewKbliTitle(e.target.value)} required minLength={3} maxLength={140} />
            </div>
          </div>
          <div className={styles.formRow}>
            <div className={styles.field}>
              <label htmlFor="nb-scale">Skala Usaha</label>
              <select id="nb-scale" name="newBusinessScale" defaultValue="mikro">
                {Object.entries(businessScaleLabels).map(([id, label]) => (
                  <option key={id} value={id}>{label}</option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="nb-nib">Nomor NIB (Opsional)</label>
              <input id="nb-nib" name="newBusinessNib" maxLength={30} placeholder="Kosongkan bila belum memiliki NIB" />
            </div>
          </div>
          <div className={styles.field}>
            <label htmlFor="nb-addr">Alamat Lokasi Usaha</label>
            <input id="nb-addr" name="newBusinessAddress" required minLength={5} maxLength={220} placeholder="Jl. Contoh No. 10, Kelurahan, Kecamatan" />
          </div>
          <div className={styles.field}>
            <label htmlFor="nb-desc">Deskripsi Kegiatan Usaha</label>
            <textarea id="nb-desc" name="newBusinessDescription" required minLength={10} maxLength={1200} rows={3} placeholder="Jelaskan produk/jasa utama, proses produksi, dan kapasitas usaha." />
          </div>
        </div>
      )}

      <div className={styles.workflowPreview}>
        <h3>Alur Verifikasi Otomatis ({riskLevelLabels[activeRisk]} · KBLI {activeKbli})</h3>
        <ol className={styles.workflowSteps}>
          {computedStages.map((stage) => (
            <li key={stage.stageCode}>
              <span className={styles.stepNum}>{stage.stageOrder}</span>
              <div>
                <strong style={{ color: "#183e31" }}>{stage.stageName}</strong>
                <div style={{ fontSize: 12, color: "#52645a" }}>
                  Instansi: {institutions[stage.institutionId].shortName} — {stage.description}
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div style={{ display: "grid", gap: 12 }}>
        <strong style={{ fontSize: 14, color: "#183e31", display: "inline-flex", alignItems: "center", gap: 7 }}>
          <FileUp size={16} /> Unggah Dokumen Persyaratan
        </strong>
        {requiredDocuments.map((doc) => (
          <div key={doc.code} className={styles.field}>
            <label htmlFor={`doc_${doc.code}`}>
              {doc.label}{" "}
              <span style={{ color: doc.required ? "#a54e2c" : "#5c6f63", fontSize: 11.5 }}>
                ({doc.required ? "Wajib" : "Opsional"})
              </span>
            </label>
            <input
              id={`doc_${doc.code}`}
              name={`doc_${doc.code}`}
              type="file"
              required={doc.required}
              accept=".pdf,.jpg,.jpeg,.png,.webp"
            />
            <small>
              {doc.description} · Format: {doc.acceptedFormats}
            </small>
          </div>
        ))}
      </div>

      <div className={styles.field}>
        <label htmlFor="app-notes">Catatan Tambahan untuk Petugas (Opsional)</label>
        <textarea
          id="app-notes"
          name="notes"
          rows={3}
          maxLength={2000}
          placeholder={`Tuliskan rincian tambahan terkait pengajuan ${serviceTitle}.`}
        />
      </div>

      {state.message && (
        <div className={styles.alertError} role="alert">
          <AlertCircle size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{state.message}</span>
        </div>
      )}
      {state.success && (
        <div className={styles.alertSuccess} role="status">
          <CheckCircle2 size={17} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>{state.success}</span>
        </div>
      )}

      <button type="submit" className={styles.primary} disabled={pending}>
        {pending ? "Mengirim permohonan & berkas…" : `Ajukan ${serviceTitle}`}
        <Send size={15} />
      </button>
    </form>
  );
}
