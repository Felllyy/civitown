import { ArrowUpRight, X } from "lucide-react";
import { buildings, type BuildingId } from "@/data/catalog";

const locations: {id: BuildingId; x:number; y:number; color:string}[] = [
  {id:"perizinan", x:50, y:31, color:"#476a48"},{id:"umkm", x:50, y:71, color:"#a95735"},
  {id:"pangan", x:160, y:30, color:"#316a72"},{id:"halal", x:160, y:71, color:"#79527b"},
  {id:"informasi", x:105, y:29, color:"#80652e"}
];

export default function LocationMenu({selected,onSelect,onClose}:{selected:string|null;onSelect:(id:string)=>void;onClose:()=>void}) {
  return <aside className="location-menu" aria-label="Denah dan daftar lokasi">
    <div className="location-menu-heading"><h2>Denah desa</h2><button aria-label="Tutup denah" onClick={onClose}><X size={17}/></button></div>
    <svg viewBox="0 0 210 100" className="mini-plan" aria-hidden="true">
      <rect width="210" height="100" rx="9" fill="#e0e8d5"/>
      <path d="M0 86Q36 78 61 85T129 90T173 84Q190 81 192 67L199 0" fill="none" stroke="#8abdc0" strokeWidth="7"/>
      <path d="M0 50h210M76 0v100M135 0v100" fill="none" stroke="#f8f5e8" strokeWidth="7"/>
      <circle cx="105" cy="50" r="8" stroke="#f6efda" strokeWidth="4" fill="#9ebd87"/>
      {locations.map(({id,x,y,color},index)=><g key={id}><rect x={x-11} y={y-7} width="22" height="14" rx="3" fill={color}/><text x={x} y={y+4} textAnchor="middle" fill="white" fontSize="10" fontWeight="700">{index+1}</text></g>)}
    </svg>
    {locations.map(({id,color},index)=><button className="location-choice" key={id} onClick={()=>onSelect(id)} aria-pressed={selected===id}><span style={{backgroundColor:color}}>{index+1}</span>{buildings[id].name}<ArrowUpRight size={14}/></button>)}
  </aside>;
}
