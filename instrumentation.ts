// Dipanggil Next sekali saat server menyala.
export async function register() {
  // Hanya di server produksi, supaya `next dev` tidak mengirim notifikasi ke admin sungguhan.
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NODE_ENV === "production") {
    const { mulaiJadwalReminder } = await import("@/lib/asset-software-reminder");
    mulaiJadwalReminder();
  }
}
