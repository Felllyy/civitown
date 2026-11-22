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
  Compass,
  Expand,
  Hand,
  Map,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Shrink,
  X,
} from "lucide-react";
import Village from "@/components/world/Village";
import { buildings, services, type BuildingId } from "@/data/catalog";
import LocationMenu from "./LocationMenu";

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
  const [command, setCommand] = useState<{
    kind: "in" | "out" | "reset";
    seq: number;
  } | null>(null);
  const hero = useRef<HTMLElement>(null);
  const denah = useRef<HTMLButtonElement>(null);
  const mapMenu = useRef<HTMLDivElement>(null);
  const item = services.find((s) => s.id === selected);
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
  function camera(kind: "in" | "out" | "reset") {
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
  }, [showMap]);
  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
        if (showMap) {
          setShowMap(false);
          denah.current?.focus();
        } else if (expanded) setExpanded(false);
        else if (selected) choose(null);
      }
    }
    function onPop() {
      const value = new URLSearchParams(window.location.search).get("lokasi");
      setSelected(isBuilding(value) ? value : null);
      setShowMap(false);
    }
    window.addEventListener("keydown", onEscape);
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("keydown", onEscape);
      window.removeEventListener("popstate", onPop);
    };
  }, [expanded, selected, showMap, choose]);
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
            onReady={ready}
          />
          <div className="map-status">
            <i />
            {mode === "2d"
              ? "PETA ILUSTRASI"
              : mode === "3d"
                ? "DESA INTERAKTIF"
                : "MEMUAT DESA"}
          </div>
          <div className="map-north" aria-hidden="true">
            <span>U</span>
            <svg width="23" height="27" viewBox="0 0 23 27">
              <path d="m11.5 1 6.8 22-6.8-5.3Z" fill="#658173" />
              <path
                d="m11.5 1-6.8 22 6.8-5.3Z"
                fill="#b9c9b5"
                stroke="#658173"
                strokeWidth=".65"
              />
            </svg>
          </div>
          <div className="map-tools">
            {mode === "3d" && (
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
          <article className="building-panel" aria-live="polite">
            <div className="panel-top">
              <span>
                <MapPin size={13} />
                Lokasi desa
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
            <button className="overview-link" onClick={() => camera("reset")}>
              <ArrowLeft size={13} />
              Kembali ke desa
            </button>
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
          <span>5 lokasi layanan</span>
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
            <ChevronDown size={13} />
          </button>
        </div>
      </div>
    </section>
  );
}
