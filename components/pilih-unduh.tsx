"use client";

import { useState, type ReactNode } from "react";
import { Download, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { downloadFiles, type PermintaanFile } from "@/lib/permintaan-files";
import { cn } from "@/lib/utils";

interface PilihUnduhProps {
  files: PermintaanFile[];
  /** Nama file ZIP tanpa ekstensi. */
  namaZip: string;
  className?: string;
  /** Render daftar file; panggil `kotak(file)` di tiap baris untuk menampilkan checkbox-nya. */
  children: (kotak: (file: PermintaanFile, className?: string) => ReactNode) => ReactNode;
}

/**
 * Bungkus daftar file agar bisa dipilih lalu diunduh sekaligus (ZIP).
 * Checkbox baru muncul bila ada lebih dari satu file.
 */
export function PilihUnduh({ files, namaZip, className, children }: PilihUnduhProps) {
  const [pilihan, setPilihan] = useState<ReadonlySet<string>>(new Set());
  const [proses, setProses] = useState(false);

  // Disaring dari daftar terkini supaya file yang sudah dihapus tidak ikut terhitung
  const terpilih = files.filter((f) => pilihan.has(f.url));
  const semua = terpilih.length === files.length;
  const aktif = files.length > 1;

  const toggle = (url: string, pilih: boolean) =>
    setPilihan((prev) => {
      const baru = new Set(prev);
      if (pilih) baru.add(url);
      else baru.delete(url);
      return baru;
    });

  const unduh = async () => {
    setProses(true);
    const total = terpilih.length;
    const toastId = toast.loading(`Menyiapkan ${total} file...`);
    try {
      const { gagal } = await downloadFiles(terpilih, namaZip, (n) =>
        toast.loading(`Menyiapkan file ${n}/${total}...`, { id: toastId }),
      );
      if (gagal.length === 0) {
        toast.success(`${total} file diunduh.`, { id: toastId });
        setPilihan(new Set());
      } else {
        toast.error(
          gagal.length === total ? "Semua file gagal diunduh." : `${gagal.length} dari ${total} file gagal diunduh.`,
          { id: toastId, description: `${gagal.join(", ")}. Coba muat ulang halaman atau unduh satu per satu.` },
        );
      }
    } catch (e) {
      toast.error("Gagal mengunduh file", { id: toastId, description: (e as Error).message });
    } finally {
      setProses(false);
    }
  };

  const kotak = (file: PermintaanFile, kelas?: string) =>
    aktif ? (
      <Checkbox
        checked={pilihan.has(file.url)}
        onCheckedChange={(v) => toggle(file.url, v === true)}
        disabled={proses}
        aria-label={`Pilih ${file.name}`}
        className={kelas}
      />
    ) : null;

  return (
    <div className={cn("space-y-2", className)}>
      {aktif && (
        <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
            <Checkbox
              checked={semua}
              onCheckedChange={() => setPilihan(semua ? new Set() : new Set(files.map((f) => f.url)))}
              disabled={proses}
            />
            {terpilih.length > 0 ? `${terpilih.length} dari ${files.length} dipilih` : "Pilih semua"}
          </label>
          {terpilih.length > 0 && (
            <Button type="button" size="sm" variant="outline" onClick={unduh} disabled={proses}>
              {proses ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin" /> : <Download className="mr-2 h-3.5 w-3.5" />}
              Unduh {terpilih.length} file{terpilih.length > 1 && " (ZIP)"}
            </Button>
          )}
        </div>
      )}
      {children(kotak)}
    </div>
  );
}
