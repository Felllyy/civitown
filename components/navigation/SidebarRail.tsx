"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BookOpen,
  Building2,
  ClipboardList,
  Compass,
  Headset,
  Home,
  Landmark,
  LayoutGrid,
  LogIn,
  MapPin,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { useAuth } from "@/lib/auth/context";
import type { AuthIdentity } from "@/lib/auth/types";

interface RailItem {
  id: string;
  href: string;
  label: string;
  ariaLabel: string;
  icon: typeof Compass;
  exact?: boolean;
  matchPrefix?: string;
  villageMode?: "showcase" | "explore";
}

function getRailItems(auth: AuthIdentity | null): RailItem[] {
  if (!auth) {
    return [
      {
        id: "masuk",
        href: "/masuk",
        label: "Portal Masuk",
        ariaLabel: "Pintasan Portal Masuk",
        icon: LogIn,
      },
      {
        id: "layanan",
        href: "/layanan",
        label: "Direktori Layanan",
        ariaLabel: "Pintasan Katalog Layanan",
        icon: LayoutGrid,
      },
      {
        id: "pendampingan",
        href: "/pendampingan",
        label: "Pendampingan",
        ariaLabel: "Pintasan Konsultasi",
        icon: Headset,
      },
      {
        id: "akun",
        href: "/akun",
        label: "Akun",
        ariaLabel: "Pintasan Profil",
        icon: UserRound,
      },
    ];
  }
  if (auth.role === "super_admin") {
    return [
      {
        id: "beranda",
        href: "/",
        label: "Beranda",
        ariaLabel: "Pintasan Beranda",
        icon: Home,
        exact: true,
        villageMode: "showcase",
      },
      {
        id: "eksplorasi",
        href: "/?mode=eksplorasi",
        label: "Jelajahi Desa",
        ariaLabel: "Pintasan Eksplorasi Desa",
        icon: Compass,
        villageMode: "explore",
      },
      {
        id: "super",
        href: "/admin/super",
        label: "Kendali Super Admin",
        ariaLabel: "Pintasan Kendali Super Admin",
        icon: ShieldCheck,
        exact: true,
      },
      {
        id: "instansi",
        href: "/admin",
        label: "Portal 5 Instansi",
        ariaLabel: "Pintasan Portal 5 Instansi",
        icon: Building2,
        exact: true,
      },
      {
        id: "layanan",
        href: "/layanan",
        label: "Direktori Layanan",
        ariaLabel: "Pintasan Katalog Layanan",
        icon: BookOpen,
      },
      {
        id: "akun",
        href: "/akun",
        label: "Akun",
        ariaLabel: "Pintasan Profil Super Admin",
        icon: UserRound,
      },
    ];
  }
  if (auth.role === "admin_instansi" && auth.institutionId) {
    return [
      {
        id: "beranda",
        href: "/",
        label: "Desa 3D",
        ariaLabel: "Pintasan Desa 3D",
        icon: Compass,
        exact: true,
        villageMode: "explore",
      },
      {
        id: "dasbor-instansi",
        href: `/admin/${auth.institutionId}`,
        label: `Meja ${auth.institutionShortName ?? "Instansi"}`,
        ariaLabel: `Pintasan Meja ${auth.institutionShortName ?? "Instansi"}`,
        icon: Landmark,
      },
      {
        id: "fokus-gedung",
        href: auth.managedBuildingId ? `/?lokasi=${auth.managedBuildingId}` : "/",
        label: "Fokus Gedung Instansi",
        ariaLabel: "Pintasan Fokus Gedung Instansi",
        icon: MapPin,
        exact: true,
      },
      {
        id: "layanan",
        href: "/layanan",
        label: "Direktori Layanan",
        ariaLabel: "Pintasan Katalog Layanan",
        icon: LayoutGrid,
      },
      {
        id: "akun",
        href: "/akun",
        label: "Akun",
        ariaLabel: "Pintasan Profil Admin",
        icon: UserRound,
      },
    ];
  }
  if (auth.role === "petugas") {
    return [
      {
        id: "beranda",
        href: "/",
        label: "Beranda",
        ariaLabel: "Pintasan Beranda",
        icon: Home,
        exact: true,
        villageMode: "showcase",
      },
      {
        id: "eksplorasi",
        href: "/?mode=eksplorasi",
        label: "Jelajahi Desa",
        ariaLabel: "Pintasan Eksplorasi Desa",
        icon: Compass,
        villageMode: "explore",
      },
      {
        id: "meja",
        href: "/pendampingan",
        label: "Meja Petugas",
        ariaLabel: "Pintasan Meja Petugas",
        icon: Headset,
      },
      {
        id: "layanan",
        href: "/layanan",
        label: "Direktori Layanan",
        ariaLabel: "Pintasan Katalog Layanan",
        icon: LayoutGrid,
      },
      {
        id: "akun",
        href: "/akun",
        label: "Akun",
        ariaLabel: "Pintasan Profil Petugas",
        icon: UserRound,
      },
    ];
  }
  return [
    {
      id: "beranda",
      href: "/",
      label: "Beranda",
      ariaLabel: "Pintasan Beranda",
      icon: Home,
      exact: true,
      villageMode: "showcase",
    },
    {
      id: "eksplorasi",
      href: "/?mode=eksplorasi",
      label: "Jelajahi Desa",
      ariaLabel: "Pintasan Eksplorasi Desa",
      icon: Compass,
      villageMode: "explore",
    },
    {
      id: "layanan",
      href: "/layanan",
      label: "Direktori Layanan",
      ariaLabel: "Pintasan Katalog Layanan",
      icon: LayoutGrid,
    },
    {
      id: "pendampingan",
      href: "/pendampingan",
      label: "Pendampingan",
      ariaLabel: "Pintasan Konsultasi",
      icon: Headset,
    },
    {
      id: "riwayat",
      href: "/dasbor?tab=pelacakan",
      label: "Riwayat Pengajuan",
      ariaLabel: "Pintasan Riwayat Pengajuan",
      icon: ClipboardList,
      matchPrefix: "/dasbor",
    },
    {
      id: "akun",
      href: "/akun",
      label: "Akun",
      ariaLabel: "Pintasan Profil",
      icon: UserRound,
    },
  ];
}

