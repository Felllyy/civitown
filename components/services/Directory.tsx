"use client";

import Image from "next/image";
import Link from "next/link";
import { useSyncExternalStore, type FormEvent } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Clock,
  FilePlus2,
  MapPin,
  Search,
  SearchX,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { agencies, categories, services } from "@/data/catalog";
import { locations } from "@/components/world/locations";
import { serviceIcons } from "./service-icons";
import styles from "./services.module.css";

interface DirectoryFilters {
  q: string;
  kategori: string;
  instansi: string;
}

const blank: DirectoryFilters = { q: "", kategori: "", instansi: "" };

function filteredServices({ q, kategori, instansi }: DirectoryFilters) {
  const terms = q.trim().toLocaleLowerCase("id").split(/\s+/).filter(Boolean);
  return services.filter((service) => {
    if (kategori && service.category !== kategori) return false;
    if (instansi && service.agencyId !== instansi) return false;
    const text = [
      service.title,
      service.summary,
      service.buildingName,
      service.category,
      service.authority,
      agencies[service.agencyId],
      ...service.keywords,
      ...service.relatedAuthorities,
    ]
      .join(" ")
      .toLocaleLowerCase("id");
    return terms.every((term) => text.includes(term));
  });
}

function subscribeToSearch(refresh: () => void) {
  window.addEventListener("popstate", refresh);
  window.addEventListener("civitown-directory-search", refresh);
  return () => {
    window.removeEventListener("popstate", refresh);
    window.removeEventListener("civitown-directory-search", refresh);
  };
}

function currentSearch() {
  return window.location.search.slice(1);
}

