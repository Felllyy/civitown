import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  FileBadge,
  HandHelping,
  Landmark,
  ShieldCheck,
  Sprout,
  Store,
  Wheat,
} from "lucide-react";
import { buildings, findService, services } from "@/data/catalog";
import { getCurrentAuth } from "@/lib/auth/session";
import { institutions } from "@/lib/platform/institutions";
import { ensureLocalPlatformSeed, getScopedBuildingMapStats } from "@/lib/platform/store";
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
  const [query, auth] = await Promise.all([searchParams, getCurrentAuth()]);
  const rawLocation = typeof query.lokasi === "string" ? query.lokasi : null;
  const initialLocation = rawLocation && Object.hasOwn(buildings, rawLocation) ? rawLocation : null;

  // Central Authentication Portal is the mandatory entry point before entering the 3D village
  if (!auth) {
    if (initialLocation) {
      redirect(`/masuk?kembali=${encodeURIComponent(`/?lokasi=${initialLocation}`)}`);
    }
    redirect("/masuk");
  }

  const initialStats =
    auth.role === "super_admin"
      ? getScopedBuildingMapStats({ role: "super_admin" })
      : auth.role === "admin_instansi" && auth.institutionId
        ? getScopedBuildingMapStats({ role: "admin_instansi", institutionId: auth.institutionId })
        : auth.role === "warga"
          ? getScopedBuildingMapStats({ role: "warga", ownerId: auth.id })
          : getScopedBuildingMapStats({ role: "petugas" });

  const adminInst =
    auth.role === "admin_instansi" && auth.institutionId ? institutions[auth.institutionId] : null;
  const adminServices = adminInst
    ? adminInst.serviceIds
        .map((id) => findService(id))
        .filter((svc): svc is NonNullable<typeof svc> => Boolean(svc))
    : [];

  return (
    <main className="home-shell shell">
      <Explorer
        key={`${auth.role}-${auth.institutionId ?? "all"}-${initialLocation ?? "default"}`}
        auth={auth}
        initialLocation={initialLocation}
        initialStats={initialStats}
      />

      {adminInst ? (
        <>
          <section className="featured-section" aria-labelledby="featured-title">
            <div className="section-intro">
              <div>
                <div className="section-tag">
                  <Landmark size={13} />
                  KEWENANGAN INSTANSI · {adminInst.code}
                </div>
                <h2 id="featured-title">
                  Layanan {adminInst.shortName}
                  <span>.</span>
                </h2>
              </div>
              <Link href={`/admin/${adminInst.id}`} className="all-services">
                Buka dasbor antrean
                <ArrowRight size={16} />
              </Link>
            </div>
            <div className="feature-grid">
              {adminServices.map((service) => {
                const hasIllustration =
                  service.buildingId === "perizinan" ||
                  service.buildingId === "umkm" ||
                  service.buildingId === "pangan";
                const cardImage = hasIllustration
                  ? `/illustrations/${service.buildingId}.webp`
                  : `/world/${service.buildingId}.webp`;
                return (
                  <Link
                    className={"feature-card feature-" + service.buildingId}
                    href={service.actions.guide}
                    key={service.id}
                  >
                    <div className="card-art">
                      <div className="atlas-grid" />
                      <Image
                        alt=""
                        src={cardImage}
                        width={580}
                        height={580}
                        sizes="(max-width: 560px) 85vw, 27vw"
                      />
                      <span className="art-label">
                        <Landmark size={13} />
                        {adminInst.shortName}
                      </span>
                    </div>
                    <div className="card-body">
                      <div>
                        <span className="card-locale">{service.buildingName}</span>
                        <h3>{service.title}</h3>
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
              <ShieldCheck size={24} />
            </span>
            <div>
              <h2>Kembali ke antrean verifikasi {adminInst.shortName}</h2>
              <p>
                Masuk sebagai {auth.name} ({auth.title}). Proses berkas masuk, kirim catatan revisi, atau
                terbitkan rekomendasi resmi.
              </p>
            </div>
            <Link href={`/admin/${adminInst.id}`}>
              Buka Dasbor {adminInst.shortName}
              <ChevronRight size={16} />
            </Link>
            <Sprout className="help-plant" size={62} aria-hidden="true" />
          </section>
        </>
      ) : (
        <>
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

          {auth.role === "super_admin" ? (
            <section className="help-band">
              <span className="help-symbol">
                <ShieldCheck size={24} />
              </span>
              <div>
                <h2>Pusat kendali Super Admin lintas 5 instansi</h2>
                <p>Pantau seluruh antrean permohonan, kinerja instansi, dan jejak audit sistem CIVITOWN.</p>
              </div>
              <Link href="/admin/super">
                Buka Dasbor Super Admin
                <ChevronRight size={16} />
              </Link>
              <Sprout className="help-plant" size={62} aria-hidden="true" />
            </section>
          ) : (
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
          )}
        </>
      )}
    </main>
  );
}