export default function SidebarRail({ auth: serverAuth }: { auth?: AuthIdentity | null }) {
  const ctxAuth = useAuth();
  const auth = serverAuth !== undefined ? serverAuth : ctxAuth;
  const pathname = usePathname();
  const isHome = pathname === "/";
  const [homeState, setHomeState] = useState<"showcase" | "explore" | "focus">("showcase");
  const items = getRailItems(auth);

  useEffect(() => {
    function onVillageState(event: Event) {
      const detail = (event as CustomEvent<"showcase" | "explore" | "focus">).detail;
      if (detail === "showcase" || detail === "explore" || detail === "focus") {
        setHomeState(detail);
      }
    }
    window.addEventListener("civitown:village-state", onVillageState);
    return () => window.removeEventListener("civitown:village-state", onVillageState);
  }, []);

  const previewImage =
    auth?.role === "admin_instansi" && auth.managedBuildingId
      ? `/world/${auth.managedBuildingId}.webp`
      : "/world/overview.webp";
  const previewHref =
    auth?.role === "admin_instansi" && auth.managedBuildingId
      ? `/?lokasi=${auth.managedBuildingId}`
      : auth
        ? "/?mode=eksplorasi"
        : "/masuk";
  const previewTitle =
    auth?.role === "admin_instansi"
      ? `Fokus gedung ${auth.institutionShortName}`
      : "Jelajahi Desa 3D CIVITOWN";

  function isActive(item: RailItem) {
    if (item.villageMode && isHome) {
      if (item.villageMode === "showcase") return homeState === "showcase";
      return homeState === "explore" || homeState === "focus";
    }
    if (item.matchPrefix) return pathname.startsWith(item.matchPrefix);
    if (item.href.includes("?")) return false;
    if (item.exact || item.href === "/") return pathname === item.href;
    return pathname.startsWith(item.href);
  }

  return (
    <aside
      className="sidebar-rail"
      data-home-canvas={isHome ? "true" : "false"}
      aria-label="Pintasan cepat CIVITOWN"
    >
      <div className="rail-group">
        {items.map((item) => {
          const Icon = item.icon;
          const active = isActive(item);
          if (item.villageMode && isHome) {
            return (
              <button
                key={item.id}
                type="button"
                className="rail-item"
                data-active={active ? "true" : "false"}
                aria-pressed={active}
                aria-label={item.ariaLabel}
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent("civitown:village-mode", { detail: item.villageMode }),
                  );
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              >
                <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
                <span className="rail-tooltip" aria-hidden="true">
                  {item.label}
                </span>
              </button>
            );
          }
          return (
            <Link
              key={item.id}
              href={item.href}
              className="rail-item"
              data-active={active ? "true" : "false"}
              aria-current={active ? "page" : undefined}
              aria-label={item.ariaLabel}
            >
              <Icon size={17} strokeWidth={1.8} aria-hidden="true" />
              <span className="rail-tooltip" aria-hidden="true">
                {item.label}
              </span>
            </Link>
          );
        })}
      </div>

      <span className="rail-divider" aria-hidden="true" />

      <Link
        href={previewHref}
        className="rail-orb"
        aria-label={previewTitle}
        onClick={
          isHome && auth?.role !== "admin_instansi"
            ? (event) => {
                event.preventDefault();
                window.dispatchEvent(
                  new CustomEvent("civitown:village-mode", { detail: "explore" }),
                );
                window.scrollTo({ top: 0, behavior: "smooth" });
              }
            : undefined
        }
      >
        <Image
          src={previewImage}
          alt=""
          width={36}
          height={36}
          className="rail-orb-img"
        />
        <span className="rail-tooltip" aria-hidden="true">
          {previewTitle}
        </span>
      </Link>

      <button
        type="button"
        className="rail-action"
        onClick={() => window.dispatchEvent(new CustomEvent("civitown:open-search"))}
        aria-label="Cari layanan cepat"
      >
        <span className="rail-action-circle">
          <Search size={14} strokeWidth={1.9} aria-hidden="true" />
        </span>
        <span className="rail-action-label">Cari</span>
        <span className="rail-tooltip" aria-hidden="true">
          Cari Layanan (⌘K)
        </span>
      </button>
    </aside>
  );
}
