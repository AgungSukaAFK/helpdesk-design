"use client";

import { IkonSoftware } from "@/components/asset-software/ikon-software";
import { StatusBadge } from "@/components/asset-software/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Content } from "@/components/content";
import { Button } from "@/components/ui/button";
import { panggilApi, statusAset, type AsetSoftware } from "@/lib/asset-software";
import { getTodayDate } from "@/lib/utils";
import { AlertTriangle, Loader2, UserMinus } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

type LisensiUser = { id: string; nama: string; aset: AsetSoftware };

const ambilLisensi = async (userIds: string[]) => {
  const query = new URLSearchParams(userIds.map((id) => ["user", id]));
  return (await panggilApi<{ data: LisensiUser[] }>(`/api/asset-software/lisensi-user?${query}`)).data;
};

/** Kartu di detail user: semua lisensi yang dipegangnya, bisa dikeluarkan satu-satu atau sekaligus. */
export function LisensiUserCard({ userId, nama }: { userId: string; nama: string }) {
  const [daftar, setDaftar] = useState<LisensiUser[] | null>(null);
  const [gagal, setGagal] = useState<string | null>(null);

  const muat = useCallback(async () => {
    try {
      setDaftar(await ambilLisensi([userId]));
      setGagal(null);
    } catch (e: any) {
      setGagal(e.message);
    }
  }, [userId]);

  useEffect(() => {
    muat();
  }, [muat]);

  async function keluarkan(target: LisensiUser[]) {
    const hasil = await Promise.allSettled(
      target.map((l) => panggilApi(`/api/asset-software/${l.aset.id}/pengguna?pengguna=${l.id}`, "DELETE")),
    );
    const jumlahGagal = hasil.filter((h) => h.status === "rejected").length;
    if (jumlahGagal > 0) toast.error(`${jumlahGagal} lisensi gagal diperbarui. Coba lagi.`);
    else toast.success(`${nama} dikeluarkan dari ${target.map((l) => l.aset.nama).join(", ")}.`);
    await muat();
  }

  const hariIni = getTodayDate();
  return (
    <Content
      size="md"
      title="Lisensi Software"
      description="Bila karyawan keluar, cabut aksesnya di tiap aplikasi lalu keluarkan dari daftar ini."
      cardAction={
        daftar && daftar.length > 1 ? (
          <ConfirmDialog
            title={`Keluarkan ${nama} dari ${daftar.length} lisensi?`}
            description="Hanya catatan di sini yang dihapus. Akses di tiap aplikasinya tetap perlu dicabut sendiri."
            confirmText="Ya, keluarkan semua"
            destructive
            onConfirm={() => keluarkan(daftar)}
          >
            <Button variant="outline" size="sm">
              Keluarkan dari semua
            </Button>
          </ConfirmDialog>
        ) : undefined
      }
    >
      {gagal ? (
        <p className="text-sm text-destructive">Gagal memuat lisensi: {gagal}</p>
      ) : daftar === null ? (
        <Loader2 className="mx-auto my-6 size-5 animate-spin text-muted-foreground" />
      ) : daftar.length === 0 ? (
        <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">
          Tidak memegang lisensi. Tambahkan lewat{" "}
          <Link href="/asset-software" className="text-primary underline-offset-4 hover:underline">
            Asset Software
          </Link>
          .
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {daftar.map((l) => (
            <li key={l.id} className="flex items-center gap-3 px-3 py-2.5">
              <IkonSoftware ikon={l.aset.ikon} perusahaan={l.aset.perusahaan} className="size-9" />
              <p className="min-w-0 flex-1 text-sm font-medium">{l.aset.nama}</p>
              <StatusBadge {...statusAset(l.aset, hariIni)} />
              <ConfirmDialog
                title={`Keluarkan ${nama} dari ${l.aset.nama}?`}
                description="Hanya catatan di sini yang dihapus. Akses di aplikasinya tetap perlu dicabut sendiri."
                confirmText="Ya, keluarkan"
                destructive
                onConfirm={() => keluarkan([l])}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0"
                  aria-label={`Keluarkan dari ${l.aset.nama}`}
                >
                  <UserMinus />
                </Button>
              </ConfirmDialog>
            </li>
          ))}
        </ul>
      )}
    </Content>
  );
}

/** Peringatan di dialog hapus user: lisensi yang masih dipegang dan perlu dicabut. */
export function PeringatanLisensiUser({ userIds }: { userIds: string[] }) {
  const [daftar, setDaftar] = useState<LisensiUser[]>([]);
  const [gagal, setGagal] = useState(false);
  const kunci = userIds.join(",");

  useEffect(() => {
    let aktif = true;
    ambilLisensi(kunci.split(","))
      .then((d) => aktif && setDaftar(d.filter((l) => l.aset.aktif)))
      .catch(() => aktif && setGagal(true));
    return () => {
      aktif = false;
    };
  }, [kunci]);

  if (gagal) {
    return (
      <p className="text-sm text-muted-foreground">
        Lisensi software yang dipegang gagal dicek. Periksa di Asset Software sebelum menghapus.
      </p>
    );
  }
  if (daftar.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
      <p className="flex items-center gap-2 font-medium">
        <AlertTriangle className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
        Masih memegang {daftar.length} lisensi software
      </p>
      <ul className="mt-1.5 max-h-32 list-disc overflow-y-auto pl-9 text-muted-foreground">
        {daftar.map((l) => (
          <li key={l.id}>
            {l.aset.nama}
            {userIds.length > 1 && ` (${l.nama})`}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-muted-foreground">
        Cabut aksesnya di tiap aplikasi. Namanya tetap tercatat di Asset Software sampai dikeluarkan.
      </p>
    </div>
  );
}
