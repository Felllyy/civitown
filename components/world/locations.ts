import type { BuildingId } from "@/data/catalog";
import type { BuildingMapStat } from "@/lib/platform/store";

export type Atmosphere = "siang" | "senja";

export const locations = {
  perizinan: { x: -10, z: -3.65, height: 4.3, number: "01", ink: "#36645b" },
  umkm: { x: -9.95, z: 3.9, height: 3.65, number: "02", ink: "#a75e3f" },
  pangan: { x: 9.7, z: -3.85, height: 3.85, number: "03", ink: "#617645" },
  halal: { x: 9.75, z: 3.9, height: 4.95, number: "04", ink: "#5a7870" },
  informasi: { x: 0, z: -4.1, height: 5.72, number: "05", ink: "#8b713c" },
} as const satisfies Record<BuildingId, { x: number; z: number; height: number; number: string; ink: string }>;

export const locationIds = Object.keys(locations) as BuildingId[];

export interface VillageProps {
  selected: string | null;
  onSelect: (id: string) => void;
  command: { kind: "in" | "out" | "reset" | "north"; seq: number } | null;
  atmosphere?: Atmosphere;
  stats?: Record<BuildingId, BuildingMapStat>;
  authorizedBuildingId?: BuildingId | null;
  isAdminScoped?: boolean;
  isSuperAdmin?: boolean;
  onReady?: (mode?: "3d" | "2d") => void;
}

export type Pins = Partial<Record<BuildingId, HTMLButtonElement | null>>;
