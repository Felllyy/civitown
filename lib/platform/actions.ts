"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { findService, type InstitutionId, type ServiceId } from "@/data/catalog";
import { currentAccount } from "@/lib/assistance/session";
import { isInstitutionId, type DocumentStatus } from "./institutions";
import { closeAdminSession, currentInstitutionAdmin, openAdminSession } from "./session";
import {
  authenticateInstitutionAdmin,
  createLicensingApplication,
  ensureLocalPlatformSeed,
  markCitizenNotificationsRead,
  PlatformAccessError,
  PlatformInputError,
  processApplicationAction,
  resubmitCitizenApplication,
  saveBusiness,
  verifyApplicationDocument,
  type AdminWorkflowAction,
  type UploadedFilePayload,
} from "./store";

export interface PlatformFormState {
  message?: string;
  success?: string;
}

function str(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

async function extractUploadedFiles(
  form: FormData,
  specs: { code: string; label: string }[],
): Promise<UploadedFilePayload[]> {
  const files: UploadedFilePayload[] = [];
  for (const spec of specs) {
    const entry = form.get(`doc_${spec.code}`);
    if (entry instanceof File && entry.size > 0) {
      const arrayBuffer = await entry.arrayBuffer();
      files.push({
        requirementCode: spec.code,
        requirementLabel: spec.label,
        fileName: entry.name || `${spec.code}.pdf`,
        mimeType: entry.type || "application/octet-stream",
        buffer: Buffer.from(arrayBuffer),
      });
    }
  }
  return files;
}

export async function adminLoginAction(
  _previous: PlatformFormState,
  form: FormData,
): Promise<PlatformFormState> {
  await ensureLocalPlatformSeed();
  const institutionId = str(form, "institutionId");
  if (!isInstitutionId(institutionId)) {
    return { message: "Instansi tidak dikenali." };
  }
  try {
    const admin = await authenticateInstitutionAdmin(
      institutionId,
      form.get("username"),
      form.get("password"),
    );
    await openAdminSession(admin);
  } catch (error) {
    if (error instanceof PlatformInputError || error instanceof PlatformAccessError) {
      return { message: error.message };
    }
    throw error;
  }
  redirect(`/admin/${institutionId}`);
}

export async function adminLogoutAction(form: FormData) {
  const institutionId = str(form, "institutionId");
  await closeAdminSession();
  if (isInstitutionId(institutionId)) {
    redirect(`/admin/${institutionId}/login`);
  }
  redirect("/admin");
}

export async function saveBusinessAction(
  _previous: PlatformFormState,
  form: FormData,
): Promise<PlatformFormState> {
  const account = await currentAccount();
  if (!account) redirect("/akun?kembali=%2Fdasbor");
  if (account.role !== "warga") {
    return { message: "Pendaftaran usaha hanya tersedia untuk akun warga/UMKM." };
  }
  const returnTo = str(form, "returnTo");
  try {
    saveBusiness(account.id, account.name, {
      id: str(form, "id") || undefined,
      name: form.get("name"),
      category: form.get("category"),
      kbliCode: form.get("kbliCode"),
      kbliTitle: form.get("kbliTitle"),
      riskLevel: form.get("riskLevel"),
      scale: form.get("scale"),
      address: form.get("address"),
      district: form.get("district"),
      description: form.get("description"),
      nibNumber: form.get("nibNumber"),
    });
  } catch (error) {
    if (error instanceof PlatformInputError) return { message: error.message };
    throw error;
  }
  revalidatePath("/dasbor");
  if (returnTo && /^\/layanan\/[a-z-]{2,32}$/.test(returnTo)) {
    revalidatePath(returnTo);
    redirect(`${returnTo}#ajukan`);
  }
  return { success: "Profil usaha UMKM berhasil disimpan." };
}

export async function submitApplicationAction(
  _previous: PlatformFormState,
  form: FormData,
): Promise<PlatformFormState> {
  const account = await currentAccount();
  const serviceId = str(form, "serviceId") as ServiceId;
  const svc = findService(serviceId);
  if (!svc) return { message: "Layanan tidak ditemukan." };
  if (!account) {
    redirect(`/akun?kembali=${encodeURIComponent(`/layanan/${serviceId}`)}`);
  }
  if (account.role !== "warga") {
    return { message: "Pengajuan izin usaha memerlukan akun warga/UMKM." };
  }

  let applicationId: string;
  try {
    let businessId = str(form, "businessId");
    // Allow inline business creation if user has not created one yet
    if (businessId === "__new__") {
      const created = saveBusiness(account.id, account.name, {
        name: form.get("newBusinessName"),
        category: form.get("newBusinessCategory"),
        kbliCode: form.get("newBusinessKbli"),
        kbliTitle: form.get("newBusinessKbliTitle"),
        riskLevel: form.get("newBusinessRisk"),
        scale: form.get("newBusinessScale") || "mikro",
        address: form.get("newBusinessAddress"),
        district: form.get("newBusinessDistrict"),
        description: form.get("newBusinessDescription"),
        nibNumber: form.get("newBusinessNib"),
      });
      businessId = created.id;
    }

    const files = await extractUploadedFiles(
      form,
      svc.requiredDocuments.map((d) => ({ code: d.code, label: d.label })),
    );
    const createdApp = createLicensingApplication(account, {
      businessId,
      serviceId,
      notes: form.get("notes"),
      files,
    });
    applicationId = createdApp.id;
  } catch (error) {
    if (error instanceof PlatformInputError || error instanceof PlatformAccessError) {
      return { message: error.message };
    }
    throw error;
  }

  revalidatePath("/");
  revalidatePath("/dasbor");
  revalidatePath(`/layanan/${serviceId}`);
  redirect(`/dasbor/permohonan/${applicationId}?terkirim=1`);
}

export async function resubmitApplicationAction(
  _previous: PlatformFormState,
  form: FormData,
): Promise<PlatformFormState> {
  const account = await currentAccount();
  const applicationId = str(form, "applicationId");
  const serviceId = str(form, "serviceId") as ServiceId;
  if (!account) {
    redirect(`/akun?kembali=${encodeURIComponent(`/dasbor/permohonan/${applicationId}`)}`);
  }
  const svc = findService(serviceId);
  if (!svc) return { message: "Layanan tidak valid." };

  try {
    const files = await extractUploadedFiles(
      form,
      svc.requiredDocuments.map((d) => ({ code: d.code, label: d.label })),
    );
    resubmitCitizenApplication(account, applicationId, form.get("note"), files);
  } catch (error) {
    if (error instanceof PlatformInputError || error instanceof PlatformAccessError) {
      return { message: error.message };
    }
    throw error;
  }

  revalidatePath("/");
  revalidatePath("/dasbor");
  revalidatePath(`/dasbor/permohonan/${applicationId}`);
  redirect(`/dasbor/permohonan/${applicationId}?diperbarui=1`);
}

export async function markNotificationsReadAction() {
  const account = await currentAccount();
  if (!account) return;
  markCitizenNotificationsRead(account.id);
  revalidatePath("/dasbor");
}

export async function verifyDocumentAction(
  _previous: PlatformFormState,
  form: FormData,
): Promise<PlatformFormState> {
  const institutionId = str(form, "institutionId");
  if (!isInstitutionId(institutionId)) return { message: "Instansi tidak valid." };
  const admin = await currentInstitutionAdmin(institutionId);
  if (!admin) redirect(`/admin/${institutionId}/login`);

  const documentId = str(form, "documentId");
  const decision = str(form, "decision") as DocumentStatus;
  let applicationId: string;
  try {
    applicationId = verifyApplicationDocument(admin, documentId, decision, form.get("reviewNote"));
  } catch (error) {
    if (error instanceof PlatformInputError || error instanceof PlatformAccessError) {
      return { message: error.message };
    }
    throw error;
  }

  revalidatePath("/");
  revalidatePath(`/admin/${institutionId}`);
  revalidatePath(`/admin/${institutionId}/permohonan/${applicationId}`);
  revalidatePath(`/dasbor/permohonan/${applicationId}`);
  return { success: "Status verifikasi dokumen diperbarui." };
}

export async function processApplicationActionHandler(
  _previous: PlatformFormState,
  form: FormData,
): Promise<PlatformFormState> {
  const institutionId = str(form, "institutionId");
  if (!isInstitutionId(institutionId)) return { message: "Instansi tidak valid." };
  const admin = await currentInstitutionAdmin(institutionId);
  if (!admin) redirect(`/admin/${institutionId}/login`);

  const applicationId = str(form, "applicationId");
  const action = str(form, "action") as AdminWorkflowAction;
  const targetRaw = str(form, "targetInstitutionId");
  const targetInstitutionId = isInstitutionId(targetRaw) ? (targetRaw as InstitutionId) : undefined;

  try {
    processApplicationAction(admin, applicationId, action, form.get("note"), targetInstitutionId);
  } catch (error) {
    if (error instanceof PlatformInputError || error instanceof PlatformAccessError) {
      return { message: error.message };
    }
    throw error;
  }

  revalidatePath("/");
  revalidatePath("/dasbor");
  revalidatePath(`/dasbor/permohonan/${applicationId}`);
  revalidatePath(`/admin/${institutionId}`);
  revalidatePath(`/admin/${institutionId}/permohonan/${applicationId}`);
  if (targetInstitutionId) {
    revalidatePath(`/admin/${targetInstitutionId}`);
  }
  redirect(`/admin/${institutionId}/permohonan/${applicationId}?diproses=1`);
}
