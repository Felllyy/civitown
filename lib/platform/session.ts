import "server-only";
import { cookies } from "next/headers";
import type { InstitutionId } from "@/data/catalog";
import { clearAllAuthCookies, openInstitutionAdminSession } from "@/lib/auth/session";
import { readAdminSession, type InstitutionAdmin } from "./store";

const adminCookieName = "civitown_admin_sid";

export async function currentInstitutionAdmin(requiredInstitutionId?: InstitutionId) {
  const jar = await cookies();
  return readAdminSession(jar.get(adminCookieName)?.value, requiredInstitutionId);
}

export async function openAdminSession(admin: InstitutionAdmin) {
  await openInstitutionAdminSession(admin);
}

export async function closeAdminSession() {
  await clearAllAuthCookies();
}
