import { getCurrentAuth } from "@/lib/auth/session";
import { institutions, riskLevelLabels, type RiskLevel } from "@/lib/platform/institutions";
import { readAuthorizedIssuedDocument } from "@/lib/platform/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

function esc(value: unknown) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtDate(ts: number) {
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Jakarta",
  }).format(new Date(ts));
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const [{ id }, auth] = await Promise.all([context.params, getCurrentAuth()]);
  if (!auth) {
    return new Response("Autentikasi diperlukan.", { status: 401 });
  }
  if (!/^TERBIT-[A-F0-9]{6}$/.test(id)) {
    return new Response("Dokumen tidak valid.", { status: 404 });
  }

  const doc = readAuthorizedIssuedDocument(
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
  if (!doc) {
    return new Response("Dokumen tidak ditemukan atau Anda tidak berwenang mengaksesnya.", { status: 403 });
  }

  const inst = institutions[doc.institutionId];
  const summary = JSON.parse(doc.summaryJson || "{}") as Record<string, string>;
  const download = new URL(request.url).searchParams.get("download") === "1";
  const riskLabel = riskLevelLabels[(summary.riskLevel as RiskLevel) || "rendah"] || summary.riskLevel || "-";

  const html = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${esc(doc.title)} — ${esc(doc.documentNumber)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; background: #f5f5ef; color: #19372c; margin: 0; padding: 32px 16px; }
  .sheet { max-width: 780px; margin: 0 auto; background: #fffef9; border: 2px solid #214f3e; border-radius: 12px; padding: 40px 44px; box-shadow: 0 12px 32px rgba(25,55,44,.08); }
  .header { border-bottom: 2px double #214f3e; padding-bottom: 18px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .brand { font-family: system-ui, sans-serif; font-size: 11px; letter-spacing: .14em; text-transform: uppercase; color: #466654; font-weight: 700; }
  h1 { margin: 6px 0 4px; font-size: 26px; color: #183f31; line-height: 1.15; }
  .sub { font-family: system-ui, sans-serif; font-size: 12.5px; color: #52665c; margin: 0; }
  .badge { font-family: ui-monospace, monospace; font-size: 11px; background: #e6efe3; color: #1d4a39; border: 1px solid #bfd0bd; border-radius: 6px; padding: 6px 10px; white-space: nowrap; }
  .doc-title { text-align: center; margin: 22px 0 24px; }
  .doc-title h2 { font-size: 22px; margin: 0 0 6px; text-transform: uppercase; letter-spacing: .04em; }
  .doc-title p { font-family: ui-monospace, monospace; font-size: 13px; color: #476253; margin: 0; }
  table { width: 100%; border-collapse: collapse; font-family: system-ui, sans-serif; font-size: 14px; margin: 20px 0; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #dde4d8; vertical-align: top; }
  th { width: 34%; color: #4f6458; font-weight: 600; }
  .legal { background: #f2f6ed; border-left: 4px solid #214f3e; padding: 14px 16px; border-radius: 6px; font-family: system-ui, sans-serif; font-size: 13px; line-height: 1.55; margin: 24px 0; }
  .footer { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 32px; gap: 20px; font-family: system-ui, sans-serif; font-size: 13px; }
  .verify { border: 1px dashed #8da692; padding: 12px 14px; border-radius: 8px; background: #fafcf7; font-size: 12px; }
  .verify code { display: block; margin-top: 4px; font-size: 14px; font-weight: 700; color: #193f31; }
  .sign { text-align: right; }
  .sign strong { display: block; margin-top: 28px; font-size: 14px; }
  .actions { text-align: center; margin-top: 24px; font-family: system-ui, sans-serif; }
  .actions button { background: #214f3e; color: #fff; border: 0; padding: 10px 18px; border-radius: 8px; font-weight: 600; cursor: pointer; }
  @media print { body { background: #fff; padding: 0; } .sheet { box-shadow: none; border-radius: 0; } .actions { display: none; } }
</style>
</head>
<body>
  <main class="sheet">
    <header class="header">
      <div>
        <div class="brand">CIVITOWN · SISTEM PELAYANAN PERIZINAN UMKM TERPADU</div>
        <h1>${esc(inst.name)}</h1>
        <p class="sub">${esc(inst.address)} · ${esc(inst.phone)} · ${esc(inst.email)}</p>
      </div>
      <div class="badge">VERIFIKASI: ${esc(doc.verificationCode)}</div>
    </header>

    <section class="doc-title">
      <h2>${esc(doc.title)}</h2>
      <p>Nomor Dokumen: ${esc(doc.documentNumber)}</p>
    </section>

    <table>
      <tr><th>ID Permohonan</th><td>${esc(doc.applicationId)}</td></tr>
      <tr><th>Nama Pelaku Usaha</th><td>${esc(summary.ownerName)}</td></tr>
      <tr><th>Nama Usaha UMKM</th><td><strong>${esc(summary.businessName)}</strong></td></tr>
      <tr><th>Kategori Usaha</th><td>${esc(summary.category)}</td></tr>
      <tr><th>Kode & Bidang KBLI</th><td>${esc(summary.kbliCode)} — ${esc(summary.kbliTitle)}</td></tr>
      <tr><th>Klasifikasi Risiko</th><td>${esc(riskLabel)}</td></tr>
      <tr><th>Lokasi Usaha</th><td>${esc(summary.address)}</td></tr>
      <tr><th>Tanggal Terbit</th><td>${esc(fmtDate(doc.issuedAt))}</td></tr>
      <tr><th>Masa Berlaku</th><td>Berlaku hingga ${esc(fmtDate(doc.validUntil))}</td></tr>
      ${summary.officerNote ? `<tr><th>Catatan Petugas</th><td>${esc(summary.officerNote)}</td></tr>` : ""}
    </table>

    <section class="legal">
      <strong>Keterangan Kewenangan & Integrasi Sistem Resmi:</strong><br />
      ${esc(summary.legalReferralNote)}
      ${doc.issuanceMode === "official_referral_letter" && doc.externalPortalUrl ? `<br />Portal Resmi Terkait: <a href="${esc(doc.externalPortalUrl)}" target="_blank" rel="noopener noreferrer">${esc(doc.externalPortalLabel)} (${esc(doc.externalPortalUrl)})</a>` : ""}
    </section>

    <footer class="footer">
      <div class="verify">
        Dokumen elektronik ini diterbitkan secara sah melalui basis data terpadu CIVITOWN.
        <code>Kode Validasi: ${esc(doc.verificationCode)}</code>
      </div>
      <div class="sign">
        Ditetapkan pada ${esc(fmtDate(doc.issuedAt))}<br />
        ${esc(inst.shortName)}
        <strong>${esc(doc.issuedByName)}</strong>
      </div>
    </footer>
  </main>
  <div class="actions"><button onclick="window.print()">Cetak / Simpan sebagai PDF</button></div>
</body>
</html>`;

  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Content-Disposition": download
        ? `attachment; filename="${doc.id}-${doc.documentType}.html"`
        : `inline; filename="${doc.id}.html"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
