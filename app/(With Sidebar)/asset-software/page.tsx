"use client";

import { AsetFormDialog } from "@/components/asset-software/aset-form-dialog";
import { IkonSoftware } from "@/components/asset-software/ikon-software";
import { PenggunaDialog } from "@/components/asset-software/pengguna-dialog";
import { PerpanjanganDialog } from "@/components/asset-software/perpanjangan-dialog";
import { RingkasanBiaya } from "@/components/asset-software/ringkasan-biaya";
import { StatusBadge } from "@/components/asset-software/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Content } from "@/components/content";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  SIKLUS_OPTIONS,
  formatRupiah,
  panggilApi,
  singkatanPerusahaan,
  statusAset,
  type AsetSoftware,
  type IsianAset,
  type StatusAset,
} from "@/lib/asset-software";
import { PERUSAHAAN_OPTIONS } from "@/lib/profile-options";
import { getCurrentProfile } from "@/lib/supabase/current-user";
import { cn, formatDateDisplay, getTodayDate } from "@/lib/utils";
import { CalendarSync, Loader2, Pencil, Plus, ShieldAlert, Trash2, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

const FILTER_STATUS: { key: string; label: string; status: StatusAset[] }[] = [
  { key: "dipakai", label: "Dipakai", status: ["aktif", "selamanya", "segera", "kadaluarsa", "belum_diisi"] },
  { key: "segera", label: "Segera berakhir", status: ["segera"] },
  { key: "kadaluarsa", label: "Kadaluarsa", status: ["kadaluarsa"] },
  { key: "belum_diisi", label: "Tanggal belum diisi", status: ["belum_diisi"] },
  { key: "nonaktif", label: "Tidak dipakai", status: ["nonaktif"] },
];

export default function AssetSoftwarePage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    getCurrentProfile().then((p) => setIsAdmin(p?.role === "admin"));
  }, []);

  if (isAdmin === null) {
    return (
      <Content title="Asset Software">
        <Memuat />
      </Content>
    );
  }
  if (!isAdmin) {
    return (
      <Content title="Akses Ditolak" size="md">
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription>Halaman Asset Software hanya untuk admin.</AlertDescription>
        </Alert>
      </Content>
    );
  }
  return <DaftarAset />;
}

function Memuat() {
  return (
    <div className="flex h-40 items-center justify-center">
      <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
    </div>
  );
}

