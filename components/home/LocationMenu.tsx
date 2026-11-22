import { ArrowUpRight, X } from "lucide-react";
import { buildings } from "@/data/catalog";
import { locationIds, locations } from "@/components/world/locations";

export default function LocationMenu({
  selected, onSelect, onClose,
}: {
  selected: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
}) {
  return (
    <aside className="location-menu" aria-label="Denah dan daftar lokasi">
      <div className="location-menu-heading">
        <h2>Denah desa</h2>
        <button aria-label="Tutup denah" onClick={onClose}><X size={17}/></button>
      </div>
      <div className="mini-plan" role="group" aria-label="Peta lokasi dari atas">
        <svg viewBox="0 0 210 100" aria-hidden="true">
          <rect width="210" height="100" rx="9" fill="#e0e8d5"/>
          <path d="M0 86Q36 78 61 85T129 90T173 84Q190 81 192 67L199 0" fill="none" stroke="#8abdc0" strokeWidth="7"/>
          <path d="M0 50h210M71 0v100M139 0v100" fill="none" stroke="#f8f5e8" strokeWidth="7"/>
          <circle cx="105" cy="50" r="8" stroke="#f6efda" strokeWidth="4" fill="#9ebd87"/>
        </svg>
        {locationIds.map(id => {
          const site = locations[id];
          return <button key={id} className="plan-pin" aria-label={"Fokus ke " + buildings[id].name} aria-pressed={selected===id} onClick={()=>onSelect(id)} style={{
            left:(50 + site.x / 35.2 * 100)+"%",
            top:(50 + site.z / 19 * 100)+"%",
            backgroundColor:site.ink
          }}>{site.number}</button>;
        })}
      </div>
      {locationIds.map(id => (
        <button className="location-choice" key={id} onClick={()=>onSelect(id)} aria-pressed={selected===id}>
          <span style={{backgroundColor:locations[id].ink}}>{locations[id].number}</span>
          {buildings[id].name}<ArrowUpRight size={14}/>
        </button>
      ))}
    </aside>
  );
}
