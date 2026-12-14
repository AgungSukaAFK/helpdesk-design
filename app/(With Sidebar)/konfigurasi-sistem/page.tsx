"use client";

import { Content } from "@/components/content";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getCurrentProfile } from "@/lib/supabase/current-user";
import {
  KATEGORI_OPSI,
  OPSI_LAINNYA,
  type KategoriOpsi,
  type OpsiRow,
} from "@/lib/opsi-permintaan";
import {
  ArrowDown,
  ArrowDownAZ,
  ArrowUp,
  Check,
  Loader2,
  Pencil,
  Plus,
  ShieldAlert,
  X,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

async function panggilApi<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json?.error || `HTTP ${res.status}`);
  return json as T;
}

export default function KonfigurasiSistemPage() {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);

  useEffect(() => {
    getCurrentProfile().then((p) => setIsAdmin(p?.role === "admin"));
  }, []);

  if (isAdmin === null) {
    return (
      <Content title="Konfigurasi Sistem" size="lg">
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      </Content>
    );
  }

  if (!isAdmin) {
    return (
      <Content title="Akses Ditolak" size="md">
        <Alert variant="destructive">
          <ShieldAlert className="h-4 w-4" />
          <AlertDescription>Halaman Konfigurasi Sistem hanya untuk admin.</AlertDescription>
        </Alert>
      </Content>
    );
  }

  return (
    <Content
      title="Konfigurasi Sistem"
      description="Atur pilihan dropdown di form permintaan desain. Perubahan langsung berlaku untuk semua pengguna."
      size="lg"
    >
      <Tabs defaultValue={KATEGORI_OPSI[0].key}>
        <TabsList>
          {KATEGORI_OPSI.map((k) => (
            <TabsTrigger key={k.key} value={k.key}>
              {k.judul}
            </TabsTrigger>
          ))}
        </TabsList>
        {KATEGORI_OPSI.map((k) => (
          <TabsContent key={k.key} value={k.key} className="mt-4">
            <DaftarOpsi kategori={k.key} deskripsi={k.deskripsi} />
          </TabsContent>
        ))}
      </Tabs>
    </Content>
  );
}

