"use client";

import { createContext, useContext, type ReactNode } from "react";
import type { AuthIdentity } from "./types";

const AuthContext = createContext<AuthIdentity | null>(null);

export function AuthProvider({
  initialAuth,
  children,
}: {
  initialAuth: AuthIdentity | null;
  children: ReactNode;
}) {
  return <AuthContext.Provider value={initialAuth}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthIdentity | null {
  return useContext(AuthContext);
}
