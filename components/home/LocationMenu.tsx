import { ArrowUpRight, Lock, ShieldCheck, X } from "lucide-react";
import { buildings, type BuildingId } from "@/data/catalog";
import { locationIds, locations } from "@/components/world/locations";

export default function LocationMenu({
  selected,
  authorizedBuildingId,
  isAdminScoped = false,
  onSelect,
  onClose,
}: {
  selected: string | null;
  authorizedBuildingId?: BuildingId | null;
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
        <svg viewBox="0 0 210 100" aria-hidden="true">
          <rect width="210" height="100" rx="10" fill="#dfe8d4" />
          {/* Rice terrace accents */}
          <rect x="6" y="14" width="14" height="24" rx="3" fill="#cdd9a9" />
          <rect x="6" y="45" width="14" height="24" rx="3" fill="#cdd9a9" />
          {/* Irrigation canal */}
          <path d="M0 86Q36 78 61 85T129 90T173 84Q190 81 192 67L199 0" fill="none" stroke="#85bbc0" strokeWidth="7.5" strokeLinecap="round" />
          {/* Main streets */}
          <path d="M0 50h210M71 0v100M139 0v100" fill="none" stroke="#f7f4e6" strokeWidth="7" />
          {/* Canal wooden bridges */}
          <rect x="66.5" y="79" width="9" height="13" rx="2" fill="#c79e72" />
          <rect x="134.5" y="81" width="9" height="13" rx="2" fill="#c79e72" />
          {/* Central alun-alun roundabout & fountain */}
          <circle cx="105" cy="50" r="9.5" stroke="#f5eed8" strokeWidth="4" fill="#9ebd87" />
          <circle cx="105" cy="50" r="3.2" fill="#77bab0" />
          {/* Building footprints */}
          <rect x="33" y="21" width="24" height="16" rx="3" fill="#d5cbb0" />
          <rect x="33" y="61" width="24" height="15" rx="3" fill="#d5cbb0" />
          <rect x="92" y="19" width="26" height="17" rx="3" fill="#d5cbb0" />
          <rect x="151" y="21" width="24" height="15" rx="3" fill="#d5cbb0" />
          <circle cx="163" cy="69" r="10" fill="#d5cbb0" />
        </svg>
        {locationIds.map((id) => {
          const site = locations[id];
          const isLocked = Boolean(isAdminScoped && authorizedBuildingId && authorizedBuildingId !== id);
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
                left: 50 + (site.x / 35.2) * 100 + "%",
                top: 50 + (site.z / 19) * 100 + "%",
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
          const isLocked = Boolean(isAdminScoped && authorizedBuildingId && authorizedBuildingId !== id);
          const isOwn = Boolean(isAdminScoped && authorizedBuildingId === id);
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
