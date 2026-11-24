import { NextResponse } from "next/server";
import { getCurrentAuth } from "@/lib/auth/session";
import { ensureLocalPlatformSeed, getScopedBuildingMapStats } from "@/lib/platform/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  await ensureLocalPlatformSeed();
  const auth = await getCurrentAuth();
  if (!auth) {
    return NextResponse.json(
      { error: "Autentikasi diperlukan." },
      { status: 401, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const stats =
    auth.role === "super_admin"
      ? getScopedBuildingMapStats({ role: "super_admin" })
      : auth.role === "admin_instansi" && auth.institutionId
        ? getScopedBuildingMapStats({ role: "admin_instansi", institutionId: auth.institutionId })
        : auth.role === "warga"
          ? getScopedBuildingMapStats({ role: "warga", ownerId: auth.id })
          : getScopedBuildingMapStats({ role: "petugas" });

  return NextResponse.json(
    {
      role: auth.role,
      institutionId: auth.institutionId,
      stats,
      updatedAt: Date.now(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
