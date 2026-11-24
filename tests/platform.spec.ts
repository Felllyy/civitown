import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";

test.skip(
  !!process.env.CIVITOWN_TEST_URL,
  "End-to-end licensing workflow runs against the suite's isolated database.",
);

const samplePdf = {
  name: "dokumen-uji.pdf",
  mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF\n"),
};

test("end-to-end UMKM licensing, RBAC isolation, revision, forwarding, issuance, and dynamic 3D map badges", async ({
  page,
  browser,
  baseURL,
}) => {
  const adminPassword = process.env.CIVITOWN_QA_STAFF_PASSWORD;
  if (!adminPassword) throw new Error("Missing isolated QA password.");

  const citizenUser = "umkm-" + randomUUID().slice(0, 8);
  const citizenPass = randomUUID();
  const businessName = "Keripik Nusantara " + citizenUser;

  const dpmptspContext = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const dinkesContext = await browser.newContext({ baseURL, viewport: { width: 1440, height: 900 } });
  const errors: string[] = [];

  try {
    const dpmptsp = await dpmptspContext.newPage();
    const dinkes = await dinkesContext.newPage();
    for (const p of [page, dpmptsp, dinkes]) {
      p.on("pageerror", (e) => errors.push(e.message));
    }

    // 1. Citizen visits /dasbor -> redirected to /akun?kembali=/dasbor -> registers -> lands on /dasbor
    await page.goto("/dasbor");
    await expect(page).toHaveURL(/\/akun\?kembali=%2Fdasbor/);
    await page.getByRole("link", { name: "Daftar sebagai warga" }).click();
    await page.getByLabel("Nama panggilan").fill("Siti UMKM");
    await page.getByLabel("Nama pengguna").fill(citizenUser);
    await page.getByLabel("Kata sandi", { exact: true }).fill(citizenPass);
    await page.getByRole("button", { name: "Buat akun warga" }).click();
    await expect(page).toHaveURL(/\/dasbor$/);
    await expect(page.getByRole("heading", { name: "Halo, Siti UMKM." })).toBeVisible();

    // 2. Citizen registers their UMKM business in "Usaha Saya"
    await page.getByRole("link", { name: /Usaha Saya/ }).click();
    await page.getByLabel("Nama Usaha UMKM").fill(businessName);
    await page.getByLabel("Alamat Lokasi Usaha").fill("Jl. Mawar No. 21, Desa Civitown");
    await page.getByLabel("Deskripsi Usaha & Produk").fill("Produksi keripik pisang olahan rumah tangga dengan kemasan modern.");
    await page.getByRole("button", { name: "Daftarkan Usaha UMKM" }).click();
    await expect(page.getByText("Profil usaha UMKM berhasil disimpan.")).toBeVisible();
    await expect(page.getByRole("heading", { name: businessName })).toBeVisible();

    // 3. Citizen submits SPP-IRT application (/layanan/pangan) with real file uploads
    await page.goto("/layanan/pangan");
    await expect(page.getByRole("heading", { name: "Perizinan pangan rumah tangga (SPP-IRT)" })).toBeVisible();
    await page.locator("#doc_rancangan_label").setInputFiles(samplePdf);
    await page.locator("#doc_alur_produksi").setInputFiles(samplePdf);
    await page.locator("#doc_foto_dapur").setInputFiles(samplePdf);
    await page.getByLabel(/Catatan Tambahan/).fill("Mohon pemeriksaan label keripik pisang untuk SPP-IRT.");
    await page.getByRole("button", { name: /Ajukan Perizinan pangan rumah tangga/ }).click();
    await expect(page).toHaveURL(/\/dasbor\/permohonan\/IZN-/);
    await expect(page.getByText(/Permohonan berhasil dikirim/)).toBeVisible();
    const appPath = new URL(page.url()).pathname;
    const appId = appPath.split("/").pop()!;

    // 4. Verify live 3D map badge updates for DPMPTSP (initial stage of SPP-IRT)
    await page.goto("/");
    const perizinanPin = page.locator('[data-building="perizinan"]');
    await expect(perizinanPin).toHaveAttribute("data-pending-count", "1");

    // 5. Strict RBAC: DPMPTSP admin logs in at /admin/dpmptsp/login & CANNOT access /admin/dinkes
    await dpmptsp.goto("/admin/dpmptsp/login");
    await dpmptsp.getByLabel("Nama Pengguna Admin").fill("admin.dpmptsp");
    await dpmptsp.getByLabel("Kata Sandi", { exact: true }).fill(adminPassword);
    await dpmptsp.getByRole("button", { name: "Masuk ke Dasbor Instansi" }).click();
    await expect(dpmptsp).toHaveURL(/\/admin\/dpmptsp$/);
    await expect(dpmptsp.getByRole("heading", { name: "Dasbor DPMPTSP." })).toBeVisible();

    // Attempt cross-institution access -> blocked!
    await dpmptsp.goto("/admin/dinkes");
    await expect(dpmptsp.getByRole("heading", { name: "Akses Instansi Ditolak" })).toBeVisible();

    // 6. DPMPTSP admin verifies a document and requests revision
    await dpmptsp.goto(`/admin/dpmptsp/permohonan/${appId}`);
    await expect(dpmptsp.getByText(businessName).first()).toBeVisible();
    await dpmptsp.getByLabel("Tindakan Pemrosesan").selectOption("perlu_revisi");
    await dpmptsp.getByLabel(/Alasan \/ Catatan Wajib/).fill("Mohon perjelas informasi berat bersih pada rancangan label.");
    await dpmptsp.getByRole("button", { name: "Kirim Permintaan Revisi" }).click();
    await expect(dpmptsp.getByText("Perlu Revisi").first()).toBeVisible();

    // 7. Citizen sees revision request, uploads revised file, and resubmits
    await page.goto(appPath);
    await expect(page.getByText("Perlu Revisi").first()).toBeVisible();
    await page.getByLabel("Penjelasan Perbaikan Revisi").fill("Berat bersih 150g sudah ditambahkan pada rancangan label baru.");
    await page.locator("#rev_rancangan_label").setInputFiles(samplePdf);
    await page.getByRole("button", { name: "Ajukan Ulang Permohonan" }).click();
    await expect(page.getByText(/Perbaikan revisi berhasil diajukan ulang/)).toBeVisible();
    await expect(page.getByText("Diajukan Ulang").first()).toBeVisible();

    // 8. DPMPTSP admin forwards the application to Dinas Kesehatan (dinkes)
    await dpmptsp.reload();
    await dpmptsp.getByLabel("Tindakan Pemrosesan").selectOption("diteruskan");
    await dpmptsp.getByLabel("Instansi Tujuan Penerusan").selectOption("dinkes");
    await dpmptsp.getByLabel(/Catatan Verifikasi/).fill("Berkas administrasi lengkap, diteruskan untuk uji label & sanitasi.");
    await dpmptsp.getByRole("button", { name: "Teruskan ke Instansi Tujuan" }).click();
    await expect(dpmptsp.getByText(/diteruskan dan ditangani oleh Dinas Kesehatan/)).toBeVisible();

    // Verify dynamic 3D map badges shifted from DPMPTSP (0) -> Dinas Kesehatan (1)!
    const statsAfterForward = await page.request.get("/api/map-stats");
    const statsJson1 = (await statsAfterForward.json()) as {
      stats: Record<string, { pendingApplications: number }>;
    };
    expect(statsJson1.stats.perizinan.pendingApplications).toBe(0);
    expect(statsJson1.stats.pangan.pendingApplications).toBe(1);

    // 9. Dinas Kesehatan admin logs in at /admin/dinkes/login and issues official document
    await dinkes.goto("/admin/dinkes/login");
    await dinkes.getByLabel("Nama Pengguna Admin").fill("admin.dinkes");
    await dinkes.getByLabel("Kata Sandi", { exact: true }).fill(adminPassword);
    await dinkes.getByRole("button", { name: "Masuk ke Dasbor Instansi" }).click();
    await expect(dinkes).toHaveURL(/\/admin\/dinkes$/);
    await dinkes.goto(`/admin/dinkes/permohonan/${appId}`);
    await dinkes.getByLabel("Tindakan Pemrosesan").selectOption("terbit");
    await dinkes.getByLabel(/Catatan Verifikasi/).fill("Label dan sanitasi memenuhi standar keamanan pangan. Rekomendasi SPP-IRT diterbitkan.");
    await dinkes.getByRole("button", { name: "Terbitkan Dokumen Resmi" }).click();
    await expect(dinkes.getByRole("heading", { name: "Dokumen Resmi Diterbitkan" })).toBeVisible();

    // Verify Dinas Kesehatan pending badge drops back to 0 after issuance!
    const statsAfterIssue = await page.request.get("/api/map-stats");
    const statsJson2 = (await statsAfterIssue.json()) as {
      stats: Record<string, { pendingApplications: number }>;
    };
    expect(statsJson2.stats.pangan.pendingApplications).toBe(0);

    // 10. Citizen tracks completed timeline and downloads official issued document
    await page.goto(appPath);
    await expect(page.getByText("Dokumen Terbit").first()).toBeVisible();
    const downloadHref = await page.getByRole("link", { name: /Unduh Dokumen/ }).getAttribute("href");
    expect(downloadHref).toMatch(/^\/api\/issued\/TERBIT-/);
    const issuedRes = await page.request.get(downloadHref!);
    expect(issuedRes.status()).toBe(200);
    const issuedHtml = await issuedRes.text();
    expect(issuedHtml).toContain(businessName);
    expect(issuedHtml).toContain("Kode Validasi:");

    expect(errors).toEqual([]);
  } finally {
    await dpmptspContext.close();
    await dinkesContext.close();
  }
});
