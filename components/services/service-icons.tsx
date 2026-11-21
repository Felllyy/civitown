import { BookOpen, BadgeCheck, Landmark, Store, Wheat } from "lucide-react";
import type { BuildingId } from "@/data/catalog";

export const serviceIcons = {
  perizinan: Landmark,
  umkm: Store,
  pangan: Wheat,
  halal: BadgeCheck,
  informasi: BookOpen,
} satisfies Record<BuildingId, typeof Landmark>;
