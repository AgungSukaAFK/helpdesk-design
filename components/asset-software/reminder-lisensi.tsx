"use client";

import { IkonSoftware } from "@/components/asset-software/ikon-software";
import { StatusBadge } from "@/components/asset-software/status-badge";
import { Button } from "@/components/ui/button";
import { asetPerluDiingatkan, type AsetSoftware } from "@/lib/asset-software";
import { formatDateDisplay, getTodayDate } from "@/lib/utils";
import { BellRing } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

/** Kartu dashboard admin: lisensi yang kadaluarsa / masuk masa reminder. Tidak tampil bila tidak ada. */
export function ReminderLisensi() {
  const [aset, setAset] = useState<AsetSoftware[]>([]);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    let aktif = true;
    fetch("/api/asset-software")
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (aktif) setAset(json.data);
      })
      .catch(() => aktif && setGagal(true));
    return () => {
      aktif = false;
    };
  }, []);

  if (gagal) {
    return (
      <p className="col-span-12 text-xs text-muted-foreground">
        Pengingat lisensi software gagal dimuat. Cek langsung di{" "}
        <Link href="/asset-software" className="text-primary underline-offset-4 hover:underline">
          Asset Software
        </Link>
        .
      </p>
    );
  }

  const daftar = asetPerluDiingatkan(aset, getTodayDate());
  if (daftar.length === 0) return null;

  return (
    <section className="col-span-12 rounded-xl border border-amber-500/40 bg-card p-4 text-card-foreground shadow-xs sm:px-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold sm:text-base">
          <BellRing className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
          {daftar.length} lisensi software perlu diperpanjang
        </h2>
        <Button variant="outline" size="sm" asChild>
          <Link href="/asset-software">Kelola</Link>
        </Button>
      </div>
      <ul className="grid gap-x-6 gap-y-3 lg:grid-cols-2">
        {daftar.map(({ aset: a, status, label }) => (
          <li key={a.id} className="flex items-center gap-3">
            <IkonSoftware ikon={a.ikon} perusahaan={a.perusahaan} className="size-9" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium">{a.nama}</p>
              <p className="text-xs text-muted-foreground">
                {status === "kadaluarsa" ? "Berakhir" : "Berlaku sampai"} {formatDateDisplay(a.tanggal_kadaluarsa!)}
              </p>
            </div>
            <StatusBadge status={status} label={label} />
          </li>
        ))}
      </ul>
    </section>
  );
}
