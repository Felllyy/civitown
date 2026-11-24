"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  FileCheck2,
  Hand,
  Landmark,
  LayoutDashboard,
  Lock,
  Map,
  MapPin,
  Minus,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Shrink,
  Sun,
  Sunset,
  X,
} from "lucide-react";
import Village from "@/components/world/Village";
import { locationIds, locations, type Atmosphere } from "@/components/world/locations";
import { buildings, findService, services, type BuildingId } from "@/data/catalog";
import {
  canManageBuilding,
  isBuildingLockedForAuth,
  type AuthIdentity,
} from "@/lib/auth/types";
import { institutionByBuilding, institutions } from "@/lib/platform/institutions";
import type { BuildingMapStat } from "@/lib/platform/store";
import LocationMenu from "./LocationMenu";

function isBuilding(id: string | null): id is BuildingId {
  return id !== null && Object.hasOwn(buildings, id);
}

export default function Explorer({
  auth,
  initialLocation,
  initialStats,
}: {
  auth: AuthIdentity;
  initialLocation: string | null;
  initialStats?: Record<BuildingId, BuildingMapStat>;
}) {
  const isAdminScoped = auth.role === "admin_instansi";
  const isSuperAdmin = auth.role === "super_admin";
  const authorizedBuildingId = isAdminScoped ? auth.managedBuildingId : null;
  const ownInstitution =
    isAdminScoped && auth.institutionId ? institutions[auth.institutionId] : null;

  // Automatically focus an institution admin's camera onto their own building on entry
  const defaultSelected: BuildingId | null = isBuilding(initialLocation)
    ? initialLocation
    : authorizedBuildingId;

  const [selected, setSelected] = useState<BuildingId | null>(defaultSelected);
  const [stats, setStats] = useState<Record<BuildingId, BuildingMapStat> | undefined>(initialStats);
  const [showMap, setShowMap] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [mode, setMode] = useState<"3d" | "2d" | null>(null);
  const [atmosphere, setAtmosphere] = useState<Atmosphere>("siang");
  const [command, setCommand] = useState<{
    kind: "in" | "out" | "reset" | "north";
    seq: number;
  } | null>(null);
  const hero = useRef<HTMLElement>(null);
  const denah = useRef<HTMLButtonElement>(null);
  const mapMenu = useRef<HTMLDivElement>(null);

  const item = services.find((s) => s.id === selected);
  const selectedInstitution = selected ? institutionByBuilding[selected] : null;
  const selectedStat = selected ? stats?.[selected] : undefined;
  const isSelectedLocked = Boolean(selected && isBuildingLockedForAuth(auth, selected));
  const canManageSelected = Boolean(selected && canManageBuilding(auth, selected));
  const institutionServices = selectedInstitution
    ? selectedInstitution.serviceIds
        .map((id) => findService(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
    : [];
  const selectedIndex = selected ? locationIds.indexOf(selected) : -1;
  const ready = useCallback((value?: "3d" | "2d") => setMode(value ?? "3d"), []);

  // Refresh role-scoped notification counters when returning to the tab
  useEffect(() => {
    let active = true;
    async function refreshStats() {
      try {
        const res = await fetch("/api/map-stats", { cache: "no-store" });
        if (!res.ok) return;
        const data = (await res.json()) as { stats?: Record<BuildingId, BuildingMapStat> };
        if (active && data.stats) setStats(data.stats);
      } catch {
        // Keep last known counters silently on transient network issues
      }
    }
    const onFocus = () => {
      void refreshStats();
    };
    window.addEventListener("focus", onFocus);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
    };
  }, []);

  const choose = useCallback((id: string | null) => {
    if (id !== null && !isBuilding(id)) return;
    setSelected(id);
    setShowMap(false);
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("lokasi", id);
    else url.searchParams.delete("lokasi");
    window.history.replaceState(window.history.state, "", url);
  }, []);

  const stepLocation = useCallback(
    (delta: number) => {
      if (!selected) return;
      const current = locationIds.indexOf(selected);
      const next = locationIds[(current + delta + locationIds.length) % locationIds.length];
      choose(next);
    },
    [selected, choose],
  );

  function camera(kind: "in" | "out" | "reset" | "north") {
    if (kind === "reset") choose(null);
    setCommand((previous) => ({ kind, seq: (previous?.seq ?? 0) + 1 }));
  }

  function openMap() {
    setShowMap((v) => !v);
  }

  useEffect(() => {
    if (!showMap) return;
    mapMenu.current
      ?.querySelector<HTMLButtonElement>(".location-choice")
      ?.focus({ preventScroll: true });
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node | null;
      if (!target) return;
      if (mapMenu.current?.contains(target) || denah.current?.contains(target)) return;
      setShowMap(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [showMap]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (document.querySelector("dialog[open]")) return;
      const target = event.target as HTMLElement | null;
      const typing =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (event.key === "Escape") {
        if (showMap) {
          setShowMap(false);
          denah.current?.focus();
        } else if (expanded) setExpanded(false);
        else if (selected) choose(null);
      } else if (!typing && selected && !showMap) {
        if (event.key === "ArrowRight") {
          event.preventDefault();
          stepLocation(1);
        } else if (event.key === "ArrowLeft") {
          event.preventDefault();
          stepLocation(-1);
        }
      }
    }
    function onPop() {
      const value = new URLSearchParams(window.location.search).get("lokasi");
      setSelected(isBuilding(value) ? value : null);
      setShowMap(false);
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("popstate", onPop);
    };
  }, [expanded, selected, showMap, choose, stepLocation]);

  useEffect(() => {
    if (!expanded) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const siblingElements = [
      ...document.querySelectorAll<HTMLElement>(
        ".global-header,.global-footer,.featured-section,.help-band,.skip-link",
      ),
    ];
    siblingElements.forEach((el) => {
      el.inert = true;
    });
    return () => {
      document.body.style.overflow = originalOverflow;
      siblingElements.forEach((el) => {
        el.inert = false;
      });
    };
  }, [expanded]);

  const statusText =
    mode === null
      ? "MEMUAT DESA"
      : isAdminScoped && ownInstitution
        ? `ADMIN ${ownInstitution.code} · ${mode === "2d" ? "PETA" : atmosphere === "senja" ? "SENJA" : "WORKSPACE 3D"}`
        : isSuperAdmin
          ? `SUPER ADMIN · ${mode === "2d" ? "PETA 5 INSTANSI" : atmosphere === "senja" ? "SENJA" : "5 INSTANSI"}`
          : mode === "2d"
            ? "PETA ILUSTRASI"
            : atmosphere === "senja"
              ? "DESA · SENJA"
              : "DESA INTERAKTIF";

  return (
    <section
      className={
        "explorer" +
        (expanded ? " is-expanded" : "") +
        (item ? " has-selection" : "")
      }
      data-atmosphere={mode === "3d" ? atmosphere : "siang"}
      data-user-role={auth.role}
      data-user-institution={auth.institutionId ?? ""}
      ref={hero}
      aria-label="Jelajahi desa Civitown"
      id="desa"
    >
      <div className="explorer-stage">
        <div className="contours" aria-hidden="true" />
        <div className="hero-copy">
          {isAdminScoped && ownInstitution ? (
            <>
              <div className="atlas-kicker">
                <span />
                WORKSPACE 3D · {ownInstitution.code}
              </div>
              <h1>
                Gedung
                <br />
                <em>{ownInstitution.shortName}.</em>
              </h1>
              <p>
                Aktif sebagai <strong>{auth.name}</strong> ({auth.title}). Gedung instansi Anda
                disorot penuh; gedung lain tampil read-only sesuai kewenangan.
              </p>
              <div className="hero-actions">
                <Link className="primary-action" href={`/admin/${ownInstitution.id}`}>
                  <Landmark size={16} />
                  Dasbor {ownInstitution.shortName}
                  <ArrowRight size={15} />
                </Link>
                {authorizedBuildingId && (
                  <button
                    type="button"
                    className="hero-text-link hero-inline-btn"
                    onClick={() => choose(authorizedBuildingId)}
                  >
                    Fokus gedung Anda
                    <ArrowUpRight size={15} />
                  </button>
                )}
              </div>
            </>
          ) : isSuperAdmin ? (
            <>
              <div className="atlas-kicker">
                <span />
                SUPER ADMIN · KENDALI LINTAS INSTANSI
              </div>
              <h1>
                Pantau Desa
                <br />
                <em>Civitown.</em>
              </h1>
              <p>
                Akses pengawasan menyeluruh untuk 5 instansi pemerintah, pemantauan antrean
                permohonan, dan kendali gedung secara real-time.
              </p>
              <div className="hero-actions">
                <Link className="primary-action" href="/admin/super">
                  <ShieldCheck size={16} />
                  Dasbor Super Admin
                  <ArrowRight size={15} />
                </Link>
                <button
                  type="button"
                  className="hero-text-link hero-inline-btn"
                  onClick={() => setShowMap(true)}
                >
                  Pilih gedung 3D
                  <ArrowUpRight size={15} />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="atlas-kicker">
                <span />
                ATLAS LAYANAN UMKM
              </div>
              <h1>
                Jelajahi Desa
                <br />
                <em>Civitown.</em>
              </h1>
              <p>
                Temukan panduan perizinan, pengajuan layanan usaha, dan pendampingan
                instansi di satu desa digital interaktif.
              </p>
              <div className="hero-actions">
                <button
                  className="primary-action"
                  onClick={() => {
                    setShowMap(true);
                    if (window.matchMedia("(max-width: 760px)").matches)
                      denah.current?.scrollIntoView({ block: "nearest" });
                  }}
                >
                  <Compass size={17} />
                  Mulai jelajah
                  <ArrowRight size={16} />
                </button>
                <Link className="hero-text-link" href="/layanan">
                  Lihat direktori
                  <ArrowUpRight size={15} />
                </Link>
              </div>
            </>
          )}
        </div>

        <div className="world-frame">
          <Village
            selected={selected}
            onSelect={choose}
            command={command}
            atmosphere={atmosphere}
            stats={stats}
            authorizedBuildingId={authorizedBuildingId}
            isAdminScoped={isAdminScoped}
            isSuperAdmin={isSuperAdmin}
            onReady={ready}
          />
          <div
            className={
              "map-status" +
              (mode === null ? " is-loading" : mode === "3d" ? " is-live" : "") +
              (isAdminScoped || isSuperAdmin ? " is-admin-badge" : "")
            }
          >
            <i />
            {statusText}
          </div>

          {mode === "3d" ? (
            <button
              type="button"
              className="map-north"
              onClick={() => camera("north")}
              aria-label="Luruskan arah utara"
              title="Luruskan arah utara"
            >
              <span>U</span>
              <svg width="20" height="23" viewBox="0 0 23 27" aria-hidden="true">
                <path d="m11.5 1 6.8 22-6.8-5.3Z" fill="#2d5a47" />
                <path
                  d="m11.5 1-6.8 22 6.8-5.3Z"
                  fill="#b9ccb3"
                  stroke="#2d5a47"
                  strokeWidth=".7"
                />
              </svg>
            </button>
          ) : (
            <div className="map-north" aria-hidden="true">
              <span>U</span>
              <svg width="20" height="23" viewBox="0 0 23 27">
                <path d="m11.5 1 6.8 22-6.8-5.3Z" fill="#2d5a47" />
                <path
                  d="m11.5 1-6.8 22 6.8-5.3Z"
                  fill="#b9ccb3"
                  stroke="#2d5a47"
                  strokeWidth=".7"
                />
              </svg>
            </div>
          )}

          <div className="map-tools">
            {mode === "3d" && (
              <>
                <button
                  type="button"
                  className={"atmosphere-toggle" + (atmosphere === "senja" ? " is-dusk" : "")}
                  aria-label={atmosphere === "siang" ? "Ubah suasana ke senja" : "Ubah suasana ke siang"}
                  aria-pressed={atmosphere === "senja"}
                  title={atmosphere === "siang" ? "Suasana senja" : "Suasana siang"}
                  onClick={() => setAtmosphere((v) => (v === "siang" ? "senja" : "siang"))}
                >
                  {atmosphere === "siang" ? <Sunset /> : <Sun />}
                </button>
                <div className="zoom-tools">
                  <button
                    aria-label="Perbesar desa"
                    title="Perbesar"
                    onClick={() => camera("in")}
                  >
                    <Plus />
                  </button>
                  <button
                    aria-label="Perkecil desa"
                    title="Perkecil"
                    onClick={() => camera("out")}
                  >
                    <Minus />
                  </button>
                  <button
                    aria-label="Atur ulang kamera"
                    title="Tampilan awal"
                    onClick={() => camera("reset")}
                  >
                    <RotateCcw />
                  </button>
                </div>
              </>
            )}
            <button
              aria-label={expanded ? "Tutup layar penuh" : "Layar penuh desa"}
              aria-pressed={expanded}
              title="Layar penuh"
              onClick={() => setExpanded((v) => !v)}
            >
              {expanded ? <Shrink /> : <Expand />}
            </button>
          </div>
        </div>

        {item && selected && selectedInstitution && (
          <article
            key={selected}
            className={"building-panel" + (isSelectedLocked ? " is-locked-panel" : "")}
            data-building-panel={selected}
            data-locked={isSelectedLocked ? "true" : "false"}
            aria-live="polite"
          >
            <div className="panel-top">
              <span className="panel-badge-row">
                <span
                  className="panel-number"
                  style={{
                    backgroundColor: isSelectedLocked ? "#748279" : locations[selected].ink,
                  }}
                >
                  {isSelectedLocked ? <Lock size={11} aria-hidden="true" /> : locations[selected].number}
                </span>
                <span>{selectedInstitution.shortName}</span>
                {canManageSelected && (
                  <span className="panel-authority-pill">
                    {isSuperAdmin ? "Super Admin" : "Instansi Anda"}
                  </span>
                )}
              </span>
              <button
                aria-label="Tutup informasi bangunan"
                onClick={() => choose(null)}
              >
                <X size={17} />
              </button>
            </div>

            <div className="panel-header-row">
              <div>
                <h2>{buildings[selected].name}</h2>
                <p className="panel-inst-name">{selectedInstitution.name}</p>
              </div>
              <Image
                className="building-thumb"
                src={"/world/" + selected + ".webp"}
                width={108}
                height={74}
                alt=""
              />
            </div>

            {isSelectedLocked && ownInstitution && (
              <div className="panel-locked-banner" role="status" data-locked-notice="true">
                <Lock size={14} aria-hidden="true" />
                <div>
                  <strong>Di Luar Kewenangan Instansi</strong>
                  <p>
                    Anda masuk sebagai Admin {ownInstitution.shortName}. Gedung{" "}
                    {selectedInstitution.shortName} hanya menampilkan informasi publik (read-only)
                    dan fitur pengelolaannya dinonaktifkan.
                  </p>
                </div>
              </div>
            )}

            <p className="panel-desc">{selectedInstitution.description}</p>

            {/* Operational metrics: ONLY shown to authorized institution admin or super admin */}
            {canManageSelected && (
              <div className="panel-metrics" aria-label="Ringkasan antrean instansi">
                <div>
                  <strong>{String(selectedStat?.pendingApplications ?? 0).padStart(2, "0")}</strong>
                  <span>Permohonan menunggu</span>
                </div>
                <div>
                  <strong>{String(selectedStat?.documentsToReview ?? 0).padStart(2, "0")}</strong>
                  <span>Berkas perlu verifikasi</span>
                </div>
              </div>
            )}

            {/* Citizen's own active submission metrics (if any) */}
            {auth.role === "warga" && selectedStat && selectedStat.totalApplications > 0 && (
              <div className="panel-metrics" aria-label="Status pengajuan Anda di instansi ini">
                <div>
                  <strong>{String(selectedStat.pendingApplications).padStart(2, "0")}</strong>
                  <span>Ajuan Anda aktif</span>
                </div>
                <div>
                  <strong>{String(selectedStat.totalApplications).padStart(2, "0")}</strong>
                  <span>Total ajuan Anda</span>
                </div>
              </div>
            )}

            <div className="panel-services-list">
              <span className="panel-sublabel">
                <FileCheck2 size={12} />{" "}
                {isSelectedLocked ? "Informasi layanan publik" : "Layanan tersedia"}
              </span>
              <div className="panel-service-chips">
                {institutionServices.map((svc) => (
                  <Link key={svc.id} href={svc.actions.guide} className="panel-service-chip">
                    <span>{svc.title}</span>
                    <ArrowRight size={12} />
                  </Link>
                ))}
              </div>
            </div>

            <details className="panel-prep">
              <summary>
                <Phone size={12} /> Kontak & jam layanan
              </summary>
              <p>
                {selectedInstitution.address}
                <br />
                Telp: {selectedInstitution.phone} · {selectedInstitution.email}
                <br />
                {selectedInstitution.serviceHours}
              </p>
            </details>

            {/* Role-Aware Action Buttons */}
            <div className="panel-actions">
              {isSelectedLocked && ownInstitution && authorizedBuildingId ? (
                <>
                  <button
                    type="button"
                    className="panel-locked-btn"
                    disabled
                    aria-disabled="true"
                    title={`Fitur pengelolaan ${selectedInstitution.shortName} berada di luar kewenangan Admin ${ownInstitution.shortName}`}
                  >
                    <Lock size={13} aria-hidden="true" />
                    Kelola Terkunci
                  </button>
                  <button
                    type="button"
                    className="primary-action"
                    onClick={() => choose(authorizedBuildingId)}
                  >
                    Ke {buildings[authorizedBuildingId].name}
                    <ArrowRight size={14} />
                  </button>
                </>
              ) : canManageSelected ? (
                <>
                  <Link
                    className="primary-action"
                    href={`/admin/${selectedInstitution.id}`}
                  >
                    <ShieldCheck size={14} />
                    {isSuperAdmin
                      ? `Kelola ${selectedInstitution.shortName}`
                      : `Dasbor ${selectedInstitution.shortName}`}
                    <ArrowRight size={14} />
                  </Link>
                  <Link
                    className="panel-admin-btn"
                    href={
                      isSuperAdmin
                        ? "/admin/super"
                        : `/admin/${selectedInstitution.id}?status=diajukan`
                    }
                  >
                    {isSuperAdmin ? "Super Admin" : "Antrean Masuk"}
                  </Link>
                </>
              ) : (
                <>
                  <Link className="primary-action" href={item.actions.guide}>
                    Buka panduan
                    <ArrowRight size={15} />
                  </Link>
                  {auth.role === "warga" && (
                    <Link className="panel-admin-btn" href="/dasbor">
                      <LayoutDashboard size={13} />
                      Dasbor UMKM
                    </Link>
                  )}
                  {auth.role === "petugas" && (
                    <Link className="panel-admin-btn" href="/pendampingan">
                      Meja Petugas
                    </Link>
                  )}
                </>
              )}
            </div>

            <div className="panel-footer">
              <button className="overview-link" onClick={() => camera("reset")}>
                <ArrowLeft size={13} />
                Kembali ke desa
              </button>
              <div className="panel-tour" role="group" aria-label="Jelajah antar bangunan">
                <button
                  type="button"
                  aria-label="Lokasi sebelumnya"
                  title="Lokasi sebelumnya"
                  onClick={() => stepLocation(-1)}
                >
                  <ChevronLeft size={14} />
                </button>
                <span>
                  {selectedIndex + 1}/{locationIds.length}
                </span>
                <button
                  type="button"
                  aria-label="Lokasi berikutnya"
                  title="Lokasi berikutnya"
                  onClick={() => stepLocation(1)}
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </article>
        )}

        {showMap && (
          <div ref={mapMenu} className="map-menu-wrap">
            <LocationMenu
              selected={selected}
              authorizedBuildingId={authorizedBuildingId}
              isAdminScoped={isAdminScoped}
              onSelect={choose}
              onClose={() => {
                setShowMap(false);
                denah.current?.focus();
              }}
            />
          </div>
        )}
      </div>

      <div className="map-bar">
        <div className="map-address">
          <MapPin size={15} />
          <strong>Desa Civitown</strong>
          <span className="tiny-divider" />
          {item ? (
            <span className="map-active-loc">
              <i
                style={{
                  backgroundColor: isSelectedLocked
                    ? "#748279"
                    : locations[item.buildingId].ink,
                }}
              />
              {item.buildingName}
              {isSelectedLocked ? " (Terkunci)" : ""}
            </span>
          ) : isAdminScoped && ownInstitution ? (
            <span className="map-active-loc">
              <i style={{ backgroundColor: ownInstitution.color }} />
              Workspace {ownInstitution.shortName}
            </span>
          ) : (
            <span>5 lokasi layanan</span>
          )}
        </div>
        <div className="bar-right">
          {isAdminScoped && ownInstitution && authorizedBuildingId && selected !== authorizedBuildingId && (
            <button
              type="button"
              className="own-building-shortcut"
              onClick={() => choose(authorizedBuildingId)}
            >
              <Landmark size={13} />
              Fokus {ownInstitution.shortName}
            </button>
          )}
          <span className="interaction-tip">
            {mode === "3d" ? <Hand size={14} /> : <Check size={14} />}{" "}
            {isAdminScoped
              ? "Seret untuk memutar · Gedung Anda disorot penuh"
              : mode === "3d"
                ? "Seret untuk memutar · Klik bangunan"
                : "Pilih bangunan untuk melihat layanan"}
          </span>
          <button
            className="plan-trigger"
            ref={denah}
            aria-expanded={showMap}
            onClick={openMap}
          >
            <Map size={15} />
            Denah desa
            <ChevronDown size={13} className={showMap ? "is-open" : undefined} />
          </button>
        </div>
      </div>
    </section>
  );
}
