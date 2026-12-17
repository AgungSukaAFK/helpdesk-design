/* eslint-disable @next/next/no-img-element */
import { IKON_SOFTWARE, logoPerusahaan, singkatanPerusahaan } from "@/lib/asset-software";
import { cn } from "@/lib/utils";
import { AppWindow } from "lucide-react";

/**
 * Ikon aplikasi. Kotaknya selalu putih karena sebagian logo berwarna hitam.
 * Bila aset milik satu perusahaan, logonya tampil di pojok supaya lisensi
 * aplikasi yang sama (mis. Adobe GIS & GMI) mudah dibedakan.
 */
export function IkonSoftware({
  ikon,
  perusahaan = [],
  className,
}: {
  ikon: string | null;
  perusahaan?: string[];
  className?: string;
}) {
  const dikenal = IKON_SOFTWARE.some((i) => i.key === ikon);
  const logo = perusahaan.length === 1 ? logoPerusahaan(perusahaan[0]) : null;

  return (
    <span
      className={cn(
        "relative inline-flex size-10 shrink-0 items-center justify-center rounded-lg border bg-white p-1.5",
        className,
      )}
    >
      {dikenal ? (
        <img src={`/software/${ikon}.svg`} alt="" className="size-full object-contain" />
      ) : (
        <AppWindow className="size-full text-slate-400" />
      )}
      {logo && (
        <img
          src={logo}
          alt={singkatanPerusahaan(perusahaan[0])}
          className="absolute -bottom-1.5 -right-1.5 size-5 rounded-full border bg-white object-contain p-0.5"
        />
      )}
    </span>
  );
}
