import "server-only";
import { cookies } from "next/headers";
import type { InstitutionId } from "@/data/catalog";
import {
  adminSessionMaxAge,
  issueAdminSession,
  readAdminSession,
  revokeAdminSession,
  type InstitutionAdmin,
} from "./store";

const adminCookieName = "civitown_admin_sid";

export async function currentInstitutionAdmin(requiredInstitutionId?: InstitutionId) {
  const jar = await cookies();
  return readAdminSession(jar.get(adminCookieName)?.value, requiredInstitutionId);
}

export async function openAdminSession(admin: InstitutionAdmin) {
  const jar = await cookies();
  revokeAdminSession(jar.get(adminCookieName)?.value);
  jar.set(adminCookieName, issueAdminSession(admin), {
    path: "/",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: adminSessionMaxAge,
  });
}

export async function closeAdminSession() {
  const jar = await cookies();
  revokeAdminSession(jar.get(adminCookieName)?.value);
  jar.delete(adminCookieName);
}
