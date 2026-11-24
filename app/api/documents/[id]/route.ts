import { currentAccount } from "@/lib/assistance/session";
import { currentInstitutionAdmin } from "@/lib/platform/session";
import { readAuthorizedDocument } from "@/lib/platform/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const [{ id }, citizen, admin] = await Promise.all([
    context.params,
    currentAccount(),
    currentInstitutionAdmin(),
  ]);
  if (!citizen && !admin) {
    return new Response("Autentikasi diperlukan.", { status: 401 });
  }
  if (!/^DOC-[A-F0-9]{10}$/.test(id)) {
    return new Response("Dokumen tidak valid.", { status: 404 });
  }

  const file = readAuthorizedDocument({ citizenId: citizen?.id, admin }, id);
  if (!file) {
    return new Response("Dokumen tidak ditemukan atau tidak berwenang.", { status: 404 });
  }

  return new Response(new Uint8Array(file.buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `attachment; filename="${file.fileName.replace(/"/g, "")}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
