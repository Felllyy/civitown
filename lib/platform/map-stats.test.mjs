import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { buildings, isVillageLocationPath, services } from "../../data/catalog.ts";
import { registerAccount } from "../assistance/store.ts";
import {
  authenticateInstitutionAdmin, createLicensingApplication, getBuildingMapStats,
  getInstitutionMapTotals, getScopedBuildingMapStats, processApplicationAction,
  provisionInstitutionAdmin, saveBusiness,
} from "./store.ts";

test("seven service counters stay separate within each scoped review queue", async (t) => {
  const directory = await mkdtemp(join(tmpdir(), "civitown-map-stats-"));
  t.after(() => rm(directory, { recursive: true, force: true }));
  process.env.CIVITOWN_DB_PATH = join(directory, "test.sqlite");

  const owner = await registerAccount("Ratna", "ratna", randomUUID());
  const other = await registerAccount("Arif", "arif", randomUUID());
  const business = saveBusiness(owner.id, owner.name, {
    name: "Usaha Ratna", description: "Penjualan barang kebutuhan sehari-hari.", category: "Perdagangan", kbliCode: "47111",
    kbliTitle: "Perdagangan eceran", riskLevel: "rendah", scale: "mikro", address: "Jalan Raya No. 1",
  });

  assert.equal(new Set(services.map(s => s.buildingId)).size, 7);
  let pbgId;
  for (const service of services) {
    assert.equal(service.id, service.buildingId);
    assert.equal(service.institutionId, buildings[service.buildingId].institutionId);
    assert.equal(isVillageLocationPath(service.actions.village), true);
    const application = createLicensingApplication(owner, {
      businessId: business.id, serviceId: service.id, notes: "",
      files: service.requiredDocuments.filter(doc => doc.required).map(doc => ({
        requirementCode: doc.code, requirementLabel: doc.label, fileName: "dokumen.pdf",
        mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.7\n%%EOF"),
      })),
    });
    if (service.id === "bangunan") pbgId = application.id;
  }
  const password = randomUUID();
  await provisionInstitutionAdmin("dpmptsp", "verifikator", password, "Verifikator", "Petugas uji");
  const admin = await authenticateInstitutionAdmin("dpmptsp", "verifikator", password);
  const before = getBuildingMapStats();
  assert.equal(before.bangunan.pendingApplications, 0);
  assert.equal(before.informasi.pendingApplications, 1);
  assert.equal(before.umkm.pendingApplications, 1);
  assert.equal(before.halal.pendingApplications, 1);
  assert.equal(before.lingkungan.pendingApplications, 1);

  processApplicationAction(admin, pbgId, "diteruskan", "Peninjauan teknis PBG", "pupr");
  const after = getBuildingMapStats();
  assert.equal(after.bangunan.pendingApplications, 1);
  assert.equal(after.perizinan.pendingApplications, before.perizinan.pendingApplications - 1);
  const documents = services.find(s => s.id === "bangunan").requiredDocuments.filter(doc => doc.required).length;
  assert.equal(after.bangunan.documentsToReview, documents);
  assert.equal(getInstitutionMapTotals(after, "dinas-umkm").totalApplications, 2);

  const umkm = getScopedBuildingMapStats({ role: "admin_instansi", institutionId: "dinas-umkm" });
  assert.equal(umkm.umkm.locked, false);
  assert.equal(umkm.halal.locked, false);
  assert.equal(umkm.lingkungan.locked, true);
  assert.equal(umkm.lingkungan.totalApplications, 0);
  assert.equal(umkm.bangunan.documentsToReview, 0);
  const warga = getScopedBuildingMapStats({ role: "warga", ownerId: owner.id });
  assert.equal(warga.bangunan.pendingApplications, 1);
  for (const scope of [{ role: "warga", ownerId: other.id }, { role: "petugas" }]) {
    for (const stat of Object.values(getScopedBuildingMapStats(scope))) {
      assert.equal(stat.totalApplications, 0);
      assert.equal(stat.documentsToReview, 0);
    }
  }
});