function DaftarOpsi({ kategori, deskripsi }: { kategori: KategoriOpsi; deskripsi: string }) {
  const [rows, setRows] = useState<OpsiRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [namaBaru, setNamaBaru] = useState("");
  const [editId, setEditId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState("");

  const muat = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const json = await panggilApi<{ data: OpsiRow[] }>(`/api/konfigurasi/opsi?kategori=${kategori}`);
      setRows(json.data);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [kategori]);

  useEffect(() => {
    muat();
  }, [muat]);

  async function tambah(e: FormEvent) {
    e.preventDefault();
    const nama = namaBaru.trim();
    if (!nama) return;
    setSibuk(true);
    try {
      const json = await panggilApi<{ data: OpsiRow }>("/api/konfigurasi/opsi", {
        method: "POST",
        body: JSON.stringify({ kategori, nama }),
      });
      setRows((r) => [...r, json.data]);
      setNamaBaru("");
      toast.success(`"${json.data.label}" ditambahkan.`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSibuk(false);
    }
  }

  async function ubah(id: string, perubahan: { label?: string; aktif?: boolean }) {
    setSibuk(true);
    try {
      const json = await panggilApi<{ data: OpsiRow }>("/api/konfigurasi/opsi", {
        method: "PATCH",
        body: JSON.stringify({ id, ...perubahan }),
      });
      setRows((r) => r.map((x) => (x.id === id ? json.data : x)));
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    } finally {
      setSibuk(false);
    }
  }

  async function simpanUrutan(baru: OpsiRow[]) {
    const lama = rows;
    setRows(baru);
    setSibuk(true);
    try {
      await panggilApi("/api/konfigurasi/opsi", {
        method: "PATCH",
        body: JSON.stringify({ kategori, urutan: baru.map((r) => r.id) }),
      });
      return true;
    } catch (e: any) {
      setRows(lama);
      toast.error("Gagal menyimpan urutan: " + e.message);
      return false;
    } finally {
      setSibuk(false);
    }
  }

  function geser(index: number, arah: -1 | 1) {
    const tujuan = index + arah;
    if (tujuan < 0 || tujuan >= rows.length) return;
    const baru = [...rows];
    [baru[index], baru[tujuan]] = [baru[tujuan], baru[index]];
    simpanUrutan(baru);
  }

  function urutkanAbjad() {
    const baru = [...rows].sort((a, b) => a.label.localeCompare(b.label, "id", { sensitivity: "base" }));
    if (baru.every((r, i) => r.id === rows[i].id)) {
      toast.info("Daftar sudah urut abjad.");
      return;
    }
    simpanUrutan(baru).then((ok) => ok && toast.success("Daftar diurutkan A–Z."));
  }

  async function simpanLabel(row: OpsiRow) {
    const label = editLabel.trim();
    if (!label || label === row.label) {
      setEditId(null);
      return;
    }
    if (await ubah(row.id, { label })) {
      setEditId(null);
      toast.success("Nama tampilan diperbarui.");
    }
  }

  async function ubahAktif(row: OpsiRow, aktif: boolean) {
    if (await ubah(row.id, { aktif })) {
      toast.success(aktif ? `"${row.label}" diaktifkan.` : `"${row.label}" dinonaktifkan dan tidak tampil di dropdown.`);
    }
  }

  if (loading) {
    return (
      <div className="flex h-32 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive">
        <ShieldAlert className="h-4 w-4" />
        <AlertDescription className="flex flex-wrap items-center gap-2">
          Gagal memuat daftar: {error}
          <Button size="sm" variant="outline" onClick={muat}>
            Coba lagi
          </Button>
        </AlertDescription>
      </Alert>
    );
  }

  const jumlahAktif = rows.filter((r) => r.aktif).length;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          {deskripsi} {jumlahAktif} dari {rows.length} opsi aktif.
        </p>
        <Button variant="outline" size="sm" onClick={urutkanAbjad} disabled={sibuk || rows.length < 2}>
          <ArrowDownAZ className="mr-2 h-4 w-4" /> Urutkan A–Z
        </Button>
      </div>

      <form onSubmit={tambah} className="flex gap-2">
        <Input
          value={namaBaru}
          onChange={(e) => setNamaBaru(e.target.value)}
          placeholder={kategori === "jenis_proyek" ? "Contoh: Design Kalender" : "Contoh: Legal"}
          maxLength={100}
          disabled={sibuk}
        />
        <Button type="submit" disabled={sibuk || !namaBaru.trim()}>
          <Plus className="mr-2 h-4 w-4" /> Tambah
        </Button>
      </form>

      <ul className="divide-y rounded-lg border">
        {rows.map((row, i) => (
          <li
            key={row.id}
            className={`flex items-center gap-2 px-3 py-2 ${row.aktif ? "" : "bg-muted/40"}`}
          >
            <div className="flex shrink-0 flex-col">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-5 w-6"
                disabled={sibuk || i === 0}
                onClick={() => geser(i, -1)}
                aria-label={`Naikkan ${row.label}`}
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-5 w-6"
                disabled={sibuk || i === rows.length - 1}
                onClick={() => geser(i, 1)}
                aria-label={`Turunkan ${row.label}`}
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </Button>
            </div>

            <div className="min-w-0 flex-1">
              {editId === row.id ? (
                <form
                  className="flex items-center gap-1"
                  onSubmit={(e) => {
                    e.preventDefault();
                    simpanLabel(row);
                  }}
                >
                  <Input
                    autoFocus
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    onKeyDown={(e) => e.key === "Escape" && setEditId(null)}
                    maxLength={100}
                    disabled={sibuk}
                    className="h-8"
                  />
                  <Button type="submit" size="icon" variant="ghost" className="h-8 w-8" disabled={sibuk} aria-label="Simpan">
                    <Check className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => setEditId(null)}
                    aria-label="Batal"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2">
                  <span className={row.aktif ? "" : "text-muted-foreground line-through"}>{row.label}</span>
                  {!row.aktif && <Badge variant="secondary">Nonaktif</Badge>}
                  {row.label !== row.nilai && (
                    <span className="text-xs text-muted-foreground">tersimpan sebagai &quot;{row.nilai}&quot;</span>
                  )}
                </div>
              )}
            </div>

            {editId !== row.id && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                disabled={sibuk}
                onClick={() => {
                  setEditId(row.id);
                  setEditLabel(row.label);
                }}
                aria-label={`Ubah nama ${row.label}`}
              >
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            <Switch
              checked={row.aktif}
              disabled={sibuk}
              onCheckedChange={(v) => ubahAktif(row, v)}
              aria-label={row.aktif ? `Nonaktifkan ${row.label}` : `Aktifkan ${row.label}`}
            />
          </li>
        ))}
        {kategori === "jenis_proyek" && (
          <li className="flex items-center gap-2 px-3 py-2 text-muted-foreground">
            <span className="w-6 shrink-0" />
            <span className="flex-1">{OPSI_LAINNYA.label}</span>
            <span className="text-xs">otomatis, selalu paling bawah</span>
          </li>
        )}
        {rows.length === 0 && kategori !== "jenis_proyek" && (
          <li className="px-3 py-6 text-center text-sm text-muted-foreground">Belum ada opsi.</li>
        )}
      </ul>

      <p className="text-xs text-muted-foreground">
        Mengubah nama hanya mengganti teks di dropdown; permintaan lama tetap menyimpan nama aslinya.
        Opsi yang dinonaktifkan tidak bisa dipilih lagi, tapi permintaan lama yang memakainya tidak berubah.
      </p>
    </div>
  );
}
