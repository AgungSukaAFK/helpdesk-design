"use client";

import { InputRupiah } from "@/components/asset-software/input-rupiah";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatRupiah, panggilApi, tambahBulan, type AsetSoftware } from "@/lib/asset-software";
import { formatDateDisplay, getTodayDate } from "@/lib/utils";
import { CalendarSync, Loader2, Trash2 } from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type Perpanjangan = {
  id: string;
  tanggal_bayar: string;
  tanggal_lama: string | null;
  tanggal_baru: string;
  biaya: number | null;
  catatan: string | null;
  oleh_nama: string | null;
};

/** Catat perpanjangan lisensi dan lihat riwayatnya. Render hanya saat dibuka. */
export function PerpanjanganDialog({
  aset,
  onClose,
  onTersimpan,
}: {
  aset: AsetSoftware;
  onClose: () => void;
  onTersimpan: () => Promise<void>;
}) {
  const url = `/api/asset-software/${aset.id}/perpanjangan`;
  const [riwayat, setRiwayat] = useState<Perpanjangan[] | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);
  const [tanggalBaru, setTanggalBaru] = useState(() =>
    tambahBulan(aset.tanggal_kadaluarsa ?? getTodayDate(), aset.siklus_bulan ?? 12),
  );
  const [tanggalBayar, setTanggalBayar] = useState(getTodayDate);
  const [biaya, setBiaya] = useState(aset.biaya);
  const [catatan, setCatatan] = useState("");
  const [menyimpan, setMenyimpan] = useState(false);

  const muat = useCallback(async () => {
    try {
      setRiwayat((await panggilApi<{ data: Perpanjangan[] }>(url)).data);
      setGagal(null);
    } catch (e: any) {
      setGagal(e.message);
    }
  }, [url]);

  useEffect(() => {
    muat();
  }, [muat]);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    setMenyimpan(true);
    try {
      await panggilApi(url, "POST", { tanggal_baru: tanggalBaru, tanggal_bayar: tanggalBayar, biaya, catatan });
      toast.success(`${aset.nama} diperpanjang sampai ${formatDateDisplay(tanggalBaru)}.`);
      onClose();
      await onTersimpan();
    } catch (err: any) {
      toast.error(err.message);
      setMenyimpan(false);
    }
  }

  async function hapus(id: string) {
    try {
      await panggilApi(`${url}?riwayat=${id}`, "DELETE");
      await muat();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const total = riwayat?.reduce((n, r) => n + (r.biaya ?? 0), 0) ?? 0;

  return (
    <Dialog open onOpenChange={(open) => !open && !menyimpan && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Perpanjang {aset.nama}</DialogTitle>
          <DialogDescription>
            {aset.tanggal_kadaluarsa
              ? `Saat ini berlaku sampai ${formatDateDisplay(aset.tanggal_kadaluarsa)}.`
              : "Tanggal kadaluarsa belum diisi."}
            {!aset.aktif && " Aset akan ditandai dipakai lagi."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={simpan} noValidate className="grid gap-4 sm:grid-cols-2">
          <div className="grid content-start gap-2">
            <Label htmlFor="pp-baru">Berlaku sampai</Label>
            <Input id="pp-baru" type="date" value={tanggalBaru} onChange={(e) => setTanggalBaru(e.target.value)} />
          </div>
          <div className="grid content-start gap-2">
            <Label htmlFor="pp-bayar">Tanggal bayar</Label>
            <Input id="pp-bayar" type="date" value={tanggalBayar} onChange={(e) => setTanggalBayar(e.target.value)} />
          </div>
          <div className="grid content-start gap-2">
            <Label htmlFor="pp-biaya">Biaya (opsional)</Label>
            <InputRupiah id="pp-biaya" value={biaya} onChange={setBiaya} />
          </div>
          <div className="grid content-start gap-2">
            <Label htmlFor="pp-catatan">Catatan (opsional)</Label>
            <Input
              id="pp-catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="No. invoice, dll."
              maxLength={500}
            />
          </div>
          <Button type="submit" disabled={menyimpan} className="sm:col-span-2">
            {menyimpan ? <Loader2 className="animate-spin" /> : <CalendarSync />}
            {menyimpan ? "Menyimpan..." : "Simpan perpanjangan"}
          </Button>
        </form>

        <section className="min-w-0">
          <h3 className="mb-2 flex items-center justify-between text-sm font-medium">
            Riwayat
            {total > 0 && <span className="font-normal text-muted-foreground">Total {formatRupiah(total)}</span>}
          </h3>
          {gagal ? (
            <p className="text-sm text-destructive">Gagal memuat riwayat: {gagal}</p>
          ) : riwayat === null ? (
            <Loader2 className="mx-auto my-4 size-5 animate-spin text-muted-foreground" />
          ) : riwayat.length === 0 ? (
            <p className="rounded-lg border border-dashed py-5 text-center text-sm text-muted-foreground">
              Belum ada perpanjangan tercatat.
            </p>
          ) : (
            <ul className="max-h-56 divide-y overflow-y-auto rounded-lg border">
              {riwayat.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-3 py-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm">
                      {r.tanggal_lama && `${formatDateDisplay(r.tanggal_lama)} → `}
                      <span className="font-medium">{formatDateDisplay(r.tanggal_baru)}</span>
                    </p>
                    <p className="break-words text-xs text-muted-foreground">
                      {[`Dibayar ${formatDateDisplay(r.tanggal_bayar)}`, r.oleh_nama, r.catatan]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm tabular-nums">{r.biaya === null ? "-" : formatRupiah(r.biaya)}</span>
                  <ConfirmDialog
                    title="Hapus catatan ini?"
                    description="Hanya catatan riwayatnya yang dihapus. Tanggal kadaluarsa aset tidak berubah; perbaiki lewat form ubah bila perlu."
                    confirmText="Ya, hapus"
                    destructive
                    onConfirm={() => hapus(r.id)}
                  >
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0"
                      aria-label={`Hapus riwayat ${formatDateDisplay(r.tanggal_baru)}`}
                    >
                      <Trash2 />
                    </Button>
                  </ConfirmDialog>
                </li>
              ))}
            </ul>
          )}
        </section>
      </DialogContent>
    </Dialog>
  );
}
