import type { SupabaseClient } from "@supabase/supabase-js";

export interface PermintaanFile {
  name: string;
  url: string;
}

const DEFAULT_BUCKET = "permintaan";

/**
 * Data lama dari halaman "Buat Permintaan" menyimpan path storage
 * (mis. "design-requests/123_file.pdf") di kolom `url`, bukan URL publik.
 * Ubah path tersebut menjadi URL publik Supabase agar bisa dibuka/diunduh.
 */
export function resolveFileUrl(url: string, bucket = DEFAULT_BUCKET): string {
  if (!url || /^https?:\/\//i.test(url)) return url;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  if (!base) return url;
  const path = url
    .replace(/^\/+/, "")
    .split("/")
    .map((seg) => {
      try {
        return encodeURIComponent(decodeURIComponent(seg));
      } catch {
        return encodeURIComponent(seg);
      }
    })
    .join("/");
  return `${base}/storage/v1/object/public/${bucket}/${path}`;
}

export function normalizeFiles(files: unknown): PermintaanFile[] {
  if (!Array.isArray(files)) return [];
  return files
    .filter((f): f is PermintaanFile => !!f && typeof f.url === "string")
    .map((f) => ({ ...f, url: resolveFileUrl(f.url) }));
}

/**
 * URL publik & signed URL Supabase mendukung query `download` untuk memaksa header
 * Content-Disposition: attachment, sehingga browser mengunduh file
 * (atribut `download` pada <a> diabaikan untuk URL lintas origin).
 */
export function downloadFile(file: PermintaanFile) {
  const href = resolveFileUrl(file.url);
  let target = href;
  if (/\/storage\/v1\/object\/(public|sign)\//.test(href)) {
    const u = new URL(href);
    u.searchParams.set("download", file.name);
    target = u.toString();
  }
  klikUnduh(target, file.name);
}

function klikUnduh(href: string, nama: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = nama;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/** Jalankan `kerja` untuk tiap item, maksimal `batas` sekaligus; urutan hasil dipertahankan. */
async function paralelTerbatas<T, R>(items: T[], batas: number, kerja: (item: T, i: number) => Promise<R>) {
  const hasil = new Array<R>(items.length);
  let berikut = 0;
  const pekerja = async () => {
    while (berikut < items.length) {
      const i = berikut++;
      hasil[i] = await kerja(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: Math.min(batas, items.length) }, pekerja));
  return hasil;
}

/** Ganti karakter yang tidak sah untuk nama file Windows / entri ZIP. */
const namaAman = (nama: string) =>
  nama.replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").replace(/[. ]+$/, "").trim() || "file";

/** Nama kembar diberi akhiran " (2)", " (3)", dst. agar tidak saling menimpa di dalam ZIP. */
export function namaUnik(daftar: string[]): string[] {
  const terpakai = new Set<string>();
  return daftar.map((asli) => {
    const nama = namaAman(asli);
    const titik = nama.lastIndexOf(".");
    const [dasar, ext] = titik > 0 ? [nama.slice(0, titik), nama.slice(titik)] : [nama, ""];
    let hasil = nama;
    for (let n = 2; terpakai.has(hasil.toLowerCase()); n++) hasil = `${dasar} (${n})${ext}`;
    terpakai.add(hasil.toLowerCase());
    return hasil;
  });
}

/**
 * Unduh beberapa file sekaligus dalam satu ZIP (browser memblokir banyak unduhan
 * terpisah dari satu klik). Satu file diunduh langsung tanpa ZIP.
 * Mengembalikan nama file yang gagal diambil; ZIP tetap dibuat dari sisanya.
 */
export async function downloadFiles(
  files: PermintaanFile[],
  namaZip: string,
  onProgress?: (selesai: number) => void,
): Promise<{ gagal: string[] }> {
  if (files.length === 0) return { gagal: [] };
  if (files.length === 1) {
    downloadFile(files[0]);
    return { gagal: [] };
  }

  const JSZip = (await import("jszip")).default;
  let selesai = 0;
  const isi = await paralelTerbatas(files, 4, async (f) => {
    try {
      const res = await fetch(resolveFileUrl(f.url));
      return res.ok ? await res.blob() : null;
    } catch {
      return null;
    } finally {
      onProgress?.(++selesai);
    }
  });

  const gagal = files.filter((_, i) => !isi[i]).map((f) => f.name);
  if (gagal.length === files.length) return { gagal };

  const zip = new JSZip();
  const nama = namaUnik(files.map((f) => f.name));
  isi.forEach((blob, i) => {
    if (blob) zip.file(nama[i], blob);
  });
  // Tanpa kompresi: gambar/PDF sudah terkompresi, jadi ZIP lebih cepat dibuat
  const url = URL.createObjectURL(await zip.generateAsync({ type: "blob", compression: "STORE" }));
  klikUnduh(url, `${namaAman(namaZip).slice(0, 100)}.zip`);
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return { gagal };
}

/**
 * Unggah beberapa file sekaligus ke bucket permintaan. File yang gagal tidak
 * menggagalkan yang lain. Nama asli tetap di `name`; path storage dibersihkan
 * karena Supabase menolak karakter seperti [ ] # atau non-ASCII.
 */
export async function unggahFiles(client: SupabaseClient, files: File[], folder: string) {
  const bucket = client.storage.from(DEFAULT_BUCKET);
  const stamp = Date.now();
  const hasil = await paralelTerbatas(files, 4, async (file, i) => {
    const path = `${folder}/${stamp}-${i}_${file.name.replace(/[^\w.-]+/g, "_").slice(-120)}`;
    try {
      const { error } = await bucket.upload(path, file);
      if (error) return null;
    } catch {
      return null;
    }
    return { name: file.name, url: bucket.getPublicUrl(path).data.publicUrl, path };
  });
  return {
    berhasil: hasil.filter((h) => h !== null),
    gagal: files.filter((_, i) => !hasil[i]).map((f) => f.name),
  };
}