export default function Directory({ initialSearch }: { initialSearch: string }) {
  const search = useSyncExternalStore(subscribeToSearch, currentSearch, () => initialSearch);
  const params = new URLSearchParams(search);
  const agency = params.get("instansi") || "";
  const filters = {
    q: params.get("q") || "",
    kategori: categories.find((category) => category === params.get("kategori")) || "",
    instansi: Object.hasOwn(agencies, agency) ? agency : "",
  };
  const results = filteredServices(filters);
  const active = Boolean(filters.q || filters.kategori || filters.instansi);
  const isEditorialSpread = !active && results.length === 7;

  function update(next: DirectoryFilters) {
    const url = new URL(window.location.href);
    for (const [param, value] of Object.entries(next)) {
      if (value) url.searchParams.set(param, value);
      else url.searchParams.delete(param);
    }
    window.history.replaceState(null, "", url);
    window.dispatchEvent(new Event("civitown-directory-search"));
  }

  function resetFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    update(blank);
  }

  function cardLayoutVariant(index: number): "lead" | "duo" | "single" | "standard" {
    if (isEditorialSpread) {
      if (index === 0) return "lead";
      if (index >= 5) return "duo";
      return "standard";
    }
    if (results.length === 1) return "single";
    if (results.length === 2 || results.length === 4) return "duo";
    return "standard";
  }

  return (
    <>
      <form
        action="/layanan"
        method="get"
        role="search"
        aria-label="Pencarian direktori"
        className={styles.searchTools}
        data-animate="rise"
        data-delay="120"
        onSubmit={(event) => event.preventDefault()}
      >
        <div className={styles.searchRow}>
          <label className={styles.searchBox}>
            <Search size={19} aria-hidden="true" />
            <input
              type="search"
              name="q"
              aria-label="Cari layanan"
              placeholder="Cari NIB, halal, SPP-IRT, atau layanan lain"
              autoComplete="off"
              value={filters.q}
              onChange={(event) => update({ ...filters, q: event.target.value })}
            />
          </label>
          <label className={styles.selectBox}>
            <SlidersHorizontal size={16} aria-hidden="true" />
            <span className={styles.selectValue} aria-hidden="true">
              {filters.instansi
                ? agencies[filters.instansi as keyof typeof agencies]
                : "Semua instansi"}
            </span>
            <select
              name="instansi"
              aria-label="Filter instansi"
              value={filters.instansi}
              onChange={(event) => update({ ...filters, instansi: event.target.value })}
            >
              <option value="">Semua instansi</option>
              {Object.entries(agencies).map(([id, name]) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        </div>
        <fieldset className={styles.filters}>
          <legend className={styles.srOnly}>Kategori layanan</legend>
          {["", ...categories].map((category) => (
            <label className={styles.filterLabel} key={category}>
              <input
                type="radio"
                name="kategori"
                value={category}
                checked={filters.kategori === category}
                onChange={() => update({ ...filters, kategori: category })}
              />
              <span>{category || "Semua layanan"}</span>
            </label>
          ))}
        </fieldset>
        <noscript>
          <button className={styles.primary} type="submit">
            Tampilkan hasil
          </button>
        </noscript>
      </form>

      <div className={styles.resultHeading} data-animate="rise" data-delay="160">
        <p role="status" aria-live="polite">
          <strong>{results.length}</strong> layanan ditemukan
          {!active && <span className={styles.resultSub}> · Tersusun berdasarkan alur legalitas usaha</span>}
        </p>
        {active && (
          <form method="get" action="/layanan" onSubmit={resetFilters}>
            <button type="submit">
              <X size={14} aria-hidden="true" />
              Hapus filter
            </button>
          </form>
        )}
      </div>

      {results.length ? (
        <ul className={styles.cards} data-editorial={isEditorialSpread ? "true" : "false"}>
          {results.map((service, index) => {
            const ServiceIcon = serviceIcons[service.buildingId];
            const site = locations[service.buildingId];
            const variant = cardLayoutVariant(index);
            return (
              <li
                key={service.id}
                className={styles.serviceCard}
                data-service={service.id}
                data-variant={variant}
                data-animate="card"
                data-delay={String(Math.min((index % 3) * 75, 225))}
              >
                <div className={styles.cardArt}>
                  <span className={styles.cardIndexBadge} style={{ backgroundColor: site.ink }}>
                    {site.number}
                  </span>
                  <span className={styles.cardBuildingPill}>{service.buildingName}</span>
                  <Image
                    src={`/world/${service.buildingId}.webp`}
                    alt=""
                    width={420}
                    height={300}
                    data-parallax={variant === "lead" || variant === "single" ? "14" : "10"}
                    sizes="(max-width: 650px) 85vw, (max-width: 1000px) 43vw, 420px"
                  />
                </div>
                <div className={styles.cardMain}>
                  <div className={styles.cardBody}>
                    <div className={styles.cardMetaRow}>
                      <div className={styles.cardTop}>
                        <span className={styles.iconTile}>
                          <ServiceIcon size={15} strokeWidth={1.8} aria-hidden="true" />
                        </span>
                        <span className={styles.category}>{service.category}</span>
                      </div>
                      <span className={styles.cardEstimate}>
                        <Clock size={12} aria-hidden="true" />
                        {service.processingEstimate}
                      </span>
                    </div>
                    <h2>
                      <Link href={service.actions.guide}>{service.title}</Link>
                    </h2>
                    <p>{service.summary}</p>
                    {(variant === "lead" || variant === "single") && (
                      <ul className={styles.cardHighlights}>
                        {service.requirements.slice(0, 2).map((req) => (
                          <li key={req}>
                            <Check size={13} strokeWidth={2.2} aria-hidden="true" />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                    <small>{service.audience}</small>
                  </div>
                  <div className={styles.cardActions}>
                    <Link
                      className={styles.guideLink}
                      href={service.actions.guide}
                      aria-label={`Buka panduan ${service.title}`}
                    >
                      Buka layanan
                      <ArrowRight size={15} aria-hidden="true" />
                    </Link>
                    <div className={styles.cardMinorLinks}>
                      <Link
                        href={service.actions.apply}
                        aria-label={`Ajukan ${service.title}`}
                        title="Ajukan layanan di CIVITOWN"
                      >
                        <FilePlus2 size={16} aria-hidden="true" />
                      </Link>
                      <Link
                        href={service.actions.village}
                        aria-label={`Lihat ${service.buildingName} di desa`}
                        title={`Lihat ${service.buildingName} di desa`}
                      >
                        <MapPin size={16} aria-hidden="true" />
                      </Link>
                      <a
                        href={service.portal.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Buka ${service.portal.label} di tab baru`}
                        title={service.portal.label}
                      >
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.empty} data-animate="rise">
          <SearchX size={30} strokeWidth={1.6} aria-hidden="true" />
          <h2>Layanan belum ditemukan</h2>
          <p>Coba kata kunci yang lebih singkat atau tampilkan semua layanan yang tersedia.</p>
          <form method="get" action="/layanan" onSubmit={resetFilters}>
            <button className={styles.primary} type="submit">
              Tampilkan semua layanan
            </button>
          </form>
        </div>
      )}
    </>
  );
}
