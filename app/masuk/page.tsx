import type { Metadata } from "next";
import { redirect } from "next/navigation";
import CentralPortal, { type PortalTab } from "@/components/auth/CentralPortal";
import { getCurrentAuth, safeReturnPath } from "@/lib/auth/session";
import { homePathForAuth } from "@/lib/auth/types";
import { isInstitutionId } from "@/lib/platform/institutions";
import { ensureLocalPlatformSeed } from "@/lib/platform/store";

export const metadata: Metadata = {
  title: "Portal Masuk",
  description:
    "Gerbang autentikasi terpadu CIVITOWN untuk Masyarakat/UMKM, Admin Instansi Pemerintah, dan Super Admin.",
};

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export default async function CentralLoginPage({
  searchParams,
}: {
  searchParams: Promise<{
    peran?: string;
    mode?: string;
    instansi?: string;
    kembali?: string;
  }>;
}) {
  await ensureLocalPlatformSeed();
  const [auth, query] = await Promise.all([getCurrentAuth(), searchParams]);

  // If already authenticated, route directly to the user's authorized workspace
  if (auth) {
    redirect(homePathForAuth(auth));
  }

  const initialTab: PortalTab =
    query.peran === "admin"
      ? "admin"
      : query.peran === "super"
        ? "super"
        : "warga";
  const initialMode = query.mode === "daftar" ? "daftar" : "masuk";
  const initialInstitution =
    query.instansi && isInstitutionId(query.instansi) ? query.instansi : "dpmptsp";
  const returnTo = safeReturnPath(query.kembali, "/");

  return (
    <CentralPortal
      initialTab={initialTab}
      initialMode={initialMode}
      initialInstitution={initialInstitution}
      returnTo={returnTo}
    />
  );
}
