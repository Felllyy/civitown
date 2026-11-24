import { NextResponse } from "next/server";
import { ensureLocalPlatformSeed, getBuildingMapStats } from "@/lib/platform/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  await ensureLocalPlatformSeed();
  const stats = getBuildingMapStats();
  return NextResponse.json(
    { stats, updatedAt: Date.now() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
