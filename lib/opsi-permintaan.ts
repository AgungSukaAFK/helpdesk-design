// Opsi dropdown form permintaan desain (Jenis Proyek & Departemen).
// Sumber utama tabel public.opsi_permintaan (dikelola admin di /konfigurasi-sistem);
// daftar bawaan di bawah hanya cadangan kalau tabel belum ada / gagal dimuat.

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type KategoriOpsi = "jenis_proyek" | "departemen";

export type Opsi = { label: string; value: string };

export type OpsiRow = {
  id: string;
  kategori: KategoriOpsi;
  nilai: string;
  label: string;
  urutan: number;
  aktif: boolean;
};

export const KATEGORI_OPSI: { key: KategoriOpsi; judul: string; deskripsi: string }[] = [
  {
    key: "jenis_proyek",
    judul: "Jenis Proyek",
    deskripsi: "Pilihan Jenis Proyek di form buat & edit permintaan desain. \"Lainnya...\" selalu tampil di paling bawah.",
  },
  {
    key: "departemen",
    judul: "Departemen",
    deskripsi: "Pilihan Departemen di form buat & edit permintaan desain.",
  },
];

/** Opsi "Lainnya" jenis proyek: tidak disimpan di database, selalu paling bawah. */
export const OPSI_LAINNYA: Opsi = { label: "Lainnya...", value: "Lainnya" };

const sama = (nama: string): Opsi => ({ label: nama, value: nama });

const BAWAAN: Record<KategoriOpsi, Opsi[]> = {
  jenis_proyek: [
    { label: "Cetak (desain + proses cetak sampai BAST)", value: "Cetak" },
    ...[
      "Design Banner", "Design Brosur", "Design Buku", "Design Catalog", "Design Compro",
      "Design File Presentasi", "Design Flyer", "Design Kartu Nama", "Design Kemasan",
      "Design Label", "Design Mini Catalog", "Design Poster", "Design Seragam",
      "Design Sertifikat", "Design Stiker", "Design Tagging", "Design Template",
      "Photo Editing", "Photo Event", "Photo Instalasi", "Photo Product",
      "Video Editing", "Video Event", "Video Instalasi", "Video Product",
    ].map(sama),
  ],
  departemen: [
    "General Affair", "Marketing", "Manufacture", "HR", "HSE", "K3", "IT", "Finance", "SCM",
    "Logistik", "Purchasing", "Warehouse", "Service", "General Manager", "Executive Manager",
    "Boards of Director",
  ].map(sama),
};

function lengkapi(kategori: KategoriOpsi, opsi: Opsi[]): Opsi[] {
  return kategori === "jenis_proyek" ? [...opsi, OPSI_LAINNYA] : opsi;
}

/** Opsi aktif sesuai urutan admin (jenis proyek + "Lainnya" di akhir). */
export async function ambilOpsi(kategori: KategoriOpsi): Promise<Opsi[]> {
  const { data, error } = await createClient()
    .from("opsi_permintaan")
    .select("nilai, label")
    .eq("kategori", kategori)
    .eq("aktif", true)
    .order("urutan")
    .order("label");

  if (error || !data || data.length === 0) {
    if (error) console.warn(`Opsi ${kategori} gagal dimuat, pakai daftar bawaan:`, error.message);
    return lengkapi(kategori, BAWAAN[kategori]);
  }
  return lengkapi(
    kategori,
    data.map((r) => ({ label: r.label, value: r.nilai })),
  );
}

/** Hook untuk form: daftar bawaan tampil dulu, lalu diganti data dari database. */
export function useOpsiPermintaan(kategori: KategoriOpsi) {
  const [opsi, setOpsi] = useState<Opsi[]>(() => lengkapi(kategori, BAWAAN[kategori]));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let aktif = true;
    ambilOpsi(kategori).then((hasil) => {
      if (!aktif) return;
      setOpsi(hasil);
      setLoading(false);
    });
    return () => {
      aktif = false;
    };
  }, [kategori]);

  return { opsi, loading };
}

/**
 * Pastikan nilai yang sedang tersimpan tetap ada di pilihan (mis. opsi yang sudah
 * dinonaktifkan admin), supaya form edit tidak menampilkan kosong.
 */
export function denganNilaiSaatIni(opsi: Opsi[], nilai?: string | null): Opsi[] {
  if (!nilai || opsi.some((o) => o.value === nilai)) return opsi;
  const tambahan = { label: nilai, value: nilai };
  const iLainnya = opsi.findIndex((o) => o.value === OPSI_LAINNYA.value);
  return iLainnya === -1
    ? [...opsi, tambahan]
    : [...opsi.slice(0, iLainnya), tambahan, ...opsi.slice(iLainnya)];
}
