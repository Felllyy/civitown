import { ArrowUpRight, Lock, ShieldCheck, X } from "lucide-react";
import { buildings, type BuildingId } from "@/data/catalog";
import { footprints, locationIds, locations, mapBounds } from "@/components/world/locations";

export default function LocationMenu({
  selected,
  managedBuildingIds,
  isAdminScoped = false,
  onSelect,
  onClose,
}: {
  selected: string | null;
  managedBuildingIds: readonly BuildingId[];
  isAdminScoped?: boolean;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <aside className="location-menu" aria-label="Denah dan daftar lokasi">
      <div className="location-menu-heading">
        <div>
          <h2>Denah desa</h2>
          <p className="menu-subtitle">
            {isAdminScoped
              ? "Fokus gedung instansi & info publik"
              : "Pilih lokasi pada peta"}
          </p>
        </div>
        <button aria-label="Tutup denah" onClick={onClose}>
          <X size={17} />
        </button>
      </div>
      <div className="mini-plan" role="group" aria-label="Peta lokasi dari atas">
        <svg viewBox={`${mapBounds.west} ${mapBounds.north} ${mapBounds.width} ${mapBounds.depth}`} aria-hidden="true">
          <rect x={mapBounds.west} y={mapBounds.north} width={mapBounds.width} height={mapBounds.depth} rx="1.3" fill="#dfe8d4" />
          <g fill="#cbd9ab">
            <rect x="-16.9" y="-12.9" width="3.1" height="4.4" rx=".35"/>
            <rect x="-16.9" y="-4.5" width="1.5" height="5.8" rx=".35"/>
            <rect x="13" y="-13.6" width="3.5" height="4.4" rx=".45"/>
          </g>
          <path d="M-17.2 7.9Q-14.3 7.2 -11 7.8T-4 8.1T4 8.1T11.5 8.2Q15.6 8.4 16.3 6.1T16.2 0" fill="none" stroke="#85bbc0" strokeWidth="1.3" strokeLinecap="round"/>
          <g fill="none" stroke="#faf7e9" strokeLinecap="round" strokeLinejoin="round">
            <path d="M-15.4 -.08H15.4M-5.73 -7.12V6.52M5.73 -7.12V6.52" strokeWidth="1.2"/>
            <path d="M-14.16 -7.12H14.16V6.52H-14.16ZM-6.5 -7.12V-8.3M6.15 -7.12V-8.3" strokeWidth=".75"/>
          </g>
          <g fill="#c79e72"><rect x="-6.4" y="7.05" width="1.35" height="2.1" rx=".25"/><rect x="5.05" y="7.05" width="1.35" height="2.1" rx=".25"/></g>
          <circle cy="-.08" r="1.82" stroke="#f5eed8" strokeWidth=".65" fill="#9ebd87" />
          <circle cy="-.08" r=".60" fill="#77bab0" />
          {locationIds.map(id => {
            const site = locations[id];
            const print = footprints[id];
            return <rect key={id} x={site.x-print.w/2} y={site.z+print.dz-print.d/2} width={print.w} height={print.d} rx={print.r} fill={site.ink} opacity={selected === id ? .55 : .26} />;
          })}
        </svg>
        {locationIds.map((id) => {
          const site = locations[id];
          const isLocked = isAdminScoped && !managedBuildingIds.includes(id);
          return (
            <button
              key={id}
              className="plan-pin"
              aria-label={"Fokus ke " + buildings[id].name}
              aria-pressed={selected === id}
              data-locked={isLocked ? "true" : "false"}
              title={isLocked ? `${buildings[id].name} (Terkunci)` : buildings[id].name}
              onClick={() => onSelect(id)}
              style={{
                left: (site.x - mapBounds.west) / mapBounds.width * 100 + "%",
                top: (site.z - mapBounds.north) / mapBounds.depth * 100 + "%",
                backgroundColor: isLocked ? "#7c8b82" : site.ink,
                opacity: isLocked ? 0.72 : 1,
              }}
            >
              {site.number}
            </button>
          );
        })}
      </div>
      <div className="location-list">
        {locationIds.map((id) => {
          const isLocked = isAdminScoped && !managedBuildingIds.includes(id);
          const isOwn = managedBuildingIds.includes(id);
          return (
            <button
              className="location-choice"
              key={id}
              onClick={() => onSelect(id)}
              aria-pressed={selected === id}
              data-locked={isLocked ? "true" : "false"}
            >
              <span style={{ backgroundColor: isLocked ? "#7c8b82" : locations[id].ink }}>
                {locations[id].number}
              </span>
              <span className="choice-name">{buildings[id].name}</span>
              {isLocked ? (
                <Lock size={13} aria-label="Terkunci" />
              ) : isOwn ? (
                <ShieldCheck size={14} color="#214f3e" aria-label="Instansi Anda" />
              ) : (
                <ArrowUpRight size={14} />
              )}
            </button>
          );
        })}
      </div>
    </aside>
  );
}
