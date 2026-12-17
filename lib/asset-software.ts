// Aturan & tipe Asset Software (lisensi aplikasi), dipakai halaman, dashboard, dan API.
import { PERUSAHAAN_LOURDES, PERUSAHAAN_OPTIONS } from "@/lib/profile-options";

export const REMINDER_MIN = 1;
export const REMINDER_MAX = 90;
export const REMINDER_DEFAULT = 30;

/** Pilihan periode tagihan (siklus_bulan). */
export const SIKLUS_OPTIONS: { bulan: number | null; label: string }[] = [
  { bulan: 1, label: "Per bulan" },
  { bulan: 3, label: "Per 3 bulan" },
  { bulan: 6, label: "Per 6 bulan" },
  { bulan: 12, label: "Per tahun" },
  { bulan: null, label: "Sekali bayar" },
];

export interface PenggunaAset {
  id: string;
  user_id: string | null;
  nama: string;
  email: string | null;
  departemen: string | null;
  perusahaan: string | null;
}

/** Isian form aset; sama dengan kolom yang boleh diubah di software_aset. */
export interface IsianAset {
  nama: string;
  ikon: string | null;
  perusahaan: string[];
  jumlah_lisensi: number | null;
  akun: string | null;
  /** Rupiah per periode tagihan untuk seluruh lisensi. */
  biaya: number | null;
  /** Panjang periode tagihan; null = sekali bayar. */
  siklus_bulan: number | null;
  tanggal_mulai: string | null;
  tanggal_kadaluarsa: string | null;
  selamanya: boolean;
  reminder_hari: number;
  catatan: string | null;
  aktif: boolean;
}

export interface AsetSoftware extends IsianAset {
  id: string;
  pengguna: PenggunaAset[];
}

/**
 * Pustaka ikon aplikasi: public/software/<key>.svg. Untuk menambah ikon, taruh
 * berkas SVG di folder itu lalu tambahkan satu baris di sini.
 */
export const IKON_SOFTWARE: { key: string; label: string }[] = [
  { key: "adobe-creative-cloud", label: "Adobe Creative Cloud" },
  { key: "canva", label: "Canva" },
  { key: "capcut", label: "CapCut" },
  { key: "adobe-photoshop", label: "Adobe Photoshop" },
  { key: "adobe-illustrator", label: "Adobe Illustrator" },
  { key: "adobe-premiere-pro", label: "Adobe Premiere Pro" },
  { key: "adobe-after-effects", label: "Adobe After Effects" },
  { key: "adobe-lightroom", label: "Adobe Lightroom" },
  { key: "adobe-indesign", label: "Adobe InDesign" },
  { key: "adobe-audition", label: "Adobe Audition" },
  { key: "adobe-xd", label: "Adobe XD" },
  { key: "adobe-acrobat", label: "Adobe Acrobat" },
  { key: "adobe-firefly", label: "Adobe Firefly" },
  { key: "figma", label: "Figma" },
  { key: "coreldraw", label: "CorelDRAW" },
  { key: "sketchup", label: "SketchUp" },
  { key: "autocad", label: "AutoCAD" },
  { key: "blender", label: "Blender" },
  { key: "cinema-4d", label: "Cinema 4D" },
  { key: "davinci-resolve", label: "DaVinci Resolve" },
  { key: "filmora", label: "Filmora" },
  { key: "freepik", label: "Freepik" },
  { key: "envato", label: "Envato" },
  { key: "chatgpt", label: "ChatGPT" },
  { key: "openai", label: "OpenAI" },
  { key: "claude", label: "Claude" },
  { key: "google-gemini", label: "Google Gemini" },
  { key: "microsoft-copilot", label: "Microsoft Copilot" },
  { key: "midjourney", label: "Midjourney" },
  { key: "elevenlabs", label: "ElevenLabs" },
  { key: "microsoft-365", label: "Microsoft 365" },
  { key: "microsoft-word", label: "Microsoft Word" },
  { key: "microsoft-excel", label: "Microsoft Excel" },
  { key: "microsoft-powerpoint", label: "Microsoft PowerPoint" },
  { key: "microsoft-outlook", label: "Microsoft Outlook" },
  { key: "microsoft-teams", label: "Microsoft Teams" },
  { key: "microsoft-onedrive", label: "OneDrive" },
  { key: "windows", label: "Windows" },
  { key: "google-workspace", label: "Google Workspace" },
  { key: "google-drive", label: "Google Drive" },
  { key: "google-meet", label: "Google Meet" },
  { key: "gmail", label: "Gmail" },
  { key: "zoom", label: "Zoom" },
  { key: "slack", label: "Slack" },
  { key: "whatsapp", label: "WhatsApp" },
  { key: "notion", label: "Notion" },
  { key: "trello", label: "Trello" },
  { key: "miro", label: "Miro" },
  { key: "dropbox", label: "Dropbox" },
  { key: "anydesk", label: "AnyDesk" },
  { key: "teamviewer", label: "TeamViewer" },
  { key: "odoo", label: "Odoo" },
  { key: "wordpress", label: "WordPress" },
  { key: "elementor", label: "Elementor" },
  { key: "hostinger", label: "Hostinger" },
  { key: "cloudflare", label: "Cloudflare" },
  { key: "supabase", label: "Supabase" },
  { key: "github", label: "GitHub" },
  { key: "youtube", label: "YouTube" },
  { key: "spotify", label: "Spotify" },
];

