// Notifikasi otomatis lisensi yang akan/sudah kadaluarsa, dikirim ke semua admin
// (in-app + push). Dijalankan berkala oleh instrumentation.ts.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { asetPerluDiingatkan, type AsetSoftware } from "@/lib/asset-software";
import { createNotifications } from "@/lib/notifications/server";
import { formatDateDisplay } from "@/lib/utils";

const JAM_MULAI = 8; // WIB, supaya push tidak masuk tengah malam
const JEDA_CEK = 30 * 60_000;

/** Tahap tetap selain H-reminder milik aset; -1 = sudah kadaluarsa. */
const TAHAP = [7, 1, 0, -1];

/** Tahap yang berlaku untuk sisa hari ini: tahap terkecil yang sudah tercapai. */
export function tahapReminder(sisa: number, reminderHari: number) {
  if (sisa < 0) return -1;
  return Math.min(...[reminderHari, ...TAHAP].filter((t) => t >= sisa));
}

/** Kirim pengingat yang belum pernah dikirim. Tahap yang terlewat (server mati) tidak dikirim dobel. */
export async function kirimReminderLisensi(admin: SupabaseClient, hariIni: string) {
  const [aset, admins] = await Promise.all([
    admin
      .from("software_aset")
      .select("id, nama, aktif, selamanya, tanggal_kadaluarsa, reminder_hari")
      .eq("aktif", true)
      .not("tanggal_kadaluarsa", "is", null),
    admin.from("user_profiles").select("id").eq("role", "admin"),
  ]);
  if (aset.error) throw new Error(aset.error.message);
  if (admins.error) throw new Error(admins.error.message);
  if (admins.data.length === 0) return 0;

  let terkirim = 0;
  for (const { aset: a, sisa } of asetPerluDiingatkan(aset.data as unknown as AsetSoftware[], hariIni)) {
    const kunci = {
      aset_id: a.id,
      tanggal_kadaluarsa: a.tanggal_kadaluarsa!,
      tahap: tahapReminder(sisa!, a.reminder_hari),
    };
    // Dicatat lebih dulu: bila ada beberapa server, hanya satu yang berhasil insert dan mengirim.
    const { error } = await admin.from("software_aset_reminder").insert(kunci);
    if (error?.code === "23505") continue;
    if (error) throw new Error(error.message);

    const tanggal = formatDateDisplay(a.tanggal_kadaluarsa!);
    const title =
      sisa! < 0
        ? `Lisensi ${a.nama} sudah kadaluarsa`
        : `Lisensi ${a.nama} berakhir ${sisa === 0 ? "hari ini" : `${sisa} hari lagi`}`;
    const message =
      sisa! < 0
        ? `Berakhir ${tanggal}. Perpanjang, atau tandai tidak dipakai.`
        : `Berlaku sampai ${tanggal}. Catat perpanjangannya di Asset Software.`;

    const tersimpan = await createNotifications(
      admin,
      admins.data.map((u) => ({ user_id: u.id, title, message, link: "/asset-software" })),
    );
    if (tersimpan) terkirim++;
    // Gagal simpan: lepas catatannya supaya dicoba lagi di putaran berikutnya.
    else await admin.from("software_aset_reminder").delete().match(kunci);
  }
  return terkirim;
}

/** Tanggal (YYYY-MM-DD) dan jam sekarang di WIB, apa pun zona waktu server. */
function sekarangWib() {
  const wib = new Date(Date.now() + 7 * 3_600_000);
  return { tanggal: wib.toISOString().slice(0, 10), jam: wib.getUTCHours() };
}

export function mulaiJadwalReminder() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.warn("[Reminder Lisensi] Tidak aktif: konfigurasi Supabase belum lengkap.");
    return;
  }
  const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

  let berjalan = false;
  const cek = async () => {
    const { tanggal, jam } = sekarangWib();
    if (berjalan || jam < JAM_MULAI) return;
    berjalan = true;
    try {
      const n = await kirimReminderLisensi(admin, tanggal);
      if (n > 0) console.log(`[Reminder Lisensi] ${n} pengingat terkirim.`);
    } catch (err) {
      console.error("[Reminder Lisensi] Gagal:", (err as Error).message);
    } finally {
      berjalan = false;
    }
  };

  void cek();
  setInterval(cek, JEDA_CEK).unref();
}
