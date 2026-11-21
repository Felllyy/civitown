import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpenCheck, Check, ChevronRight, ClipboardList, ExternalLink, Info, Landmark, LifeBuoy, MapPin } from "lucide-react";
import { findService, formatVerificationDate, services } from "@/data/catalog";
import { serviceIcons } from "@/components/services/service-icons";
import styles from "@/components/services/services.module.css";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return services.map(({ id }) => ({ id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const service = findService((await params).id);
  return service ? { title: service.title, description: service.summary } : { title: "Panduan tidak ditemukan" };
}

export default async function GuidePage({ params }: Props) {
  const service = findService((await params).id);
  if (!service) notFound();
  const Icon = serviceIcons[service.buildingId];
  return (
    <main className={styles.page} id="main-content" data-service={service.id}>
      <nav aria-label="Jejak navigasi" className={styles.breadcrumb}>
        <Link href="/">Desa</Link><ChevronRight size={13} aria-hidden="true" />
        <Link href="/layanan">Direktori layanan</Link><ChevronRight size={13} aria-hidden="true" />
        <span aria-current="page">{service.buildingName}</span>
      </nav>
      <header className={styles.guideHero}>
        <div className={styles.guideHeading}>
          <div className={styles.guideKicker}><Icon size={18} aria-hidden="true" />{service.category}</div>
          <h1>{service.title}</h1>
          <p>{service.summary}</p>
          <div className={styles.guideHeroAction}>
            <a className={styles.portalButton} href={service.portal.url} target="_blank" rel="noopener noreferrer">Buka {service.portal.label}<ArrowUpRight size={18} aria-hidden="true" /><span className={styles.srOnly}> (tab baru)</span></a>
            <Link href={service.actions.village} className={styles.heroMap}><MapPin size={15} aria-hidden="true" />{service.buildingName} di desa</Link>
          </div>
        </div>
        <div className={styles.guideBuilding}><Image src={`/world/${service.buildingId}.webp`} alt={`Miniatur ${service.buildingName}`} width={420} height={300} sizes="(min-width: 740px) 320px, 160px" /></div>
      </header>
      <div className={styles.guideLayout}>
        <article className={styles.guideContent}>
          <section>
            <div className={styles.sectionTitle}><Info size={21} aria-hidden="true" /><h2>Untuk siapa?</h2></div>
            <p>{service.eligibility}</p>
          </section>
          <section>
            <div className={styles.sectionTitle}><ClipboardList size={21} aria-hidden="true" /><h2>{service.preparationTitle}</h2></div>
            <ul className={styles.requirements}>{service.requirements.map((item) => <li key={item}><Check size={16} strokeWidth={2} aria-hidden="true" /><span>{item}</span></li>)}</ul>
          </section>
          <section>
            <div className={styles.sectionTitle}><BookOpenCheck size={21} aria-hidden="true" /><h2>Langkah layanan</h2></div>
            <ol className={styles.steps}>
              {service.steps.map((step) => <li key={step.title}><h3>{step.title}</h3><p>{step.description}</p></li>)}
            </ol>
          </section>
          <section>
            <div className={styles.sectionTitle}><ExternalLink size={20} aria-hidden="true" /><h2>Sumber resmi</h2></div>
            <p className={styles.verified}>Terakhir diperiksa <time dateTime={service.verifiedAt}>{formatVerificationDate(service.verifiedAt)}</time>.</p>
            <ul className={styles.sources}>{service.sources.map((source) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">{source.label}<ArrowUpRight size={16} aria-hidden="true" /><span className={styles.srOnly}> (tab baru)</span></a></li>)}</ul>
          </section>
        </article>
        <aside className={styles.aside}>
          <section className={styles.facts}>
            <div className={styles.asideTitle}><Landmark size={20} aria-hidden="true" /><h2>Instansi dan wilayah</h2></div>
            <dl><dt>Penanggung jawab</dt><dd>{service.authority}</dd>
              <dt>Wilayah layanan</dt><dd>{service.jurisdiction}</dd>
              <dt>Pihak terkait</dt><dd>{service.relatedAuthorities.join(" · ")}</dd></dl>
            <p className={styles.note}>{service.note}</p>
          </section>
          <section className={styles.assist}>
            <LifeBuoy size={24} strokeWidth={1.6} aria-hidden="true" />
            <h2>Butuh pendampingan?</h2>
            <p>Sampaikan pertanyaan kepada tim CIVITOWN dan pantau jawabannya di akun Anda.</p>
            <Link href={service.actions.assistance}>Ajukan pendampingan <ArrowRight size={16} aria-hidden="true" /></Link>
          </section>
        </aside>
      </div>
      <Link href="/layanan" className={styles.backLink}><ArrowLeft size={16} aria-hidden="true" />Kembali ke direktori layanan</Link>
    </main>
  );
}