function DaftarAset() {
  const [aset, setAset] = useState<AsetSoftware[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cari, setCari] = useState("");
  const [perusahaan, setPerusahaan] = useState("semua");
  const [filter, setFilter] = useState("dipakai");
  const [form, setForm] = useState<{ aset: AsetSoftware | null } | null>(null);
  const [penggunaId, setPenggunaId] = useState<string | null>(null);

  const [perpanjang, setPerpanjang] = useState<AsetSoftware | null>(null);

  const muat = useCallback(async () => {
    try {
      const json = await panggilApi<{ data: AsetSoftware[] }>("/api/asset-software");
      setAset(json.data);
      setError(null);
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  async function simpan(isian: IsianAset) {
    const lama = form?.aset;
    await panggilApi(
      lama ? `/api/asset-software/${lama.id}` : "/api/asset-software",
      lama ? "PATCH" : "POST",
      isian,
    );
    setForm(null);
    toast.success(lama ? `${isian.nama} diperbarui.` : `${isian.nama} ditambahkan.`);
    await muat();
  }

  async function hapus(a: AsetSoftware) {
    try {
      await panggilApi(`/api/asset-software/${a.id}`, "DELETE");
      toast.success(`${a.nama} dihapus.`);
      await muat();
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  if (error) {
    return (
      <Content title="Asset Software">
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Gagal memuat data: {error}
            <Button size="sm" variant="outline" onClick={muat}>
              Coba lagi
            </Button>
          </AlertDescription>
        </Alert>
      </Content>
    );
  }

  const hariIni = getTodayDate();
  const kata = cari.trim().toLowerCase();
  // Jumlah di tombol status mengikuti pencarian & perusahaan yang dipilih.
  const tersaring = (aset ?? [])
    .filter(
      (a) =>
        (perusahaan === "semua" || a.perusahaan.includes(perusahaan)) &&
        (!kata ||
          [a.nama, a.akun, a.catatan, ...a.pengguna.flatMap((p) => [p.nama, p.email])].some((t) =>
            t?.toLowerCase().includes(kata),
          )),
    )
    .map((a) => ({ a, ...statusAset(a, hariIni) }));
  const statusDipilih = FILTER_STATUS.find((f) => f.key === filter)!.status;
  const tampil = tersaring.filter((x) => statusDipilih.includes(x.status));
  const asetPengguna = aset?.find((a) => a.id === penggunaId);

  return (
    <Content
      title="Asset Software"
      description="Lisensi aplikasi per perusahaan, penggunanya, dan masa berlakunya."
      cardAction={
        <Button onClick={() => setForm({ aset: null })} disabled={!aset}>
          <Plus /> Tambah Aset
        </Button>
      }
    >
      {!aset ? (
        <Memuat />
      ) : (
        <div className="flex flex-col gap-4">
          <RingkasanBiaya aset={aset} />

          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari aplikasi, akun, atau pengguna..."
              aria-label="Cari aset"
              className="sm:max-w-sm"
            />
            <Select value={perusahaan} onValueChange={setPerusahaan}>
              <SelectTrigger className="w-full sm:w-64" aria-label="Filter perusahaan">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="semua">Semua perusahaan</SelectItem>
                {PERUSAHAAN_OPTIONS.map((p) => (
                  <SelectItem key={p} value={p}>
                    {p}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-wrap gap-2">
            {FILTER_STATUS.map((f) => (
              <Button
                key={f.key}
                size="sm"
                variant={filter === f.key ? "default" : "outline"}
                aria-pressed={filter === f.key}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
                <span className="tabular-nums opacity-70">
                  {tersaring.filter((x) => f.status.includes(x.status)).length}
                </span>
              </Button>
            ))}
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Aplikasi</TableHead>
                  <TableHead>Perusahaan</TableHead>
                  <TableHead>Pengguna</TableHead>
                  <TableHead>Kadaluarsa</TableHead>
                  <TableHead>Reminder</TableHead>
                  <TableHead>Biaya</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tampil.map(({ a, status, label }) => (
                  <TableRow key={a.id}>
                    <TableCell>
                      <div className="flex min-w-52 items-center gap-3 py-1">
                        <IkonSoftware ikon={a.ikon} perusahaan={a.perusahaan} />
                        <div className="min-w-0">
                          <p className="font-medium">{a.nama}</p>
                          {a.akun && <p className="text-xs text-muted-foreground">{a.akun}</p>}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {a.perusahaan.map((p) => (
                          <Badge key={p} variant="secondary" title={p}>
                            {singkatanPerusahaan(p)}
                          </Badge>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setPenggunaId(a.id)}
                        aria-label={`Kelola pengguna ${a.nama}`}
                        className={cn(
                          "tabular-nums",
                          a.jumlah_lisensi !== null &&
                            a.pengguna.length > a.jumlah_lisensi &&
                            "border-destructive text-destructive",
                        )}
                      >
                        <Users />
                        {a.pengguna.length}
                        {a.jumlah_lisensi !== null && ` / ${a.jumlah_lisensi}`}
                      </Button>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        {a.tanggal_kadaluarsa && (
                          <span className="whitespace-nowrap text-sm">{formatDateDisplay(a.tanggal_kadaluarsa)}</span>
                        )}
                        <StatusBadge status={status} label={label} />
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {a.selamanya || !a.aktif ? "-" : `H-${a.reminder_hari}`}
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      {a.biaya === null ? (
                        "-"
                      ) : (
                        <>
                          <p className="tabular-nums">{formatRupiah(a.biaya)}</p>
                          <p className="text-xs text-muted-foreground">
                            {SIKLUS_OPTIONS.find((s) => s.bulan === a.siklus_bulan)?.label}
                          </p>
                        </>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {!a.selamanya && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setPerpanjang(a)}
                            title="Perpanjang & riwayat"
                            aria-label={`Perpanjang ${a.nama}`}
                          >
                            <CalendarSync />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setForm({ aset: a })}
                          aria-label={`Ubah ${a.nama}`}
                        >
                          <Pencil />
                        </Button>
                        <ConfirmDialog
                          title={`Hapus ${a.nama}?`}
                          description='Aset, daftar pengguna, dan riwayat perpanjangannya dihapus permanen. Bila hanya tidak diperpanjang, cukup matikan "Masih dipakai" di form ubah.'
                          confirmText="Ya, hapus"
                          destructive
                          onConfirm={() => hapus(a)}
                        >
                          <Button variant="ghost" size="icon" aria-label={`Hapus ${a.nama}`}>
                            <Trash2 />
                          </Button>
                        </ConfirmDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {tampil.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="h-28 text-center text-muted-foreground">
                      {aset.length === 0
                        ? "Belum ada aset. Klik Tambah Aset untuk mulai mencatat."
                        : "Tidak ada aset yang cocok dengan filter ini."}
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </div>
      )}

      {form && <AsetFormDialog aset={form.aset} onClose={() => setForm(null)} onSimpan={simpan} />}
      {perpanjang && (
        <PerpanjanganDialog aset={perpanjang} onClose={() => setPerpanjang(null)} onTersimpan={muat} />
      )}
      {asetPengguna && (
        <PenggunaDialog
          aset={asetPengguna}
          onClose={() => setPenggunaId(null)}
          onTambah={async (isian) => {
            await panggilApi(`/api/asset-software/${asetPengguna.id}/pengguna`, "POST", isian);
            await muat();
          }}
          onCabut={async (id) => {
            await panggilApi(`/api/asset-software/${asetPengguna.id}/pengguna?pengguna=${id}`, "DELETE");
            await muat();
          }}
        />
      )}
    </Content>
  );
}
