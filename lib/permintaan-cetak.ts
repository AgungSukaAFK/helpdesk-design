// Proyek Cetak: tahapan setelah desain disetujui sampai barang diserahterimakan.
//
//   REVIEW ──setujui_cetak (Review Design)──▶ CETAK
//   CETAK: Proses MR → Proses PO → Proses Cetak → Diterima Tim Design   (PIC / admin)
//   CETAK ──bast (peminta / admin)──▶ DONE
//
// PIC / admin juga bisa memindahkan tiket ke tahap mana pun (maju atau mundur) lewat
// `pindahkanTahap`. Tahap yang dilompati ditandai `dilewati`; data tahap yang
// dibatalkan saat mundur disimpan di `arsip` untuk mengisi ulang form-nya nanti.
//
// Data tiap tahap disimpan di kolom jsonb `permintaan.cetak`.

export const PROJECT_CETAK = "Cetak";

export function isProyekCetak(project?: string | null) {
  return (project || "").trim().toLowerCase() === PROJECT_CETAK.toLowerCase();
}

export type TahapCetak =
  | "review_design"
  | "proses_mr"
  | "proses_po"
  | "proses_cetak"
  | "diterima_tim"
  | "bast";

export interface FileCetak {
  name: string;
  url: string;
}

export interface CatatanTahap {
  at: string;
  by: string;
  by_name: string;
  referensi?: string | null;
  catatan?: string | null;
  files?: FileCetak[];
  checklist?: string[];
  /** Tahap dilompati PIC tanpa diisi (bisa dilengkapi belakangan). */
  dilewati?: boolean;
  /** Terakhir dilengkapi / diubah lewat `ubah_tahap_cetak`. */
  diubah_at?: string;
  diubah_oleh?: string;
}

export interface SpesifikasiCetak {
  jumlah?: string;
  ukuran?: string;
  bahan?: string;
  finishing?: string;
}

export interface DataCetak {
  spesifikasi?: SpesifikasiCetak;
  tahap?: Partial<Record<TahapCetak, CatatanTahap>>;
  /** Data tahap yang dibatalkan saat mundur; dipakai untuk mengisi ulang form tahap itu. */
  arsip?: Partial<Record<TahapCetak, CatatanTahap>>;
}

export interface MetaTahap {
  key: TahapCetak;
  label: string;
  /** Siapa yang menandai tahap ini selesai. */
  pelaku: "peminta" | "pic";
  deskripsi: string;
  /** Label isian referensi (nomor MR/PO/BAST, vendor, dll). */
  referensiLabel?: string;
  referensiWajib?: boolean;
  tombol: string;
}

export const TAHAP_CETAK: MetaTahap[] = [
  {
    key: "review_design",
    label: "Review Design",
    pelaku: "peminta",
    deskripsi: "Peminta mengecek ulang desain final agar tidak salah cetak.",
    tombol: "Setujui untuk Dicetak",
  },
  {
    key: "proses_mr",
    label: "Proses MR",
    pelaku: "pic",
    deskripsi: "Material Request diajukan.",
    referensiLabel: "Nomor MR",
    referensiWajib: true,
    tombol: "Tandai MR Diajukan",
  },
  {
    key: "proses_po",
    label: "Proses PO",
    pelaku: "pic",
    deskripsi: "Purchase Order ke vendor percetakan diterbitkan.",
    referensiLabel: "Nomor PO",
    referensiWajib: true,
    tombol: "Tandai PO Terbit",
  },
  {
    key: "proses_cetak",
    label: "Proses Cetak",
    pelaku: "pic",
    deskripsi: "File dikirim ke vendor dan sedang dicetak.",
    referensiLabel: "Vendor / percetakan",
    tombol: "Tandai Mulai Dicetak",
  },
  {
    key: "diterima_tim",
    label: "Diterima Tim Design",
    pelaku: "pic",
    deskripsi: "Hasil cetak diterima & dicek tim Design.",
    referensiLabel: "Jumlah diterima",
    tombol: "Konfirmasi Barang Diterima",
  },
  {
    key: "bast",
    label: "BAST",
    pelaku: "peminta",
    deskripsi: "Berita Acara Serah Terima ke peminta. Tiket selesai.",
    referensiLabel: "Nomor BAST",
    tombol: "Konfirmasi Serah Terima (BAST)",
  },
];

