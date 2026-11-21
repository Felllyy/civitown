"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronDown, ExternalLink, MapPin, Search, SearchX, SlidersHorizontal, X } from "lucide-react";
import { agencies, categories, services } from "@/data/catalog";
import { serviceIcons } from "./service-icons";
import styles from "./services.module.css";

export interface DirectoryFilters {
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
    const text = [service.title, service.summary, service.buildingName, service.category, service.authority, agencies[service.agencyId], ...service.keywords, ...service.relatedAuthorities].join(" ").toLocaleLowerCase("id");
    return terms.every((term) => text.includes(term));
  });
}

export default function Directory({ initial }: { initial: DirectoryFilters }) {
  const [filters, setFilters] = useState(initial);
  const results = filteredServices(filters);
  const active = Boolean(filters.q || filters.kategori || filters.instansi);

  useEffect(() => {
    const readUrl = () => {
      const params = new URLSearchParams(window.location.search);
      setFilters({ q: params.get("q") || "", kategori: params.get("kategori") || "", instansi: params.get("instansi") || "" });
    };
    window.addEventListener("popstate", readUrl);
    return () => window.removeEventListener("popstate", readUrl);
  }, []);

  function update(next: DirectoryFilters) {
    setFilters(next);
    const url = new URL(window.location.href);
    for (const [param, value] of Object.entries(next)) {
      if (value) url.searchParams.set(param, value);
      else url.searchParams.delete(param);
    }
    window.history.replaceState(null, "", url);
  }

  return (
    <>
      <form action="/layanan" method="get" role="search" aria-label="Pencarian direktori" className={styles.searchTools} onSubmit={(event) => event.preventDefault()}>
        <div className={styles.searchRow}>
          <label className={styles.searchBox}>
            <Search size={21} aria-hidden="true" />
            <input type="search" name="q" aria-label="Cari layanan" placeholder="Cari layanan, misalnya NIB atau sertifikasi halal" autoComplete="off" value={filters.q} onChange={(event) => update({ ...filters, q: event.target.value })} />
          </label>
          <label className={styles.selectBox}>
            <SlidersHorizontal size={16} aria-hidden="true" />
            <select name="instansi" aria-label="Filter instansi" value={filters.instansi} onChange={(event) => update({ ...filters, instansi: event.target.value })}>
              <option value="">Semua instansi</option>
              {Object.entries(agencies).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </label>
        </div>
        <fieldset className={styles.filters}>
          <legend className={styles.srOnly}>Kategori layanan</legend>
          {["", ...categories].map((category) => (
            <label className={styles.filterLabel} key={category}>
              <input type="radio" name="kategori" value={category} checked={filters.kategori === category} onChange={() => update({ ...filters, kategori: category })} />
              <span>{category || "Semua layanan"}</span>
            </label>
          ))}
        </fieldset>
        <noscript><button className={styles.primary} type="submit">Tampilkan hasil</button></noscript>
      </form>
      <div className={styles.resultHeading}>
        <p role="status" aria-live="polite"><strong>{results.length}</strong> layanan ditemukan</p>
        {active && <button type="button" onClick={() => update(blank)}><X size={14} aria-hidden="true" />Hapus filter</button>}
      </div>
      {results.length ? (
        <ul className={styles.cards}>
          {results.map((service) => {
            const ServiceIcon = serviceIcons[service.buildingId];
            return (
              <li key={service.id} className={styles.serviceCard} data-service={service.id}>
                <div className={styles.cardArt}>
                  <Image src={`/world/${service.buildingId}.webp`} alt="" width={420} height={300} sizes="(max-width: 650px) 85vw, (max-width: 1000px) 43vw, 380px" />
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardTop}>
                    <span className={styles.iconTile}><ServiceIcon size={16} strokeWidth={1.8} aria-hidden="true" /></span>
                    <span className={styles.category}>{service.category}</span>
                  </div>
                  <h2><Link href={service.actions.guide}>{service.title}</Link></h2>
                  <p>{service.summary}</p>
                  <small>{service.audience}</small>
                </div>
                <div className={styles.cardActions}>
                  <Link className={styles.guideLink} href={service.actions.guide} aria-label={`Buka panduan ${service.title}`}>Buka panduan <ArrowRight size={15} aria-hidden="true" /></Link>
                  <div className={styles.cardMinorLinks}>
                    <a href={service.portal.url} target="_blank" rel="noopener noreferrer" title={service.portal.label} aria-label={`Buka ${service.portal.label} di tab baru`}><ExternalLink size={16} aria-hidden="true" /></a>
                    <Link href={service.actions.village} title={`Lihat ${service.buildingName} di desa`} aria-label={`Lihat ${service.buildingName} di desa`}><MapPin size={17} aria-hidden="true" /></Link>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className={styles.empty}>
          <SearchX size={32} strokeWidth={1.3} aria-hidden="true" />
          <h2>Layanan belum ditemukan</h2>
          <p>Coba kata kunci yang lebih singkat atau hapus filter untuk melihat semua layanan.</p>
          <button type="button" className={styles.primary} onClick={() => update(blank)}>Lihat semua layanan <ArrowUpRight size={16} aria-hidden="true" /></button>
        </div>
      )}
    </>
  );
}