/** Tebak ikon dari nama aplikasi, mis. "Canva Pro GMI" → canva. Nama terpanjang menang. */
export function tebakIkon(nama: string): string | null {
  const n = nama.toLowerCase();
  const cocok = IKON_SOFTWARE.filter((i) => n.includes(i.label.toLowerCase()));
  return cocok.sort((a, b) => b.label.length - a.label.length)[0]?.key ?? null;
}

const PERUSAHAAN_INFO: Record<string, { singkat: string; logo: string }> = {
  [PERUSAHAAN_LOURDES]: { singkat: "Lourdes", logo: "/lourdes-logo.webp" },
  "PT. Garuda Mart Indonesia": { singkat: "GMI", logo: "/gmi-logo.webp" },
  "PT. Global Inti Sejati": { singkat: "GIS", logo: "/gis-logo.webp" },
};

export const singkatanPerusahaan = (p: string) => PERUSAHAAN_INFO[p]?.singkat ?? p;
export const logoPerusahaan = (p: string) => PERUSAHAAN_INFO[p]?.logo ?? null;

export type StatusAset = "aktif" | "segera" | "kadaluarsa" | "belum_diisi" | "selamanya" | "nonaktif";

/** Selisih hari antar tanggal YYYY-MM-DD, tanpa terpengaruh jam & zona waktu. */
function selisihHari(dari: string, sampai: string) {
  return Math.round((Date.parse(sampai) - Date.parse(dari)) / 86_400_000);
}

/** Status lisensi per `hariIni`. Tanggal kadaluarsa = hari terakhir lisensi masih berlaku. */
export function statusAset(
  aset: Pick<IsianAset, "aktif" | "selamanya" | "tanggal_kadaluarsa" | "reminder_hari">,
  hariIni: string,
): { status: StatusAset; sisa: number | null; label: string } {
  if (!aset.aktif) return { status: "nonaktif", sisa: null, label: "Tidak dipakai" };
  if (aset.selamanya) return { status: "selamanya", sisa: null, label: "Selamanya" };
  if (!aset.tanggal_kadaluarsa) return { status: "belum_diisi", sisa: null, label: "Tanggal belum diisi" };

  const sisa = selisihHari(hariIni, aset.tanggal_kadaluarsa);
  if (sisa < 0) return { status: "kadaluarsa", sisa, label: `Lewat ${-sisa} hari` };
  if (sisa > aset.reminder_hari) return { status: "aktif", sisa, label: `${sisa} hari lagi` };
  return { status: "segera", sisa, label: sisa === 0 ? "Berakhir hari ini" : `${sisa} hari lagi` };
}

/** Aset yang harus diingatkan: sudah kadaluarsa atau masuk masa reminder, paling mendesak dulu. */
export function asetPerluDiingatkan(daftar: AsetSoftware[], hariIni: string) {
  return daftar
    .map((aset) => ({ aset, ...statusAset(aset, hariIni) }))
    .filter((x) => x.status === "segera" || x.status === "kadaluarsa")
    .sort((a, b) => a.sisa! - b.sisa!);
}

/** Perkiraan biaya setahun; 0 bila sekali bayar atau belum diisi. */
export const biayaPerTahun = (a: Pick<IsianAset, "biaya" | "siklus_bulan">) =>
  a.biaya !== null && a.siklus_bulan ? (a.biaya * 12) / a.siklus_bulan : 0;