export const META_TAHAP = Object.fromEntries(TAHAP_CETAK.map((t) => [t.key, t])) as Record<
  TahapCetak,
  MetaTahap
>;

/** Poin yang wajib dicentang peminta saat Review Design. */
export const CHECKLIST_REVIEW_DESIGN = [
  "Teks, ejaan, angka & nomor kontak sudah benar",
  "Logo, warna & gambar sudah sesuai",
  "Ukuran & orientasi sesuai kebutuhan cetak",
  "Jumlah, bahan & finishing sudah sesuai",
];

export function normalizeCetak(raw: unknown): DataCetak {
  if (!raw || typeof raw !== "object") return { tahap: {} };
  const c = raw as DataCetak;
  return { spesifikasi: c.spesifikasi ?? {}, tahap: c.tahap ?? {}, arsip: c.arsip ?? {} };
}

/** Tahap berikutnya yang belum selesai, atau null jika semua sudah. */
export function tahapBerikutnya(cetak: unknown): MetaTahap | null {
  const { tahap } = normalizeCetak(cetak);
  return TAHAP_CETAK.find((t) => !tahap?.[t.key]) ?? null;
}

export function jumlahTahapSelesai(cetak: unknown) {
  const { tahap } = normalizeCetak(cetak);
  return TAHAP_CETAK.filter((t) => tahap?.[t.key]).length;
}

/** Revisi masih masuk akal selama file belum dikirim ke percetakan. */
export function bisaRevisiSaatCetak(cetak: unknown) {
  return !normalizeCetak(cetak).tahap?.proses_cetak;
}

