import { institutionList } from "../lib/platform/institutions.ts";
import { provisionInstitutionAdmin, provisionSuperAdmin } from "../lib/platform/store.ts";

const password = process.env.CIVITOWN_ADMIN_BOOTSTRAP_PASSWORD;
if (!password) {
  console.error("Set CIVITOWN_ADMIN_BOOTSTRAP_PASSWORD (min. 10 karakter) sebelum menjalankan script ini.");
  process.exit(1);
}

for (const inst of institutionList) {
  await provisionInstitutionAdmin(
    inst.id,
    inst.defaultAdminUsername,
    password,
    inst.defaultAdminName,
    inst.defaultAdminTitle,
  );
  console.log(`Admin siap: ${inst.shortName} -> ${inst.defaultAdminUsername}`);
}

const superPassword = process.env.CIVITOWN_SUPER_ADMIN_PASSWORD || password;
await provisionSuperAdmin(
  "superadmin",
  superPassword,
  "Koordinator Utama CIVITOWN",
  "Super Administrator Lintas Instansi",
);
console.log("Super Admin siap -> superadmin");