export const formatRupiah = (n: number) => `Rp ${Math.round(n).toLocaleString("id-ID")}`;

/** Tambah bulan ke YYYY-MM-DD; akhir bulan disesuaikan (31 Jan + 1 bulan = 28/29 Feb). */
export function tambahBulan(tanggal: string, bulan: number) {
  const [y, m, d] = tanggal.split("-").map(Number);
  const akhir = new Date(Date.UTC(y, m - 1 + bulan + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + bulan, Math.min(d, akhir))).toISOString().slice(0, 10);
}

/** fetch JSON dari browser; melempar Error berisi pesan API bila gagal. */
export async function panggilApi<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    ...(body !== undefined && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
  return json as T;
}

const teks = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

export function tanggalValid(v: unknown): v is string {
  if (typeof v !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v);
}

const bulatAntara = (v: unknown, min: number, maks: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= maks;

export const biayaValid = (v: unknown): v is number => bulatAntara(v, 0, 999_999_999_999);

/** Validasi isian aset; dipakai form (sebelum dikirim) dan API (sebelum disimpan). */
export function bacaIsianAset(
  body: Record<string, unknown> | null,
): { data: IsianAset; error: null } | { data: null; error: string } {
  const gagal = (error: string) => ({ data: null, error });

  const nama = teks(body?.nama);
  if (!nama) return gagal("Nama aplikasi wajib diisi");
  if (nama.length > 120) return gagal("Nama aplikasi maksimal 120 karakter");

  const ikon = teks(body?.ikon) || null;
  if (ikon && !IKON_SOFTWARE.some((i) => i.key === ikon)) return gagal("Ikon tidak dikenal");

  const dipilih: unknown[] = Array.isArray(body?.perusahaan) ? body.perusahaan : [];
  const perusahaan = PERUSAHAAN_OPTIONS.filter((p) => dipilih.includes(p));
  if (perusahaan.length === 0) return gagal("Pilih minimal satu perusahaan");

  const jumlah = body?.jumlah_lisensi ?? null;
  if (jumlah !== null && !bulatAntara(jumlah, 1, 100_000)) {
    return gagal("Jumlah lisensi harus angka bulat minimal 1");
  }

  const biaya = body?.biaya ?? null;
  if (biaya !== null && !biayaValid(biaya)) return gagal("Biaya tidak valid");
  const siklus = SIKLUS_OPTIONS.find((s) => s.bulan === (body?.siklus_bulan ?? null));
  if (!siklus) return gagal("Periode tagihan tidak valid");

  const reminder = body?.reminder_hari;
  if (!bulatAntara(reminder, REMINDER_MIN, REMINDER_MAX)) {
    return gagal(`Reminder harus antara H-${REMINDER_MIN} sampai H-${REMINDER_MAX}`);
  }

  const selamanya = body?.selamanya === true;
  const mulai = teks(body?.tanggal_mulai) || null;
  const kadaluarsa = selamanya ? null : teks(body?.tanggal_kadaluarsa) || null;
  if (mulai && !tanggalValid(mulai)) return gagal("Tanggal mulai tidak valid");
  if (kadaluarsa && !tanggalValid(kadaluarsa)) return gagal("Tanggal kadaluarsa tidak valid");
  if (!selamanya && !kadaluarsa) return gagal("Isi tanggal kadaluarsa, atau pilih lisensi selamanya");
  if (mulai && kadaluarsa && kadaluarsa < mulai) {
    return gagal("Tanggal kadaluarsa tidak boleh sebelum tanggal mulai");
  }

  const akun = teks(body?.akun) || null;
  if (akun && akun.length > 200) return gagal("Akun maksimal 200 karakter");
  const catatan = (typeof body?.catatan === "string" && body.catatan.trim()) || null;
  if (catatan && catatan.length > 2000) return gagal("Catatan maksimal 2000 karakter");

  return {
    error: null,
    data: {
      nama,
      ikon,
      perusahaan,
      jumlah_lisensi: jumlah,
      akun,
      biaya,
      siklus_bulan: siklus.bulan,
      tanggal_mulai: mulai,
      tanggal_kadaluarsa: kadaluarsa,
      selamanya,
      reminder_hari: reminder,
      catatan,
      aktif: body?.aktif !== false,
    },
  };
}
