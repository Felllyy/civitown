import { BookOpen, BadgeCheck, DraftingCompass, Landmark, Leaf, Store, Wheat } from "lucide-react";
import type { BuildingId } from "@/data/catalog";

export const serviceIcons = {
  perizinan: Landmark,
  umkm: Store,
  pangan: Wheat,
  halal: BadgeCheck,
  informasi: BookOpen,
  bangunan: DraftingCompass,
  lingkungan: Leaf,
} satisfies Record<BuildingId, typeof Landmark>;
