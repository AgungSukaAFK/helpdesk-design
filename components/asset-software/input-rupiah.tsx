import { Input } from "@/components/ui/input";

/** Input Rupiah: tampil "1.500.000", nilainya angka (null = kosong). */
export function InputRupiah({
  value,
  onChange,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        {...props}
        inputMode="numeric"
        className="pl-9 tabular-nums"
        value={value === null ? "" : value.toLocaleString("id-ID")}
        onChange={(e) => {
          const angka = e.target.value.replace(/\D/g, "").slice(0, 12);
          onChange(angka ? Number(angka) : null);
        }}
      />
    </div>
  );
}
