export const buildings = {
  perizinan: { name: "Pusat Perizinan", purpose: "Panduan OSS, Nomor Induk Berusaha, dan perizinan berbasis risiko.", agencyId: "dpmptsp" },
  umkm: { name: "Sentra UMKM", purpose: "Konsultasi usaha dan rujukan pendampingan bagi pelaku UMKM.", agencyId: "dinas-umkm" },
  pangan: { name: "Layanan Pangan", purpose: "Panduan produksi pangan rumah tangga dan pemenuhan komitmen SPP-IRT.", agencyId: "dinkes" },
  halal: { name: "Paviliun Halal", purpose: "Informasi skema sertifikasi halal dan pengajuan melalui SIHALAL.", agencyId: "bpjph" },
  informasi: { name: "Balai Informasi", purpose: "Direktori layanan, pencarian bidang usaha, dan rujukan ke portal resmi.", agencyId: "oss" },
} as const;

export type BuildingId = keyof typeof buildings;

export const agencies = {
  dpmptsp: "DPMPTSP",
  "dinas-umkm": "Dinas Koperasi dan UKM",
  dinkes: "Dinas Kesehatan",
  bpjph: "BPJPH",
  oss: "Kementerian Investasi dan Hilirisasi/BKPM",
} as const;

export const categories = ["Perizinan usaha", "Pengembangan usaha", "Sertifikasi produk", "Informasi publik"] as const;

interface Source {
  label: string;
  url: string;
}

interface ServiceContent {
  title: string;
  category: typeof categories[number];
  summary: string;
  eligibility: string;
  audience: string;
  authority: string;
  relatedAuthorities: string[];
  jurisdiction: string;
  preparationTitle: string;
  requirements: string[];
  steps: { title: string; description: string }[];
  note: string;
  portal: Source;
  sources: Source[];
  keywords: string[];
  verifiedAt: string;
}

export interface Service extends ServiceContent {
  id: BuildingId;
  buildingId: BuildingId;
  buildingName: string;
  agencyId: keyof typeof agencies;
  actions: { guide: string; village: string; assistance: string };
}

const oss: Source = { label: "Portal OSS", url: "https://oss.go.id/id" };
const ossKbli: Source = { label: "Pencarian KBLI di OSS", url: "https://oss.go.id/id/kbli" };
const foodHelp: Source = { label: "Tanya jawab pangan industri rumah tangga · BPOM", url: "https://pmpupo.pom.go.id/layanan" };
const siBakul: Source = { label: "SiBakul Jogja · Dinas Koperasi dan UKM DIY", url: "https://sibakuljogja.jogjaprov.go.id/" };
const halalGuide: Source = { label: "Panduan sertifikasi halal · BPJPH", url: "https://bpjph.halal.go.id/read/sertifikasi-halal" };

function service(id: BuildingId, content: ServiceContent): Service {
  return {
    ...content,
    id,
    buildingId: id,
    buildingName: buildings[id].name,
    agencyId: buildings[id].agencyId,
    actions: {
      guide: `/layanan/${id}`,
      village: `/?lokasi=${id}`,
      assistance: `/pendampingan?layanan=${id}`,
    },
  };
}

