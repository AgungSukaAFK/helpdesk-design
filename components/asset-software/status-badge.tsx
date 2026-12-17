import { Badge } from "@/components/ui/badge";
import type { StatusAset } from "@/lib/asset-software";
import { cn } from "@/lib/utils";

const WARNA: Record<StatusAset, string> = {
  aktif: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  selamanya: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  segera: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  kadaluarsa: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300",
  belum_diisi: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  nonaktif: "bg-muted text-muted-foreground",
};

export function StatusBadge({ status, label }: { status: StatusAset; label: string }) {
  return (
    <Badge variant="outline" className={cn("whitespace-nowrap border-transparent", WARNA[status])}>
      {label}
    </Badge>
  );
}
