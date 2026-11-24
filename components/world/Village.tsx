"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { buildings } from "@/data/catalog";
import { locationIds, locations, type Pins, type VillageProps } from "./locations";
import poster from "./poster-pins.json";
import styles from "./village.module.css";

const Interactive = dynamic(() => import("./Interactive"), { ssr: false });

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch() { this.props.onError(); }
  render() { return this.state.error ? null : this.props.children; }
}

export default function Village(props: VillageProps) {
  const pins = useRef<Pins>({});
  const [mode, setMode] = useState<"loading" | "3d" | "2d">("loading");
  const [supported, setSupported] = useState(false);
  const { onReady } = props;
  const showLive = useCallback(() => { setMode("3d"); onReady?.("3d"); }, [onReady]);
  const fallback = useCallback(() => { setMode("2d"); onReady?.("2d"); }, [onReady]);
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const probe = document.createElement("canvas").getContext("webgl2");
        if (!probe) { fallback(); return; }
        probe.getExtension("WEBGL_lose_context")?.loseContext();
        setSupported(true);
      } catch { fallback(); }
    });
    return () => cancelAnimationFrame(frame);
  }, [fallback]);

  return <div className={styles.stage} data-scene-state={mode} aria-label="Peta desa layanan CIVITOWN">
    <div className={styles.poster} role="img" aria-label="Miniatur desa dengan lima gedung layanan, alun-alun dan kanal" />
    {supported && mode !== "2d" && <div className={styles.live}>
      <SceneBoundary onError={fallback}>
        <Interactive {...props} pins={pins} onPaint={showLive} onFailure={fallback} />
      </SceneBoundary>
    </div>}
    <div className={styles.labels} role="group" aria-label="Pilih gedung layanan">
      {locationIds.map((id) => {
        const [x, y] = poster.overview[id];
        const [mx, my] = poster.compact[id];
        const stat = props.stats?.[id];
        const hasPending = Boolean(stat && (stat.pendingApplications > 0 || stat.documentsToReview > 0));
        const badgeTitle = stat
          ? `${stat.shortName} — ${String(stat.pendingApplications).padStart(2, "0")} Permohonan Menunggu · ${String(stat.documentsToReview).padStart(2, "0")} Berkas Verifikasi`
          : buildings[id].name;
        return <button
          type="button" key={id} className={styles.pin}
          aria-label={buildings[id].name} aria-pressed={props.selected === id}
          title={badgeTitle}
          data-building={id}
          data-pending-count={stat?.pendingApplications ?? 0}
          ref={(node) => { pins.current[id] = node; }}
          style={{
            "--pin-color": locations[id].ink,
            "--poster-x": x - .5, "--poster-y": y - .5,
            "--compact-x": mx - .5, "--compact-y": my - .5,
          } as CSSProperties}
          onClick={() => props.onSelect(id)}
        >
          {hasPending && stat && (
            <span className={styles.badge} aria-hidden="true">
              <i />
              <span className={styles.badgeText}>{stat.badgeText}</span>
              <span className={styles.badgeCompact}>{stat.pendingApplications || stat.documentsToReview}</span>
            </span>
          )}
          <span className={styles.number}>{locations[id].number}</span>
          <span className={styles.name}>{buildings[id].name}</span>
        </button>;
      })}
    </div>
  </div>;
}
