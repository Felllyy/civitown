import "server-only";
import { cookies } from "next/headers";
import { issueSession, readSession, revokeSession, sessionMaxAge } from "./store";

const cookieName = "civitown_sid";

export async function currentAccount() {
  const jar = await cookies();
  return readSession(jar.get(cookieName)?.value);
}

export async function openSession(accountId: string) {
  const jar = await cookies();
  revokeSession(jar.get(cookieName)?.value);
  jar.set(cookieName, issueSession(accountId), {
    path: "/", httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: sessionMaxAge
  });
}

export async function closeSession() {
  const jar = await cookies();
  revokeSession(jar.get(cookieName)?.value);
  jar.delete(cookieName);
}

export function returnPath(value: unknown) {
  if (typeof value !== "string") return "/pendampingan";
  if (/^\/pendampingan(?:\?layanan=[a-z0-9-]{1,80}|\/[0-9A-F]{16})?$/.test(value)) return value;
  return "/pendampingan";
}
