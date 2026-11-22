import type { Metadata } from "next";
import Header from "@/components/navigation/Header";
import Brand from "@/components/navigation/Brand";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Civitown — Desa layanan UMKM", template: "%s · Civitown" },
  description:
    "Jelajahi desa layanan digital untuk menemukan panduan perizinan, sertifikasi, dan pendampingan usaha di Indonesia.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="id" data-scroll-behavior="smooth">
      <body>
        <a className="skip-link" href="#konten">
          Langsung ke konten
        </a>
        <Header />
        <div id="konten" tabIndex={-1}>
          {children}
        </div>
        <footer className="global-footer">
          <div className="shell footer-inner">
            <Brand />
            <p>
              Panduan independen untuk UMKM Indonesia.
              <br />
              Izin dan sertifikat diterbitkan oleh instansi berwenang.
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
