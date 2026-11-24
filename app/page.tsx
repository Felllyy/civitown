import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  FileBadge,
  HandHelping,
  Sprout,
  Store,
  Wheat,
} from "lucide-react";
import { services } from "@/data/catalog";
import { ensureLocalPlatformSeed, getBuildingMapStats } from "@/lib/platform/store";
import Explorer from "@/components/home/Explorer";
import "./home.css";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const featured = [
  {
    id: "perizinan",
    label: "Perizinan",
    title: "Pendaftaran NIB",
    icon: FileBadge,
  },
  {
    id: "umkm",
    label: "Pengembangan usaha",
    title: "Pendampingan UMKM",
    icon: Store,
  },
  {
    id: "pangan",
    label: "Keamanan pangan",
    title: "Panduan SPP-IRT",
    icon: Wheat,
  },
];

export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ lokasi?: string | string[] }>;
}) {
  await ensureLocalPlatformSeed();
  const [query, initialStats] = await Promise.all([
    searchParams,
    Promise.resolve(getBuildingMapStats()),
  ]);
  const initialLocation =
    typeof query.lokasi === "string" ? query.lokasi : null;
  return (
    <main className="home-shell shell">
      <Explorer
        key={initialLocation ?? "home"}
        initialLocation={initialLocation}
        initialStats={initialStats}
      />
      <section className="featured-section" aria-labelledby="featured-title">
        <div className="section-intro">
          <div>
            <div className="section-tag">
              <BookOpen size={13} />
              DIREKTORI DESA
            </div>
            <h2 id="featured-title">
              Layanan pilihan<span>.</span>
            </h2>
          </div>
          <Link href="/layanan" className="all-services">
            Semua layanan
            <ArrowRight size={16} />
          </Link>
        </div>
        <div className="feature-grid">
          {featured.map(({ id, label, title, icon: Icon }) => {
            const service = services.find((s) => s.id === id)!;
            return (
              <Link
                className={"feature-card feature-" + id}
                href={service.actions.guide}
                key={id}
              >
                <div className="card-art">
                  <div className="atlas-grid" />
                  <Image
                    alt=""
                    src={"/illustrations/" + id + ".webp"}
                    width={580}
                    height={580}
                    sizes="(max-width: 560px) 85vw, 27vw"
                  />
                  <span className="art-label">
                    <Icon size={13} />
                    {label}
                  </span>
                </div>
                <div className="card-body">
                  <div>
                    <span className="card-locale">{service.buildingName}</span>
                    <h3>{title}</h3>
                  </div>
                  <span className="card-arrow">
                    <ArrowUpRight size={19} />
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="help-band">
        <span className="help-symbol">
          <HandHelping size={26} />
        </span>
        <div>
          <h2>Perlu bantuan untuk usaha Anda?</h2>
          <p>Ajukan pertanyaan dan ikuti tanggapan petugas CIVITOWN.</p>
        </div>
        <Link href="/pendampingan">
          Ajukan pendampingan
          <ChevronRight size={16} />
        </Link>
        <Sprout className="help-plant" size={62} aria-hidden="true" />
      </section>
    </main>
  );
}