export function ringkasSpesifikasi(s?: SpesifikasiCetak | null) {
  if (!s) return "";
  return [
    s.jumlah && `Jumlah: ${s.jumlah}`,
    s.ukuran && `Ukuran: ${s.ukuran}`,
    s.bahan && `Bahan: ${s.bahan}`,
    s.finishing && `Finishing: ${s.finishing}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

// ===================== POSISI & PINDAH TAHAP =====================

/** Langkah di stepper proyek cetak, dari pengajuan sampai selesai. */
export type PosisiCetak = "diajukan" | "dikerjakan" | TahapCetak | "selesai";

export const LANGKAH_CETAK: { key: PosisiCetak; label: string }[] = [
  { key: "diajukan", label: "Diajukan" },
  { key: "dikerjakan", label: "Dikerjakan" },
  { key: "review_design", label: "Review Design" },
  { key: "proses_mr", label: "MR" },
  { key: "proses_po", label: "PO" },
  { key: "proses_cetak", label: "Cetak" },
  { key: "diterima_tim", label: "Diterima" },
  { key: "bast", label: "BAST" },
];

/** Tujuan yang bisa dipilih PIC / admin saat memindahkan tahap. */
export type TujuanPindah = Exclude<PosisiCetak, "diajukan" | "selesai">;

export const TUJUAN_PINDAH: TujuanPindah[] = [
  "dikerjakan",
  "review_design",
  "proses_mr",
  "proses_po",
  "proses_cetak",
  "diterima_tim",
  "bast",
];

export const isTujuanPindah = (v: unknown): v is TujuanPindah =>
  typeof v === "string" && (TUJUAN_PINDAH as string[]).includes(v);

const urutan = (p: PosisiCetak) => (p === "selesai" ? LANGKAH_CETAK.length : LANGKAH_CETAK.findIndex((l) => l.key === p));

export const labelPosisi = (p: PosisiCetak) =>
  p === "selesai" ? "Selesai" : META_TAHAP[p as TahapCetak]?.label ?? LANGKAH_CETAK.find((l) => l.key === p)?.label ?? p;

/** Langkah yang sedang berjalan untuk status & data cetak ini. */
export function posisiCetak(status: string, cetak: unknown): PosisiCetak {
  switch ((status || "").toUpperCase()) {
    case "TO DO":
      return "diajukan";
    case "PROGRESS":
    case "REVISION":
    case "PENDING":
      return "dikerjakan";
    case "REVIEW":
      return "review_design";
    case "CETAK":
      return tahapBerikutnya(cetak)?.key ?? "bast";
    case "DONE":
      return "selesai";
    default:
      return "diajukan";
  }
}

/** Status tiket setelah dipindah ke tujuan ini. */
export function statusUntukTujuan(tujuan: TujuanPindah): "PROGRESS" | "REVIEW" | "CETAK" {
  return tujuan === "dikerjakan" ? "PROGRESS" : tujuan === "review_design" ? "REVIEW" : "CETAK";
}

/** Ringkasan efek pindah tahap, untuk dialog konfirmasi & pesan sistem. */
export function ringkasPindah(status: string, cetak: unknown, tujuan: TujuanPindah) {
  const dari = posisiCetak(status, cetak);
  const arah: "maju" | "mundur" = urutan(tujuan) > urutan(dari) ? "maju" : "mundur";
  const { tahap } = normalizeCetak(cetak);
  const iTujuan = tujuan === "dikerjakan" ? 0 : TAHAP_CETAK.findIndex((t) => t.key === tujuan);
  return {
    dari,
    arah,
    /** Tahap sebelum tujuan yang belum selesai: akan ditandai dilewati. */
    dilewati: TAHAP_CETAK.filter((t, i) => i < iTujuan && !tahap?.[t.key]),
    /** Tahap mulai tujuan yang sudah selesai: kembali jadi belum selesai. */
    dibatalkan: TAHAP_CETAK.filter((t, i) => i >= iTujuan && !!tahap?.[t.key]),
  };
}

/**
 * Pindahkan tahapan cetak sehingga `tujuan` menjadi tahap yang sedang berjalan.
 * - Tahap sebelum tujuan yang belum selesai: dipulihkan dari arsip, atau ditandai dilewati.
 * - Tahap mulai tujuan yang sudah selesai: dipindah ke arsip (Review Design & BAST tidak
 *   diarsipkan: persetujuan peminta tidak boleh "hidup lagi" untuk desain yang mungkin berubah).
 */
export function pindahkanTahap(
  raw: unknown,
  tujuan: TujuanPindah,
  catatLewati: () => CatatanTahap,
): DataCetak {
  const c = normalizeCetak(raw);
  const tahap = { ...c.tahap };
  const arsip = { ...c.arsip };
  const iTujuan = tujuan === "dikerjakan" ? 0 : TAHAP_CETAK.findIndex((t) => t.key === tujuan);

  TAHAP_CETAK.forEach((t, i) => {
    const bisaArsip = t.pelaku === "pic";
    if (i < iTujuan) {
      if (!tahap[t.key]) {
        tahap[t.key] = (bisaArsip && arsip[t.key]) || { ...catatLewati(), dilewati: true };
      }
      delete arsip[t.key];
    } else if (tahap[t.key]) {
      // Tahap yang dilewati tanpa diisi tidak punya data untuk diisi ulang
      if (bisaArsip && !tahap[t.key]?.dilewati) arsip[t.key] = tahap[t.key];
      delete tahap[t.key];
    }
  });
  return { ...c, tahap, arsip };
}

/** Catat tahap `key` selesai dan buang arsip lamanya. */
export function selesaikanTahap(raw: unknown, key: TahapCetak, rec: CatatanTahap): DataCetak {
  const c = normalizeCetak(raw);
  const arsip = { ...c.arsip };
  delete arsip[key];
  return { ...c, tahap: { ...c.tahap, [key]: rec }, arsip };
}

/** Saat revisi: semua tahap kembali ke awal, data tahap tim Design diarsipkan. */
export function resetTahap(raw: unknown): DataCetak {
  return pindahkanTahap(raw, "dikerjakan", () => {
    throw new Error("tidak ada tahap yang dilewati");
  });
}
