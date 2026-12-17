import { biayaPerTahun, formatRupiah, singkatanPerusahaan, type AsetSoftware } from "@/lib/asset-software";
import { PERUSAHAAN_OPTIONS } from "@/lib/profile-options";

/** Perkiraan biaya langganan setahun, total dan per perusahaan (lisensi bersama dibagi rata). */
export function RingkasanBiaya({ aset }: { aset: AsetSoftware[] }) {
  const dipakai = aset.filter((a) => a.aktif);
  const total = dipakai.reduce((n, a) => n + biayaPerTahun(a), 0);
  const belumDiisi = dipakai.filter((a) => a.biaya === null).length;
  if (total === 0) return null;

  const perPerusahaan = PERUSAHAAN_OPTIONS.map((p) => ({
    nama: singkatanPerusahaan(p),
    biaya: dipakai
      .filter((a) => a.perusahaan.includes(p))
      .reduce((n, a) => n + biayaPerTahun(a) / a.perusahaan.length, 0),
  })).filter((x) => x.biaya > 0);

  return (
    <div className="rounded-lg border bg-muted/30 p-4">
      <dl className="flex flex-wrap gap-x-8 gap-y-3">
        <div>
          <dt className="text-xs text-muted-foreground">Perkiraan biaya per tahun</dt>
          <dd className="text-lg font-semibold tabular-nums">{formatRupiah(total)}</dd>
        </div>
        {perPerusahaan.map((x) => (
          <div key={x.nama}>
            <dt className="text-xs text-muted-foreground">{x.nama}</dt>
            <dd className="text-lg tabular-nums">{formatRupiah(x.biaya)}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-muted-foreground">
        Lisensi yang dipakai beberapa perusahaan dibagi rata. Lisensi sekali bayar tidak dihitung.
        {belumDiisi > 0 && ` ${belumDiisi} aset belum diisi biayanya.`}
      </p>
    </div>
  );
}
