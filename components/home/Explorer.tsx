"use client";

import Link from "next/link";
import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Expand,
  Hand,
  Map,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Shrink,
  Sun,
  Sunset,
  X,
} from "lucide-react";
import Village from "@/components/world/Village";
import { locationIds, locations, type Atmosphere } from "@/components/world/locations";
import { buildings, services, type BuildingId } from "@/data/catalog";
import LocationMenu from "./LocationMenu";

const panelAgencies: Record<BuildingId, string> = {
  perizinan: "DPMPTSP · OSS",
  umkm: "Dinas Koperasi & UKM",
  pangan: "Dinas Kesehatan · BPOM",
  halal: "BPJPH · SIHALAL",
  informasi: "BKPM · OSS Nasional",
};

function isBuilding(id: string | null): id is BuildingId {
  return id !== null && Object.hasOwn(buildings, id);
}

export default function Explorer({
  initialLocation,
}: {
  initialLocation: string | null;
}) {
  const [selected, setSelected] = useState<BuildingId | null>(
    isBuilding(initialLocation) ? initialLocation : null,
  );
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
  const selectedIndex = selected ? locationIds.indexOf(selected) : -1;
  const ready = useCallback(
    (value?: "3d" | "2d") => setMode(value ?? "3d"),
    [],
  );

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
            Temukan panduan perizinan dan pendampingan usaha di satu desa
            digital interaktif.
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
        {item && (
          <article key={item.id} className="building-panel" aria-live="polite">
            <div className="panel-top">
              <span className="panel-badge-row">
                <span
                  className="panel-number"
                  style={{ backgroundColor: locations[item.buildingId].ink }}
                >
                  {locations[item.buildingId].number}
                </span>
                <span>{panelAgencies[item.buildingId]}</span>
              </span>
              <button
                aria-label="Tutup informasi bangunan"
                onClick={() => choose(null)}
              >
                <X size={17} />
              </button>
            </div>
            <Image
              className="building-thumb"
              src={"/world/" + item.id + ".webp"}
              width={138}
              height={94}
              alt=""
            />
            <h2>{item.buildingName}</h2>
            <p>{buildings[item.buildingId].purpose}</p>
            <p className="panel-service">
              <BookOpen size={15} />
              {item.title}
            </p>
            <details className="panel-prep">
              <summary>{item.preparationTitle}</summary>
              <p>{item.requirements[0]}</p>
            </details>
            <div className="panel-actions">
              <Link className="primary-action" href={item.actions.guide}>
                Buka panduan
                <ArrowRight size={15} />
              </Link>
              <a
                className="panel-source"
                href={item.portal.url}
                target="_blank"
                rel="noreferrer"
              >
                Portal resmi
                <ArrowUpRight size={14} />
              </a>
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
