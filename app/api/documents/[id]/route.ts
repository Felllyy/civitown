import { getCurrentAuth } from "@/lib/auth/session";
import { readAuthorizedDocument } from "@/lib/platform/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const [{ id }, auth] = await Promise.all([context.params, getCurrentAuth()]);
  if (!auth) {
    return new Response("Autentikasi diperlukan.", { status: 401 });
  }
  if (!/^DOC-[A-F0-9]{10}$/.test(id)) {
    return new Response("Dokumen tidak valid.", { status: 404 });
  }

  const file = readAuthorizedDocument(
    {
      citizenId: auth.role === "warga" ? auth.id : undefined,
      admin:
        auth.role === "admin_instansi" && auth.institutionId
          ? {
              id: auth.id,
              institutionId: auth.institutionId,
              username: auth.username,
              name: auth.name,
              title: auth.title,
            }
          : undefined,
      isSuperAdmin: auth.role === "super_admin",
    },
    id,
  );
  if (!file) {
    return new Response("Dokumen tidak ditemukan atau tidak berwenang.", { status: 403 });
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
