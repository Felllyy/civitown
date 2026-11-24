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
import { institutionByBuilding } from "@/lib/platform/institutions";
import type { BuildingMapStat } from "@/lib/platform/store";
import LocationMenu from "./LocationMenu";

function isBuilding(id: string | null): id is BuildingId {
  return id !== null && Object.hasOwn(buildings, id);
}

export default function Explorer({
  initialLocation,
  initialStats,
}: {
  initialLocation: string | null;
  initialStats?: Record<BuildingId, BuildingMapStat>;
}) {
  const [selected, setSelected] = useState<BuildingId | null>(
    isBuilding(initialLocation) ? initialLocation : null,
  );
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
  const institutionServices = selectedInstitution
    ? selectedInstitution.serviceIds
        .map((id) => findService(id))
        .filter((s): s is NonNullable<typeof s> => Boolean(s))
    : [];
  const selectedIndex = selected ? locationIds.indexOf(selected) : -1;
  const ready = useCallback(
    (value?: "3d" | "2d") => setMode(value ?? "3d"),
    [],
  );

  // Refresh dynamic notification counters when returning to the tab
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
    const onFocus = () => { void refreshStats(); };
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

  const stepLocation = useCallback((delta: number) => {
    if (!selected) return;
    const current = locationIds.indexOf(selected);
    const next = locationIds[(current + delta + locationIds.length) % locationIds.length];
    choose(next);
  }, [selected, choose]);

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
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable);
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

  return (
    <section
      className={
        "explorer" +
        (expanded ? " is-expanded" : "") +
        (item ? " has-selection" : "")
      }
      data-atmosphere={mode === "3d" ? atmosphere : "siang"}
      ref={hero}
      aria-label="Jelajahi desa Civitown"
      id="desa"
    >
      <div className="explorer-stage">
        <div className="contours" aria-hidden="true" />
        <div className="hero-copy">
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
        </div>
        <div className="world-frame">
          <Village
            selected={selected}
            onSelect={choose}
            command={command}
            atmosphere={atmosphere}
            stats={stats}
            onReady={ready}
          />
          <div className={"map-status" + (mode === null ? " is-loading" : mode === "3d" ? " is-live" : "")}>
            <i />
            {mode === "2d"
              ? "PETA ILUSTRASI"
              : mode === "3d"
                ? atmosphere === "senja" ? "DESA · SENJA" : "DESA INTERAKTIF"
                : "MEMUAT DESA"}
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
          <article key={selected} className="building-panel" aria-live="polite">
            <div className="panel-top">
              <span className="panel-badge-row">
                <span
                  className="panel-number"
                  style={{ backgroundColor: locations[selected].ink }}
                >
                  {locations[selected].number}
                </span>
                <span>{selectedInstitution.shortName}</span>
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
            <p className="panel-desc">{selectedInstitution.description}</p>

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

            <div className="panel-services-list">
              <span className="panel-sublabel">
                <FileCheck2 size={12} /> Layanan tersedia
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

            <div className="panel-actions">
              <Link className="primary-action" href={item.actions.guide}>
                Buka panduan
                <ArrowRight size={15} />
              </Link>
              <Link
                className="panel-admin-btn"
                href={`/admin/${selectedInstitution.id}/login`}
              >
                <ShieldCheck size={14} />
                ADMIN LOGIN
              </Link>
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
                <span>{selectedIndex + 1}/{locationIds.length}</span>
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
              <i style={{ backgroundColor: locations[item.buildingId].ink }} />
              {item.buildingName}
            </span>
          ) : (
            <span>5 lokasi layanan</span>
          )}
        </div>
        <div className="bar-right">
          <span className="interaction-tip">
            {mode === "3d" ? <Hand size={14} /> : <Check size={14} />}{" "}
            {mode === "3d"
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
