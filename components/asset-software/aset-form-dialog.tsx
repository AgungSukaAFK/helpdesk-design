"use client";

import { IkonSoftware } from "@/components/asset-software/ikon-software";
import { InputRupiah } from "@/components/asset-software/input-rupiah";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  IKON_SOFTWARE,
  REMINDER_DEFAULT,
  REMINDER_MAX,
  REMINDER_MIN,
  SIKLUS_OPTIONS,
  bacaIsianAset,
  tebakIkon,
  type AsetSoftware,
  type IsianAset,
} from "@/lib/asset-software";
import { PERUSAHAAN_OPTIONS } from "@/lib/profile-options";
import { cn } from "@/lib/utils";
import { ChevronDown, Loader2 } from "lucide-react";
import { FormEvent, useState } from "react";
import { toast } from "sonner";

/** Render hanya saat dibuka, supaya isian selalu mulai dari data terbaru. */
export function AsetFormDialog({
  aset,
  onClose,
  onSimpan,
}: {
  /** null = tambah aset baru */
  aset: AsetSoftware | null;
  onClose: () => void;
  /** Melempar error bila gagal; dialog tetap terbuka. */
  onSimpan: (isian: IsianAset) => Promise<void>;
}) {
  const [nama, setNama] = useState(aset?.nama ?? "");
  // undefined = belum dipilih sendiri, ikut tebakan dari nama.
  const [ikonDipilih, setIkonDipilih] = useState<string | null | undefined>(aset ? aset.ikon : undefined);
  const [perusahaan, setPerusahaan] = useState<string[]>(aset?.perusahaan ?? []);
  const [jumlah, setJumlah] = useState(aset?.jumlah_lisensi?.toString() ?? "");
  const [akun, setAkun] = useState(aset?.akun ?? "");
  const [biaya, setBiaya] = useState(aset?.biaya ?? null);
  const [siklus, setSiklus] = useState(aset ? aset.siklus_bulan : 12);
  const [mulai, setMulai] = useState(aset?.tanggal_mulai ?? "");
  const [kadaluarsa, setKadaluarsa] = useState(aset?.tanggal_kadaluarsa ?? "");
  const [selamanya, setSelamanya] = useState(aset?.selamanya ?? false);
  const [reminder, setReminder] = useState(String(aset?.reminder_hari ?? REMINDER_DEFAULT));
  const [catatan, setCatatan] = useState(aset?.catatan ?? "");
  const [aktif, setAktif] = useState(aset?.aktif ?? true);
  const [menyimpan, setMenyimpan] = useState(false);

  const ikon = ikonDipilih === undefined ? tebakIkon(nama) : ikonDipilih;

  async function simpan(e: FormEvent) {
    e.preventDefault();
    const isian = bacaIsianAset({
      nama,
      ikon,
      perusahaan,
      jumlah_lisensi: jumlah === "" ? null : Number(jumlah),
      akun,
      biaya,
      siklus_bulan: siklus,
      tanggal_mulai: mulai,
      tanggal_kadaluarsa: kadaluarsa,
      selamanya,
      reminder_hari: reminder === "" ? null : Number(reminder),
      catatan,
      aktif,
    });
    if (!isian.data) {
      toast.error(isian.error);
      return;
    }
    setMenyimpan(true);
    try {
      await onSimpan(isian.data);
    } catch (err: any) {
      toast.error(err.message);
      setMenyimpan(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !menyimpan && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{aset ? "Ubah Asset Software" : "Tambah Asset Software"}</DialogTitle>
          <DialogDescription>Data lisensi aplikasi, masa berlaku, dan pengingatnya.</DialogDescription>
        </DialogHeader>

        {/* noValidate: pesan error memakai validasi sendiri (bahasa Indonesia). */}
        <form onSubmit={simpan} noValidate className="grid gap-4">
          <div className="flex items-end gap-3">
            <div className="grid gap-2">
              <Label>Ikon</Label>
              <PilihIkon ikon={ikon} onPilih={setIkonDipilih} />
            </div>
            <div className="grid flex-1 gap-2">
              <Label htmlFor="aset-nama">Nama aplikasi</Label>
              <Input
                id="aset-nama"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Adobe Creative Cloud GIS"
                maxLength={120}
                autoFocus={!aset}
              />
            </div>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium leading-none">Perusahaan</legend>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              {PERUSAHAAN_OPTIONS.map((p) => (
                <label key={p} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={perusahaan.includes(p)}
                    onCheckedChange={(v) =>
                      setPerusahaan((s) => (v === true ? [...s, p] : s.filter((x) => x !== p)))
                    }
                  />
                  {p}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid content-start gap-2">
              <Label htmlFor="aset-mulai">Tanggal mulai (opsional)</Label>
              <Input id="aset-mulai" type="date" value={mulai} onChange={(e) => setMulai(e.target.value)} />
            </div>
            <div className="grid content-start gap-2">
              <Label htmlFor="aset-kadaluarsa">Tanggal kadaluarsa</Label>
              <Input
                id="aset-kadaluarsa"
                type="date"
                value={selamanya ? "" : kadaluarsa}
                onChange={(e) => setKadaluarsa(e.target.value)}
                disabled={selamanya}
              />
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <Checkbox checked={selamanya} onCheckedChange={(v) => setSelamanya(v === true)} />
                Lisensi selamanya (tanpa kadaluarsa)
              </label>
            </div>
            <div className="grid content-start gap-2">
              <Label htmlFor="aset-reminder">Ingatkan mulai H-</Label>
              <Input
                id="aset-reminder"
                type="number"
                min={REMINDER_MIN}
                max={REMINDER_MAX}
                value={reminder}
                onChange={(e) => setReminder(e.target.value)}
                disabled={selamanya}
              />
              <p className="text-xs text-muted-foreground">
                {REMINDER_MIN}–{REMINDER_MAX} hari sebelum kadaluarsa, di dashboard dan notifikasi admin.
              </p>
            </div>
            <div className="grid content-start gap-2">
              <Label htmlFor="aset-jumlah">Jumlah lisensi (opsional)</Label>
              <Input
                id="aset-jumlah"
                type="number"
                min={1}
                value={jumlah}
                onChange={(e) => setJumlah(e.target.value)}
                placeholder="Contoh: 5"
              />
              <p className="text-xs text-muted-foreground">Batas pengguna sesuai paket yang dibeli.</p>
            </div>
            <div className="grid content-start gap-2">
              <Label htmlFor="aset-biaya">Biaya (opsional)</Label>
              <InputRupiah id="aset-biaya" value={biaya} onChange={setBiaya} placeholder="Contoh: 1.500.000" />
              <p className="text-xs text-muted-foreground">Total untuk semua lisensi, per periode tagihan.</p>
            </div>
            <div className="grid content-start gap-2">
              <Label htmlFor="aset-siklus">Periode tagihan</Label>
              <Select value={String(siklus)} onValueChange={(v) => setSiklus(v === "null" ? null : Number(v))}>
                <SelectTrigger id="aset-siklus" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SIKLUS_OPTIONS.map((s) => (
                    <SelectItem key={String(s.bulan)} value={String(s.bulan)}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-2">
            <Label htmlFor="aset-akun">Akun pemilik lisensi (opsional)</Label>
            <Input
              id="aset-akun"
              value={akun}
              onChange={(e) => setAkun(e.target.value)}
              placeholder="Email akun yang dipakai berlangganan"
              maxLength={200}
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="aset-catatan">Catatan (opsional)</Label>
            <Textarea
              id="aset-catatan"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Jenis paket, vendor, dll. Jangan simpan password di sini."
              maxLength={2000}
              rows={3}
            />
          </div>

          <label className="flex items-center justify-between gap-4 rounded-lg border p-3 text-sm">
            <span>
              <span className="font-medium">Masih dipakai</span>
              <span className="block text-xs text-muted-foreground">
                Matikan bila tidak diperpanjang. Data tetap tersimpan, pengingat berhenti.
              </span>
            </span>
            <Switch checked={aktif} onCheckedChange={setAktif} />
          </label>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={menyimpan}>
              Batal
            </Button>
            <Button type="submit" disabled={menyimpan}>
              {menyimpan && <Loader2 className="animate-spin" />}
              {menyimpan ? "Menyimpan..." : "Simpan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PilihIkon({ ikon, onPilih }: { ikon: string | null; onPilih: (ikon: string | null) => void }) {
  const [open, setOpen] = useState(false);
  const [cari, setCari] = useState("");
  const hasil = IKON_SOFTWARE.filter((i) => i.label.toLowerCase().includes(cari.trim().toLowerCase()));

  const pilih = (key: string | null) => {
    onPilih(key);
    setOpen(false);
    setCari("");
  };

  return (
    // modal: supaya daftar ikon bisa di-scroll di dalam Dialog.
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className="px-1.5" aria-label="Pilih ikon">
          <IkonSoftware ikon={ikon} className="size-7 border-0 p-1" />
          <ChevronDown className="opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 max-w-[calc(100vw-2rem)] p-3">
        <Input
          value={cari}
          onChange={(e) => setCari(e.target.value)}
          // Enter di sini tidak boleh ikut mengirim form aset.
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            if (hasil[0]) pilih(hasil[0].key);
          }}
          placeholder="Cari ikon..."
          aria-label="Cari ikon"
          className="h-8"
        />
        <div className="mt-3 grid max-h-64 grid-cols-5 gap-2 overflow-y-auto p-0.5">
          {hasil.map((i) => (
            <button
              key={i.key}
              type="button"
              title={i.label}
              aria-label={i.label}
              onClick={() => pilih(i.key)}
              className={cn(
                "flex justify-center rounded-lg p-1 hover:bg-accent focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-ring",
                ikon === i.key && "bg-accent ring-2 ring-primary",
              )}
            >
              <IkonSoftware ikon={i.key} />
            </button>
          ))}
        </div>
        {hasil.length === 0 && (
          <p className="py-4 text-center text-sm text-muted-foreground">Ikon tidak ditemukan.</p>
        )}
        <Button type="button" variant="ghost" size="sm" className="mt-2 w-full" onClick={() => pilih(null)}>
          Pakai ikon umum
        </Button>
      </PopoverContent>
    </Popover>
  );
}
