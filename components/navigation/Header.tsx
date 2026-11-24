"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  BookOpen,
  Compass,
  Headset,
  LayoutDashboard,
  Menu,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { services } from "@/data/catalog";
import Brand from "./Brand";

const navigation = [
  { href: "/", text: "Jelajahi Desa", icon: Compass },
  { href: "/layanan", text: "Direktori Layanan", icon: BookOpen },
  { href: "/dasbor", text: "Dasbor UMKM", icon: LayoutDashboard },
  { href: "/pendampingan", text: "Pendampingan", icon: Headset },
];

export default function Header() {
  const pathname = usePathname();
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const [menu, setMenu] = useState(false);
  const [query, setQuery] = useState("");
  const results = services.filter((s) =>
    [s.title, s.buildingName, s.category, ...s.keywords]
      .join(" ")
      .toLocaleLowerCase("id")
      .includes(query.toLocaleLowerCase("id").trim()),
  );

  function openSearch() {
    setMenu(false);
    setQuery("");
    dialog.current?.showModal();
  }
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (dialog.current?.open) dialog.current.close();
        else openSearch();
      }
      if (event.key === "Escape" && menu) {
        setMenu(false);
        menuButton.current?.focus();
      }
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [menu]);
  return (
    <>
      <header className="global-header">
        <div className="nav-inner shell">
          <Brand />
          <nav className="desktop-nav" aria-label="Navigasi utama">
            {navigation.map(({ href, text, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon size={16} strokeWidth={1.8} />
                  {text}
                </Link>
              );
            })}
          </nav>
          <div className="nav-actions">
            <button
              className="search-trigger"
              onClick={openSearch}
              aria-label="Cari layanan"
            >
              <Search size={18} />
            </button>
            <span className="nav-divider" />
            <Link href="/admin" className="admin-portal-link" title="Portal Admin Instansi">
              <ShieldCheck size={15} />
              <span>Instansi</span>
            </Link>
            <Link href="/akun" className="account-link">
              <UserRound size={16} />
              <span>Akun saya</span>
            </Link>
            <button
              ref={menuButton}
              className="mobile-menu-button"
              aria-expanded={menu}
              aria-controls="mobile-menu"
              aria-label={menu ? "Tutup menu" : "Buka menu"}
              onClick={() => setMenu(!menu)}
            >
              {menu ? <X /> : <Menu />}
            </button>
          </div>
        </div>
        {menu && (
          <nav
            className="mobile-nav"
            id="mobile-menu"
            aria-label="Navigasi seluler"
          >
            {navigation.map(({ href, text, icon: Icon }) => {
              const active =
                href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <Link
                  href={href}
                  key={href}
                  aria-current={active ? "page" : undefined}
                  onClick={() => setMenu(false)}
                >
                  <Icon size={17} />
                  {text}
                  <ArrowRight size={15} />
                </Link>
              );
            })}
            <Link
              href="/admin"
              aria-current={pathname.startsWith("/admin") ? "page" : undefined}
              onClick={() => setMenu(false)}
            >
              <ShieldCheck size={17} />
              Portal Instansi
              <ArrowRight size={15} />
            </Link>
            <Link
              href="/akun"
              aria-current={pathname.startsWith("/akun") ? "page" : undefined}
              onClick={() => setMenu(false)}
            >
              <UserRound size={17} />
              Akun saya
              <ArrowRight size={15} />
            </Link>
          </nav>
        )}
      </header>
      <dialog
        ref={dialog}
        className="search-dialog"
        onClick={(event) => {
          if (event.target === dialog.current) dialog.current?.close();
        }}
        aria-labelledby="search-title"
      >
        <div className="search-content">
          <div className="dialog-heading">
            <h2 id="search-title">Cari layanan</h2>
            <button
              aria-label="Tutup pencarian"
              onClick={() => dialog.current?.close()}
            >
              <X size={20} />
            </button>
          </div>
          <form
            className="search-field"
            onSubmit={(event) => {
              event.preventDefault();
              dialog.current?.close();
              router.push("/layanan?q=" + encodeURIComponent(query.trim()));
            }}
          >
            <Search size={18} />
            <input
              autoFocus
              aria-label="Kata kunci layanan"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari NIB, izin pangan, halal…"
            />
            <button aria-label="Cari di direktori">
              <ArrowRight size={18} />
            </button>
          </form>
          <p className="search-caption" aria-live="polite">
            {query
              ? results.length + " panduan ditemukan"
              : "Panduan yang tersedia"}
          </p>
          <ul>
            {results.map((s) => (
              <li key={s.id}>
                <Link
                  href={s.actions.guide}
                  onClick={() => dialog.current?.close()}
                >
                  <span>
                    <strong>{s.title}</strong>
                    <small>{s.buildingName}</small>
                  </span>
                  <ArrowRight size={17} />
                </Link>
              </li>
            ))}
          </ul>
          {!results.length && (
            <p className="search-empty">
              Coba kata kunci seperti “NIB”, “pangan”, atau “halal”.
            </p>
          )}
        </div>
      </dialog>
    </>
  );
}
