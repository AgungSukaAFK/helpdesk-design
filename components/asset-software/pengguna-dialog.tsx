"use client";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { singkatanPerusahaan, type AsetSoftware } from "@/lib/asset-software";
import { Loader2, Plus, UserMinus } from "lucide-react";
import { FormEvent, useEffect, useState } from "react";
import { toast } from "sonner";

type OpsiUser = { id: string; name: string; email: string; departemen: string; perusahaan: string };

const MANUAL_KOSONG = { nama: "", email: "", departemen: "" };

const rincian = (...bagian: (string | null)[]) => bagian.filter((b) => b && b !== "-").join(" · ");

export function PenggunaDialog({
  aset,
  onClose,
  onTambah,
  onCabut,
}: {
  aset: AsetSoftware;
  onClose: () => void;
  /** Keduanya melempar error bila gagal. */
  onTambah: (isian: Record<string, string>) => Promise<void>;
  onCabut: (penggunaId: string) => Promise<void>;
}) {
  const [users, setUsers] = useState<OpsiUser[] | null>(null);
  const [gagalUser, setGagalUser] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const [manual, setManual] = useState(MANUAL_KOSONG);

  useEffect(() => {
    fetch("/api/user-management?limit=1000")
      .then(async (res) => {
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
        setUsers(json.data);
      })
      .catch((e) => setGagalUser(e.message));
  }, []);

  async function tambah(isian: Record<string, string>) {
    setSibuk(true);
    try {
      await onTambah(isian);
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    } finally {
      setSibuk(false);
    }
  }

  async function tambahManual(e: FormEvent) {
    e.preventDefault();
    if (await tambah(manual)) setManual(MANUAL_KOSONG);
  }

  async function cabut(penggunaId: string) {
    try {
      await onCabut(penggunaId);
    } catch (e: any) {
      toast.error(e.message);
    }
  }

  const terpakai = new Set(aset.pengguna.map((p) => p.user_id));
  const tersedia = users?.filter((u) => !terpakai.has(u.id)) ?? [];
  const lebih = aset.jumlah_lisensi !== null && aset.pengguna.length > aset.jumlah_lisensi;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Pengguna {aset.nama}</DialogTitle>
          <DialogDescription>
            {aset.pengguna.length} pengguna
            {aset.jumlah_lisensi !== null && ` dari ${aset.jumlah_lisensi} lisensi`}
            {lebih && <span className="text-destructive"> (melebihi jumlah lisensi)</span>}
          </DialogDescription>
        </DialogHeader>

        {aset.pengguna.length === 0 ? (
          <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
            Belum ada pengguna. Tambahkan lewat daftar di bawah.
          </p>
        ) : (
          <ul className="max-h-64 min-w-0 divide-y overflow-y-auto rounded-lg border">
            {aset.pengguna.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{p.nama}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {rincian(p.perusahaan && singkatanPerusahaan(p.perusahaan), p.departemen, p.email) ||
                      "Tanpa rincian"}
                  </p>
                </div>
                <ConfirmDialog
                  title={`Keluarkan ${p.nama}?`}
                  description={`${p.nama} dihapus dari daftar pengguna ${aset.nama}. Akses di aplikasinya tetap perlu dicabut sendiri.`}
                  confirmText="Ya, keluarkan"
                  destructive
                  onConfirm={() => cabut(p.id)}
                >
                  <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label={`Keluarkan ${p.nama}`}>
                    <UserMinus />
                  </Button>
                </ConfirmDialog>
              </li>
            ))}
          </ul>
        )}

        <Tabs defaultValue="akun" className="min-w-0">
          <TabsList>
            <TabsTrigger value="akun">Dari akun aplikasi</TabsTrigger>
            <TabsTrigger value="manual">Isi manual</TabsTrigger>
          </TabsList>

          <TabsContent value="akun" className="mt-2">
            {gagalUser ? (
              <p className="text-sm text-destructive">Gagal memuat daftar user: {gagalUser}</p>
            ) : users === null ? (
              <div className="flex h-24 items-center justify-center">
                <Loader2 className="size-5 animate-spin text-muted-foreground" />
              </div>
            ) : (
              <Command className="h-auto rounded-lg border">
                <CommandInput placeholder="Cari nama, email, atau departemen..." />
                <CommandList className="max-h-48">
                  <CommandEmpty>User tidak ditemukan. Coba tab Isi manual.</CommandEmpty>
                  <CommandGroup>
                    {tersedia.map((u) => (
                      <CommandItem
                        key={u.id}
                        value={`${u.name} ${u.email}`}
                        keywords={[u.departemen, u.perusahaan]}
                        disabled={sibuk}
                        onSelect={() => tambah({ user_id: u.id })}
                      >
                        <Plus />
                        <div className="min-w-0">
                          <p className="truncate">{u.name}</p>
                          <p className="truncate text-xs text-muted-foreground">
                            {rincian(singkatanPerusahaan(u.perusahaan), u.departemen, u.email)}
                          </p>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            )}
          </TabsContent>

          <TabsContent value="manual" className="mt-2">
            <form onSubmit={tambahManual} className="grid gap-2 sm:grid-cols-2">
              <Input
                value={manual.nama}
                onChange={(e) => setManual({ ...manual, nama: e.target.value })}
                placeholder="Nama"
                aria-label="Nama pengguna"
                className="sm:col-span-2"
                maxLength={200}
              />
              <Input
                type="email"
                value={manual.email}
                onChange={(e) => setManual({ ...manual, email: e.target.value })}
                placeholder="Email (opsional)"
                aria-label="Email pengguna"
                maxLength={200}
              />
              <Input
                value={manual.departemen}
                onChange={(e) => setManual({ ...manual, departemen: e.target.value })}
                placeholder="Departemen (opsional)"
                aria-label="Departemen pengguna"
                maxLength={200}
              />
              <Button type="submit" disabled={sibuk || !manual.nama.trim()} className="sm:col-span-2">
                <Plus /> Tambah pengguna
              </Button>
            </form>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
