import { NextResponse } from "next/server";
import { getCurrentAuth } from "@/lib/auth/session";
import { ensureLocalPlatformSeed } from "@/lib/platform/store";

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
  return NextResponse.json(
    { auth },
    { status: 200, headers: { "Cache-Control": "private, no-store" } },
  );
}
