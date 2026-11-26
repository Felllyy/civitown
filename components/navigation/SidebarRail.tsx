"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Building2,
  Compass,
  Headset,
  Landmark,
  LayoutDashboard,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import type { AuthIdentity } from "@/lib/auth/types";

interface RailItem {
  href: string;
  label: string;
  icon: typeof Compass;
  exact?: boolean;
}

function getRailItems(auth: AuthIdentity | null): RailItem[] {
  if (!auth) {
    return [
      { href: "/masuk", label: "Portal Masuk", icon: LogIn },
      { href: "/layanan", label: "Direktori Layanan", icon: BookOpen },
      { href: "/pendampingan", label: "Pendampingan", icon: Headset },
      { href: "/akun", label: "Akun Warga", icon: UserRound },
    ];
  }
  if (auth.role === "super_admin") {
    return [
      { href: "/", label: "Desa 3D", icon: Compass, exact: true },
      { href: "/admin/super", label: "Dasbor Super Admin", icon: ShieldCheck, exact: true },
      { href: "/admin", label: "Portal 5 Instansi", icon: Building2, exact: true },
      { href: "/layanan", label: "Direktori Layanan", icon: BookOpen },
      { href: "/akun", label: "Profil Super Admin", icon: UserRound },
    ];
  }
  if (auth.role === "admin_instansi" && auth.institutionId) {
    return [
      { href: "/", label: "Desa 3D", icon: Compass, exact: true },
      {
        href: `/admin/${auth.institutionId}`,
        label: `Dasbor ${auth.institutionShortName ?? "Instansi"}`,
        icon: Landmark,
      },
      {
        href: auth.managedBuildingId ? `/?lokasi=${auth.managedBuildingId}` : "/",
        label: "Fokus Gedung Instansi",
        icon: MapPin,
        exact: true,
      },
      { href: "/layanan", label: "Direktori Layanan", icon: BookOpen },
      { href: "/akun", label: "Profil Admin", icon: UserRound },
    ];
  }
  if (auth.role === "petugas") {
    return [
      { href: "/", label: "Desa 3D", icon: Compass, exact: true },
      { href: "/pendampingan", label: "Meja Petugas", icon: Headset },
      { href: "/layanan", label: "Direktori Layanan", icon: BookOpen },
      { href: "/akun", label: "Profil Petugas", icon: UserRound },
    ];
  }
  return [
    { href: "/", label: "Peta Desa 3D", icon: Compass, exact: true },
    { href: "/layanan", label: "Katalog Layanan", icon: BookOpen },
    { href: "/dasbor", label: "Workspace UMKM", icon: LayoutDashboard },
    { href: "/pendampingan", label: "Konsultasi Usaha", icon: Headset },
    { href: "/akun", label: "Profil Pengguna", icon: UserRound },
  ];
}

export default function SidebarRail({ auth: serverAuth }: { auth?: AuthIdentity | null }) {
  const ctxAuth = useAuth();
  const auth = serverAuth !== undefined ? serverAuth : ctxAuth;
  const pathname = usePathname();
  const items = getRailItems(auth);

  const previewImage =
    auth?.role === "admin_instansi" && auth.managedBuildingId
      ? `/world/${auth.managedBuildingId}.webp`
      : "/world/overview.webp";
  const previewHref =
    auth?.role === "admin_instansi" && auth.managedBuildingId
      ? `/?lokasi=${auth.managedBuildingId}`
      : auth
        ? "/"
        : "/masuk";
  const previewTitle =
    auth?.role === "admin_instansi"
      ? `Fokus gedung ${auth.institutionShortName}`
      : "Kembali ke Desa 3D CIVITOWN";

  function isActive(item: RailItem) {
    if (item.href.includes("?")) return false;
    if (item.exact || item.href === "/") return pathname === item.href;
    return pathname.startsWith(item.href);
  }

  return (
    <aside className="sidebar-rail" aria-label="Pintasan cepat CIVITOWN">
      <div className="rail-group">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          return (
            <Link
              key={item.href + item.label}
              href={item.href}
              className="rail-item"
              data-active={active ? "true" : "false"}
              aria-current={active ? "page" : undefined}
              aria-label={`Pintasan ${item.label}`}
              title={item.label}
            >
              <Icon size={18} strokeWidth={1.75} aria-hidden="true" />
            </Link>
          );
        })}
      </div>

      <span className="rail-divider" aria-hidden="true" />

      <Link href={previewHref} className="rail-orb" title={previewTitle} aria-label={previewTitle}>
        <Image
          src={previewImage}
          alt=""
          width={38}
          height={38}
          className="rail-orb-img"
        />
      </Link>

      <button
        type="button"
        className="rail-action"
        onClick={() => window.dispatchEvent(new CustomEvent("civitown:open-search"))}
        aria-label="Cari layanan cepat"
        title="Cari layanan (⌘K)"
      >
        <span className="rail-action-circle">
          <Search size={15} strokeWidth={1.9} aria-hidden="true" />
        </span>
        <span className="rail-action-label">Cari</span>
      </button>
    </aside>
  );
}
