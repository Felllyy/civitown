import { NextResponse } from "next/server";
import { getCurrentAuth, resolveInstitutionActor } from "@/lib/auth/session";
import { isInstitutionId } from "@/lib/platform/institutions";
import { ensureLocalPlatformSeed, getInstitutionDashboardData } from "@/lib/platform/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ institution: string }> },
) {
  await ensureLocalPlatformSeed();
  const [{ institution }, auth] = await Promise.all([context.params, getCurrentAuth()]);

  if (!isInstitutionId(institution)) {
    return NextResponse.json({ error: "Instansi tidak ditemukan." }, { status: 404 });
  }
  if (!auth) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan untuk mengakses data instansi." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const actor = resolveInstitutionActor(auth, institution);
  if (!actor) {
    return NextResponse.json(
      {
        error: "Akses ditolak. Akun Anda tidak memiliki kewenangan pada instansi ini.",
        role: auth.role,
        allowedInstitution: auth.institutionId,
        requestedInstitution: institution,
      },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const statusFilter = new URL(request.url).searchParams.get("status") ?? undefined;
  const data = getInstitutionDashboardData(institution, statusFilter);
  return NextResponse.json(
    {
      institutionId: institution,
      actorRole: auth.role,
      stats: data.stats,
      applications: data.applications,
      updatedAt: Date.now(),
    },
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