export const services: Service[] = [
  service("perizinan", {
    title: "Nomor Induk Berusaha (NIB)",
    category: "Perizinan usaha",
    summary: "Siapkan data usaha dan ikuti pendaftaran NIB melalui sistem OSS.",
    eligibility: "Panduan ini untuk pemilik usaha mikro atau kecil perseorangan dengan kegiatan berisiko rendah atau menengah rendah. Untuk badan usaha atau risiko lain, gunakan panduan yang sesuai di OSS.",
    audience: "Usaha mikro dan kecil perseorangan",
    authority: "Kementerian Investasi dan Hilirisasi/BKPM melalui OSS",
    relatedAuthorities: ["DPMPTSP sesuai lokasi usaha"],
    jurisdiction: "Nasional",
    preparationTitle: "Data yang perlu disiapkan",
    requirements: ["NIK dan data identitas pemilik usaha untuk mencocokkan profil OSS.", "Data kegiatan usaha, termasuk alamat, bidang usaha atau KBLI, serta modal usaha.", "NPWP dan data tambahan mengikuti isian profil serta kegiatan yang ditampilkan OSS."],
    steps: [
      { title: "Masuk ke OSS", description: "Buat akun pelaku usaha bila ini pendaftaran pertama. Setelah masuk, buka Perizinan Berusaha, pilih Kelola Usaha, lalu Permohonan Baru." },
      { title: "Isi kegiatan usaha", description: "Periksa profil pemilik, pilih bidang usaha sesuai kegiatan sebenarnya, lalu isi lokasi dan data usaha untuk validasi risiko." },
      { title: "Periksa hasil dan kewajiban", description: "Baca persyaratan dan pernyataan yang muncul untuk kegiatan tersebut. Setelah proses selesai, unduh dokumen yang tersedia di akun OSS." },
    ],
    note: "Tingkat risiko menentukan izin dan kewajiban tambahan. Periksa hasil untuk setiap kegiatan usaha di akun OSS Anda.",
    portal: oss,
    sources: [
      { label: "Panduan OSS untuk UMK perseorangan risiko rendah dan menengah rendah (PDF)", url: "https://s3.oss.go.id/oss/cms/%28z%29-2025_Perizinan-Berusaha-UMK-Risiko-Rendah-dan-Menengah-Rendah---Orang-Perseorangan-9a47a94cdbba5065cde976891a2c90f5.pdf" },
      oss,
    ],
    keywords: ["legalitas", "izin", "NIB", "OSS", "daftar usaha", "registrasi", "perijinan"],
    verifiedAt: "2026-11-22",
  }),
  service("umkm", {
    title: "Konsultasi dan pendampingan UMKM",
    category: "Pengembangan usaha",
    summary: "Temukan pendamping usaha untuk membahas legalitas, kemasan, atau pemasaran produk.",
    eligibility: "Pelaku UMKM dapat menanyakan layanan pada Dinas Koperasi dan UKM atau Pusat Layanan Usaha Terpadu (PLUT) di wilayahnya. Rujukan SiBakul Jogja di halaman ini khusus untuk Daerah Istimewa Yogyakarta.",
    audience: "Pelaku UMKM sesuai wilayah layanan",
    authority: "Dinas yang membidangi koperasi dan UMKM di daerah",
    relatedAuthorities: ["PLUT KUMKM daerah", "Dinas Koperasi dan UKM DIY untuk SiBakul Jogja"],
    jurisdiction: "Sesuai daerah usaha",
    preparationTitle: "Bekal untuk konsultasi",
    requirements: ["Catat kabupaten/kota tempat usaha agar rujukan pendamping sesuai wilayah.", "Tuliskan satu kendala utama beserta tujuan konsultasi. Ini saran persiapan dari CIVITOWN.", "Konfirmasikan dokumen kepada dinas atau PLUT untuk program yang Anda pilih."],
    steps: [
      { title: "Pilih topik konsultasi", description: "Misalnya, Anda ingin menyiapkan kemasan untuk pasar baru atau memahami legalitas produk sebelum memperluas penjualan." },
      { title: "Temukan penyelenggara daerah", description: "Hubungi dinas atau PLUT setempat. Pelaku usaha di DIY dapat membuka layanan konsultasi dan pembinaan melalui SiBakul Jogja." },
      { title: "Konfirmasi jadwal dan persyaratan", description: "Tanyakan jalur pendaftaran dan berkas kepada penyelenggara. Simpan jawaban pendamping untuk menindaklanjuti kebutuhan usaha." },
    ],
    note: "Pilihan program, jadwal, dan dokumen mengikuti penyelenggara daerah. Permintaan di CIVITOWN masuk ke tim aplikasi dan terpisah dari pendaftaran program pemerintah.",
    portal: { ...siBakul, label: "SiBakul Jogja (DIY)" },
    sources: [siBakul, { label: "Permenkop UKM Nomor 9 Tahun 2023 tentang PLUT KUMKM · JDIH BPK", url: "https://peraturan.bpk.go.id/Details/272245/permenkop-ukm-no-9-tahun-2023" }],
    keywords: ["pelatihan", "pendamping", "pemasaran", "kemasan", "koperasi", "PLUT", "SiBakul", "konsultasi", "bantuan"],
    verifiedAt: "2026-11-22",
  }),
  service("pangan", {
    title: "Perizinan pangan rumah tangga (SPP-IRT)",
    category: "Sertifikasi produk",
    summary: "Periksa kelayakan produk pangan rumah tangga dan siapkan permohonan SPP-IRT.",
    eligibility: "Untuk produsen yang mengolah pangan di rumah atau ruko yang ditinggali pemilik usaha, dengan peralatan manual hingga semiotomatis. Cocokkan jenis pangan kemasan Anda dengan Lampiran I Peraturan BPOM Nomor 4 Tahun 2024. Produk yang memerlukan rantai dingin perlu jalur lain.",
    audience: "Produsen pangan olahan rumah tangga",
    authority: "Bupati/wali kota sesuai lokasi produksi",
    relatedAuthorities: ["Dinas Kesehatan kabupaten/kota", "BPOM", "OSS"],
    jurisdiction: "Kabupaten/kota lokasi produksi",
    preparationTitle: "Persyaratan pengajuan",
    requirements: ["NIB untuk identitas usaha pada sistem terintegrasi OSS.", "Data pangan olahan, termasuk komposisi, cara pembuatan, kemasan, dan masa simpan.", "Data dan rancangan label kemasan serta pernyataan pemenuhan komitmen sesuai format aplikasi."],
    steps: [
      { title: "Cocokkan jenis produk", description: "Bandingkan produk dengan jenis yang memenuhi syarat pada pedoman BPOM. Jika ragu, konsultasikan jenis produk ke dinas kesehatan setempat." },
      { title: "Mulai pengajuan di OSS", description: "Masuk ke OSS dengan akun usaha. Ajukan SPP-IRT melalui menu PB-UMKU, lalu ikuti tautan pemenuhan komitmen ke aplikasi SPPIRT BPOM untuk mengisi data produk dan label." },
      { title: "Tindak lanjuti komitmen", description: "Periksa hasil di sistem. Ikuti petunjuk dinas kesehatan mengenai penyuluhan keamanan pangan, praktik produksi, dan ketentuan label." },
    ],
    note: "Layanan Pangan di desa adalah titik informasi virtual. Dinas kesehatan dan BPOM memberikan pembinaan sesuai kewenangannya.",
    portal: oss,
    sources: [foodHelp, { label: "Peraturan BPOM Nomor 4 Tahun 2024 (PDF)", url: "https://sppirt.pom.go.id/uploads/regulasi/d3d1e90656c16eeb17745d28f933ff3c.pdf" }, { label: "Aplikasi SPPIRT BPOM", url: "https://sppirt.pom.go.id/" }],
    keywords: ["makanan", "makanan ringan", "PIRT", "SPPIRT", "izin edar", "pangan", "BPOM", "IRT", "Dinkes"],
    verifiedAt: "2026-11-22",
  }),
  service("halal", {
    title: "Sertifikasi halal",
    category: "Sertifikasi produk",
    summary: "Kenali jalur reguler dan pernyataan pelaku usaha sebelum mendaftar di SIHALAL.",
    eligibility: "UMK yang memakai bahan terjamin halal dan proses produksi sederhana dapat memeriksa apakah produknya masuk daftar BPJPH untuk jalur pernyataan pelaku usaha (self declare). Gunakan jalur reguler jika produk memerlukan pemeriksaan oleh Lembaga Pemeriksa Halal.",
    audience: "Pelaku usaha yang mengajukan sertifikasi produk",
    authority: "Badan Penyelenggara Jaminan Produk Halal (BPJPH)",
    relatedAuthorities: ["Lembaga Pemeriksa Halal (reguler)", "Pendamping Proses Produk Halal (self declare)"],
    jurisdiction: "Nasional",
    preparationTitle: "Persiapan awal",
    requirements: ["NIB dan akun pelaku usaha di SIHALAL.", "Data produk, daftar bahan, serta uraian proses produksi.", "Dokumen tambahan sesuai jalur yang dipilih. Gunakan daftar pada panduan BPJPH untuk memeriksa kelengkapan."],
    steps: [
      { title: "Periksa jalur sertifikasi", description: "Cocokkan jenis usaha dan produk dengan kriteria BPJPH. Untuk self declare, periksa juga ketentuan bahan dan kesederhanaan proses produksi." },
      { title: "Buat permohonan di SIHALAL", description: "Daftar atau masuk ke akun pelaku usaha, pilih jenis permohonan, lalu lengkapi informasi serta berkas yang diminta." },
      { title: "Ikuti pemeriksaan atau pendampingan", description: "Pada jalur reguler, ikuti pemeriksaan LPH. Pada self declare, ikuti verifikasi oleh pendamping PPH. Pantau perkembangan dan hasil melalui SIHALAL." },
    ],
    note: "Paviliun Halal adalah tempat membaca panduan CIVITOWN. BPJPH memproses permohonan melalui SIHALAL. Periksa ketersediaan fasilitasi sebelum memilih program.",
    portal: { label: "SIHALAL", url: "https://ptsp.halal.go.id/" },
    sources: [halalGuide, { label: "Penjelasan BPJPH tentang jalur reguler dan self declare", url: "https://bpjph.halal.go.id/read/kepala-bpjph-urus-sertifikasi-halal-itu-mudah-begini-caranya" }, { label: "Kriteria peserta program SEHATI 2026 · BPJPH", url: "https://bpjph.halal.go.id/read/ini-kriteria-pelaku-umk-yang-dapat-mengajukan-sertifikat-halal-gratis-program-sehati-2026" }],
    keywords: ["halal", "BPJPH", "SIHALAL", "sertifikat", "SEHATI", "self declare", "reguler"],
    verifiedAt: "2026-11-22",
  }),
  service("informasi", {
    title: "Informasi layanan dan bidang usaha",
    category: "Informasi publik",
    summary: "Temukan instansi tujuan dan telusuri kode KBLI untuk kegiatan usaha Anda.",
    eligibility: "Terbuka untuk warga yang baru merencanakan usaha maupun pelaku usaha yang ingin mencari panduan dan portal sesuai kebutuhannya.",
    audience: "Seluruh warga dan pelaku usaha",
    authority: "OSS untuk informasi KBLI dan instansi masing-masing untuk layanan terkait",
    relatedAuthorities: ["Kementerian Investasi dan Hilirisasi/BKPM", "BPOM", "BPJPH"],
    jurisdiction: "Nasional",
    preparationTitle: "Sebelum mencari",
    requirements: ["Untuk pencarian KBLI, siapkan kata kunci yang menggambarkan kegiatan utama usaha atau kode KBLI yang sudah Anda ketahui.", "Untuk menemukan layanan, tentukan tujuan Anda, misalnya mendaftarkan usaha, mengurus pangan, atau memeriksa jalur halal."],
    steps: [
      { title: "Tentukan kebutuhan usaha", description: "Gunakan pencarian pada direktori CIVITOWN untuk menemukan panduan, instansi terkait, dan tautan sumbernya." },
      { title: "Telusuri kegiatan di OSS", description: "Buka pencarian KBLI. Cari dengan uraian kegiatan atau kode yang diketahui, lalu baca deskripsi yang paling sesuai dengan kegiatan sebenarnya." },
      { title: "Lanjutkan ke instansi tujuan", description: "Untuk NIB gunakan OSS. Untuk pangan rumah tangga gunakan rujukan BPOM dan untuk sertifikasi halal gunakan SIHALAL. Setiap panduan memuat tautan resminya." },
    ],
    note: "Pemilihan kode memengaruhi persyaratan perizinan. Jika deskripsi beberapa kode tampak serupa, konfirmasikan kegiatan Anda melalui kanal bantuan OSS.",
    portal: ossKbli,
    sources: [ossKbli, { label: "Penjelasan transisi KBLI 2025 · OSS", url: "https://oss.go.id/id/berita/memahami-transisi-kbli-2025-dalam-ekosistem-perizinan-berusaha" }, foodHelp, halalGuide],
    keywords: ["kode", "KBLI", "bidang", "direktori", "informasi", "rujukan", "klasifikasi", "panduan umum"],
    verifiedAt: "2026-11-22",
  }),
];

export function findService(id: string): Service | undefined {
  return services.find((entry) => entry.id === id);
}

export function formatVerificationDate(date: string): string {
  return new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" }).format(new Date(date));
}
