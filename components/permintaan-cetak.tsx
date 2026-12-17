"use client";

import { useState } from "react";
import {
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Loader2,
  Paperclip,
  Pause,
  Pencil,
  Printer,
  RotateCcw,
  SkipForward,
  Star,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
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
import { Textarea } from "@/components/ui/textarea";
import { FileDropzone } from "@/components/file-drop";
import { createClient } from "@/lib/supabase/client";
import { PilihUnduh } from "@/components/pilih-unduh";
import { downloadFile, unggahFiles } from "@/lib/permintaan-files";
import { cn } from "@/lib/utils";
import {
  CHECKLIST_REVIEW_DESIGN,
  LANGKAH_CETAK,
  META_TAHAP,
  TAHAP_CETAK,
  TUJUAN_PINDAH,
  labelPosisi,
  normalizeCetak,
  posisiCetak,
  ringkasPindah,
  ringkasSpesifikasi,
  tahapBerikutnya,
  type CatatanTahap,
  type DataCetak,
  type FileCetak,
  type MetaTahap,
  type PosisiCetak,
  type SpesifikasiCetak,
  type TahapCetak,
  type TujuanPindah,
} from "@/lib/permintaan-cetak";
import type { PermintaanStatus, WorkflowAction } from "@/lib/permintaan-workflow";

export type CetakDialogKind =
  | "review"
  | "tahap"
  | "bast"
  | "spesifikasi"
  | `pindah:${TujuanPindah}`
  | `edit:${TahapCetak}`
  | null;

type RunAction = (
  action: WorkflowAction | "ubah_spesifikasi",
  payload: Record<string, unknown>,
  successMessage: string,
) => Promise<boolean>;

const fmtDateTime = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "-";

// ===================== STEPPER =====================

/**
 * Stepper utama proyek cetak: Diajukan → Dikerjakan → Review Design → MR → PO → Cetak →
 * Diterima → BAST. PIC / admin bisa klik langkah mana pun untuk maju atau mundur.
 */
export function CetakStepper({
  status,
  cetak: raw,
  waktu,
  revisionCount,
  bisaPindah,
  onPindah,
}: {
  status: PermintaanStatus;
  cetak: unknown;
  /** Waktu masuk langkah di luar tahapan cetak. */
  waktu: { diajukan?: string | null; dikerjakan?: string | null; review?: string | null; revisi?: string | null; ditunda?: string | null };
  revisionCount: number;
  bisaPindah: boolean;
  onPindah: (tujuan: TujuanPindah) => void;
}) {
  const cetak = normalizeCetak(raw);
  const posisi = posisiCetak(status, cetak);
  const currentIdx = posisi === "selesai" ? LANGKAH_CETAK.length : LANGKAH_CETAK.findIndex((l) => l.key === posisi);

  const waktuLangkah = (key: PosisiCetak, idx: number): string | null | undefined => {
    if (key === "diajukan") return waktu.diajukan;
    if (key === "dikerjakan") return waktu.dikerjakan;
    const rec = cetak.tahap?.[key as TahapCetak];
    if (rec) return rec.at;
    if (idx !== currentIdx) return null;
    // Langkah aktif: waktu masuk = selesainya langkah sebelumnya
    if (key === "review_design") return waktu.review;
    return cetak.tahap?.[LANGKAH_CETAK[idx - 1]?.key as TahapCetak]?.at;
  };

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto -mx-1 px-1 pb-1">
        <ol className="grid grid-cols-8 gap-1 min-w-[640px]">
          {LANGKAH_CETAK.map((step, idx) => {
            const done = idx < currentIdx;
            const active = idx === currentIdx;
            const rec = cetak.tahap?.[step.key as TahapCetak];
            const lewat = done && !!rec?.dilewati;
            const isRevision = active && status === "REVISION";
            const isPaused = active && status === "PENDING";
            const bisaKlik =
              bisaPindah && !active && (TUJUAN_PINDAH as string[]).includes(step.key);
            const at = isRevision ? waktu.revisi : isPaused ? waktu.ditunda : waktuLangkah(step.key, idx);
            const pelaku = step.key in META_TAHAP ? META_TAHAP[step.key as TahapCetak].pelaku : null;

            const bulat = (
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition",
                  done && !lewat && "border-primary bg-primary text-primary-foreground",
                  lewat && "border-dashed border-primary/60 bg-primary/10 text-primary",
                  active && !isRevision && !isPaused && "border-primary text-primary ring-4 ring-primary/15",
                  isRevision && "border-rose-500 text-rose-600 ring-4 ring-rose-500/15",
                  isPaused && "border-slate-500 text-slate-600 dark:text-slate-300 ring-4 ring-slate-500/15",
                  !done && !active && "border-border text-muted-foreground",
                  bisaKlik && "group-hover:ring-4 group-hover:ring-primary/20 group-hover:border-primary",
                )}
              >
                {lewat ? (
                  <SkipForward className="h-3.5 w-3.5" />
                ) : done ? (
                  <Check className="h-4 w-4" />
                ) : isRevision ? (
                  <RotateCcw className="h-4 w-4" />
                ) : isPaused ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  idx + 1
                )}
              </div>
            );

            const isi = (
              <>
                <div className="flex w-full items-center">
                  <div className={cn("h-0.5 flex-1", idx === 0 ? "invisible" : done || active ? "bg-primary" : "bg-border")} />
                  {bulat}
                  <div
                    className={cn(
                      "h-0.5 flex-1",
                      idx === LANGKAH_CETAK.length - 1 ? "invisible" : done ? "bg-primary" : "bg-border",
                    )}
                  />
                </div>
                <span
                  className={cn(
                    "text-xs font-medium leading-tight",
                    !done && !active && "text-muted-foreground",
                    bisaKlik && "group-hover:text-primary group-hover:underline underline-offset-2",
                  )}
                >
                  {isPaused ? "Ditunda" : isRevision ? `Revisi ke-${revisionCount}` : step.label}
                </span>
                <span className="text-[10px] text-muted-foreground leading-tight">
                  {lewat ? "dilewati" : (done || active) && at ? fmtDateTime(at) : pelaku === "peminta" && !done ? "oleh peminta" : ""}
                </span>
              </>
            );

            return (
              <li key={step.key} className="flex flex-col items-center text-center">
                {bisaKlik ? (
                  <button
                    type="button"
                    onClick={() => onPindah(step.key as TujuanPindah)}
                    className="group flex w-full flex-col items-center gap-1.5 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
                    title={`${idx < currentIdx ? "Kembali" : "Lanjut"} ke ${labelPosisi(step.key)}`}
                  >
                    {isi}
                  </button>
                ) : (
                  <div className="flex w-full flex-col items-center gap-1.5">{isi}</div>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      {bisaPindah && (
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <ArrowLeftRight className="h-3 w-3" />
          Klik salah satu tahap untuk memindahkan proses, maju atau mundur.
        </p>
      )}
    </div>
  );
}

// ===================== TRACKER =====================

export function CetakTracker({
  status,
  cetak: raw,
  canAct,
  canEditSpesifikasi,
  canEditTahap,
  onOpen,
}: {
  status: PermintaanStatus;
  cetak: unknown;
  /** Aksi yang tersedia untuk tahap berikutnya bagi pengguna ini. */
  canAct: boolean;
  canEditSpesifikasi: boolean;
  /** PIC / admin boleh melengkapi data tahap tim Design yang sudah lewat. */
  canEditTahap: boolean;
  onOpen: (kind: CetakDialogKind) => void;
}) {
  const cetak = normalizeCetak(raw);
  const next = tahapBerikutnya(cetak);
  const aktif = status === "CETAK" || (status === "REVIEW" && next?.key === "review_design");
  const spek = cetak.spesifikasi ?? {};
  const adaSpek = !!ringkasSpesifikasi(spek);

  return (
    <div className="border rounded-lg p-5 bg-card shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-2">
        <h3 className="font-semibold flex items-center gap-2">
          <Printer className="h-4 w-4" /> Tahapan Cetak
        </h3>
        {canEditSpesifikasi && (
          <Button size="sm" variant="ghost" onClick={() => onOpen("spesifikasi")}>
            <Pencil className="mr-1.5 h-3.5 w-3.5" /> Spesifikasi
          </Button>
        )}
      </div>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-sm">
        {(
          [
            ["Jumlah", spek.jumlah],
            ["Ukuran", spek.ukuran],
            ["Bahan", spek.bahan],
            ["Finishing", spek.finishing],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="rounded-md bg-muted/40 px-3 py-2 min-w-0">
            <dt className="text-[11px] text-muted-foreground">{label}</dt>
            <dd className="font-medium truncate" title={value || undefined}>
              {value || "-"}
            </dd>
          </div>
        ))}
      </dl>
      {!adaSpek && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Spesifikasi cetak belum diisi. Lengkapi sebelum Review Design agar tidak salah cetak.
        </p>
      )}

      <ol className="relative space-y-4 border-l pl-6 ml-3">
        {TAHAP_CETAK.map((t, idx) => {
          const rec = cetak.tahap?.[t.key];
          const isNext = next?.key === t.key && aktif;
          const lewat = !!rec?.dilewati;
          return (
            <li key={t.key} className="relative">
              <span
                className={cn(
                  "absolute -left-[37px] top-0 flex h-6 w-6 items-center justify-center rounded-full border-2 bg-card text-[11px] font-semibold",
                  rec && !lewat && "border-cyan-600 bg-cyan-600 text-white",
                  lewat && "border-dashed border-cyan-600/60 bg-cyan-500/10 text-cyan-700 dark:text-cyan-400",
                  isNext && "border-cyan-600 text-cyan-700 dark:text-cyan-400 ring-4 ring-cyan-500/15",
                  !rec && !isNext && "border-border text-muted-foreground",
                )}
              >
                {lewat ? <SkipForward className="h-3 w-3" /> : rec ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className={cn("text-sm font-medium", !rec && !isNext && "text-muted-foreground")}>
                    {t.label}
                    <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                      oleh {t.pelaku === "peminta" ? "peminta" : "tim Design"}
                    </span>
                    {lewat && (
                      <span className="ml-2 rounded border border-dashed border-amber-500/50 px-1.5 py-px text-[10px] font-normal text-amber-700 dark:text-amber-400">
                        dilewati
                      </span>
                    )}
                  </p>
                  {!rec && <p className="text-xs text-muted-foreground">{t.deskripsi}</p>}
                </div>
                {rec && canEditTahap && t.pelaku === "pic" && (
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => onOpen(`edit:${t.key}`)}>
                    <Pencil className="mr-1.5 h-3.5 w-3.5" /> {lewat ? "Lengkapi" : "Ubah"}
                  </Button>
                )}
                {isNext && canAct && (
                  <Button
                    size="sm"
                    onClick={() =>
                      onOpen(t.key === "review_design" ? "review" : t.key === "bast" ? "bast" : "tahap")
                    }
                  >
                    {t.tombol}
                  </Button>
                )}
              </div>
              {rec && (
                <div className="mt-1 space-y-1 text-xs">
                  <p className="text-muted-foreground">
                    {fmtDateTime(rec.at)} · {lewat ? `dilewati oleh ${rec.by_name}` : rec.by_name}
                    {rec.diubah_at && ` · diubah ${fmtDateTime(rec.diubah_at)} oleh ${rec.diubah_oleh}`}
                  </p>
                  {rec.referensi && (
                    <p>
                      <span className="text-muted-foreground">{t.referensiLabel}:</span>{" "}
                      <span className="font-medium">{rec.referensi}</span>
                    </p>
                  )}
                  {rec.catatan && (
                    <p className="rounded-md bg-muted/60 px-2.5 py-1.5 whitespace-pre-wrap">{rec.catatan}</p>
                  )}
                  {rec.files && rec.files.length > 0 && (
                    <PilihUnduh files={rec.files} namaZip={`Lampiran ${t.label}`}>
                      {(kotak) => (
                        <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
                          {rec.files!.map((f, i) => (
                            <li key={i} className="flex items-center gap-1.5">
                              {kotak(f)}
                              <button
                                type="button"
                                onClick={() => downloadFile(f)}
                                className="inline-flex items-center gap-1 rounded border px-2 py-0.5 hover:bg-muted"
                                title="Unduh"
                              >
                                <Paperclip className="h-3 w-3" />
                                <span className="max-w-40 truncate">{f.name}</span>
                                <Download className="h-3 w-3 text-muted-foreground" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </PilihUnduh>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

// ===================== DIALOG =====================

export function CetakDialogs({
  open,
  onOpenChange,
  permintaanId,
  status,
  cetak: raw,
  isOwner,
  isSubmitting,
  runAction,
}: {
  open: CetakDialogKind;
  onOpenChange: (kind: CetakDialogKind) => void;
  permintaanId: string;
  status: PermintaanStatus;
  cetak: unknown;
  isOwner: boolean;
  isSubmitting: boolean;
  runAction: RunAction;
}) {
  const cetak = normalizeCetak(raw);
  const close = () => onOpenChange(null);
  // Remount isi dialog setiap dibuka agar isian lama tidak tertinggal
  const next = tahapBerikutnya(cetak);
  const key = `${open}-${next?.key}`;
  const tujuanPindah = open?.startsWith("pindah:") ? (open.slice(7) as TujuanPindah) : null;
  const tahapEdit = open?.startsWith("edit:") ? META_TAHAP[open.slice(5) as TahapCetak] : null;

  return (
    <Dialog open={!!open} onOpenChange={(o) => !o && close()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        {open === "review" && (
          <ReviewDesignForm key={key} cetak={cetak} isSubmitting={isSubmitting} runAction={runAction} onDone={close} />
        )}
        {open === "tahap" && next?.pelaku === "pic" && (
          <TahapForm
            key={key}
            permintaanId={permintaanId}
            tahap={next}
            awal={cetak.arsip?.[next.key]}
            isSubmitting={isSubmitting}
            runAction={runAction}
            onDone={close}
          />
        )}
        {tahapEdit && cetak.tahap?.[tahapEdit.key] && (
          <TahapForm
            key={key}
            permintaanId={permintaanId}
            tahap={tahapEdit}
            awal={cetak.tahap[tahapEdit.key]}
            edit
            isSubmitting={isSubmitting}
            runAction={runAction}
            onDone={close}
          />
        )}
        {tujuanPindah && (
          <PindahForm
            key={key}
            status={status}
            cetak={cetak}
            tujuan={tujuanPindah}
            isSubmitting={isSubmitting}
            runAction={runAction}
            onDone={close}
          />
        )}
        {open === "bast" && (
          <BastForm key={key} permintaanId={permintaanId} isOwner={isOwner} isSubmitting={isSubmitting} runAction={runAction} onDone={close} />
        )}
        {open === "spesifikasi" && (
          <SpesifikasiForm key={key} awal={cetak.spesifikasi} isSubmitting={isSubmitting} runAction={runAction} onDone={close} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SubmitButton({ loading, children, onClick }: { loading: boolean; children: React.ReactNode; onClick: () => void }) {
  return (
    <Button onClick={onClick} disabled={loading}>
      {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
      {children}
    </Button>
  );
}

function ReviewDesignForm({
  cetak,
  isSubmitting,
  runAction,
  onDone,
}: {
  cetak: DataCetak;
  isSubmitting: boolean;
  runAction: RunAction;
  onDone: () => void;
}) {
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const spek = ringkasSpesifikasi(cetak.spesifikasi);
  const lengkap = CHECKLIST_REVIEW_DESIGN.every((c) => checked.includes(c));

  const submit = async () => {
    if (!lengkap) {
      toast.warning("Centang semua poin pengecekan terlebih dahulu.");
      return;
    }
    const ok = await runAction(
      "setujui_cetak",
      { checklist: checked, note },
      "Desain disetujui. Tim Design akan memproses MR.",
    );
    if (ok) onDone();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5" /> Review Design Sebelum Cetak
        </DialogTitle>
        <DialogDescription>
          Setelah disetujui, file akan diproses ke percetakan dan tidak bisa diubah lagi
          tanpa biaya cetak ulang. Cek dengan teliti file di bagian Lampiran.
        </DialogDescription>
      </DialogHeader>
      {spek ? (
        <p className="rounded-md bg-muted/50 px-3 py-2 text-sm">{spek}</p>
      ) : (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-800 dark:text-amber-300">
          Spesifikasi cetak belum diisi. Tulis jumlah, ukuran & bahan di catatan bila perlu.
        </p>
      )}
      <div className="space-y-2.5">
        {CHECKLIST_REVIEW_DESIGN.map((c) => (
          <label key={c} className="flex items-start gap-2.5 text-sm cursor-pointer">
            <Checkbox
              checked={checked.includes(c)}
              onCheckedChange={(v) =>
                setChecked((prev) => (v ? [...prev, c] : prev.filter((x) => x !== c)))
              }
              className="mt-0.5"
            />
            {c}
          </label>
        ))}
      </div>
      <Label htmlFor="review-design-note">Catatan untuk tim Design (opsional)</Label>
      <Textarea
        id="review-design-note"
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="Contoh: Mohon dicetak sebelum tanggal 10."
      />
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton loading={isSubmitting} onClick={submit}>
          <CheckCircle2 className="mr-2 h-4 w-4" /> Setujui untuk Dicetak
        </SubmitButton>
      </DialogFooter>
    </>
  );
}

function useUploadCetak(permintaanId: string, awal: FileCetak[] = []) {
  const [files, setFiles] = useState<FileCetak[]>(awal);
  const [uploading, setUploading] = useState(false);

  const upload = async (list: File[]) => {
    if (list.length === 0) return;
    const s = createClient();
    setUploading(true);
    const toastId = toast.loading(`Mengunggah ${list.length} file...`);
    const { berhasil, gagal } = await unggahFiles(s, list, `${permintaanId}/cetak`);
    setFiles((prev) => [...prev, ...berhasil.map(({ name, url }) => ({ name, url }))]);
    if (gagal.length === 0) toast.success(`${list.length} file terunggah`, { id: toastId });
    else
      toast.error(`${gagal.length} dari ${list.length} file gagal diunggah`, {
        id: toastId,
        description: gagal.join(", "),
      });
    setUploading(false);
  };

  const remove = (idx: number) => setFiles((prev) => prev.filter((_, i) => i !== idx));
  return { files, uploading, upload, remove };
}

function FileList({ files, onRemove }: { files: FileCetak[]; onRemove: (idx: number) => void }) {
  if (files.length === 0) return null;
  return (
    <ul className="divide-y rounded-md border text-sm">
      {files.map((f, i) => (
        <li key={i} className="flex items-center gap-2 px-3 py-1.5">
          <Paperclip className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="flex-1 min-w-0 truncate">{f.name}</span>
          <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => onRemove(i)}>
            <Trash2 className="h-3.5 w-3.5 text-destructive" />
          </Button>
        </li>
      ))}
    </ul>
  );
}

function TahapForm({
  permintaanId,
  tahap,
  awal,
  edit = false,
  isSubmitting,
  runAction,
  onDone,
}: {
  permintaanId: string;
  tahap: MetaTahap;
  /** Isian awal: data tahap ini (mode edit) atau arsip saat tahap pernah dibatalkan. */
  awal?: CatatanTahap;
  /** Ubah / lengkapi tahap yang sudah lewat, bukan menyelesaikan tahap berikutnya. */
  edit?: boolean;
  isSubmitting: boolean;
  runAction: RunAction;
  onDone: () => void;
}) {
  const [referensi, setReferensi] = useState(awal?.referensi ?? "");
  const [note, setNote] = useState(awal?.catatan ?? "");
  const { files, uploading, upload, remove } = useUploadCetak(permintaanId, awal?.files ?? []);
  const dariArsip = !edit && !!awal;

  const submit = async () => {
    if (!edit && tahap.referensiWajib && !referensi.trim()) {
      toast.warning(`${tahap.referensiLabel} wajib diisi.`);
      return;
    }
    const ok = edit
      ? await runAction("ubah_tahap_cetak", { tahap: tahap.key, referensi, note, files }, `Data ${tahap.label} disimpan.`)
      : await runAction("tahap_cetak", { tahap: tahap.key, referensi, note, files }, `${tahap.label} dicatat.`);
    if (ok) onDone();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>{edit ? `${awal?.dilewati ? "Lengkapi" : "Ubah"} ${tahap.label}` : tahap.label}</DialogTitle>
        <DialogDescription>
          {edit
            ? "Perbarui data tahap ini. Posisi tahapan tidak berubah."
            : `${tahap.deskripsi} Peminta akan diberi notifikasi.`}
        </DialogDescription>
      </DialogHeader>
      {dariArsip && (
        <p className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-800 dark:text-cyan-300">
          Terisi dari data sebelumnya ({fmtDateTime(awal?.at)}). Periksa & ubah bila perlu.
        </p>
      )}
      {tahap.referensiLabel && (
        <div className="space-y-1.5">
          <Label htmlFor="cetak-ref">
            {tahap.referensiLabel}
            {(edit || !tahap.referensiWajib) && <span className="text-muted-foreground font-normal"> (opsional)</span>}
          </Label>
          <Input id="cetak-ref" value={referensi} onChange={(e) => setReferensi(e.target.value)} />
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="cetak-note">Catatan (opsional)</Label>
        <Textarea id="cetak-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>Lampiran (opsional)</Label>
        <FileDropzone
          onFiles={upload}
          loading={uploading}
          paste={false}
          hint={tahap.key === "diterima_tim" ? "contoh: foto hasil cetak" : "contoh: dokumen MR/PO"}
        />
        <FileList files={files} onRemove={remove} />
      </div>
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton loading={isSubmitting || uploading} onClick={submit}>
          {edit ? "Simpan" : tahap.tombol}
        </SubmitButton>
      </DialogFooter>
    </>
  );
}

function PindahForm({
  status,
  cetak,
  tujuan,
  isSubmitting,
  runAction,
  onDone,
}: {
  status: PermintaanStatus;
  cetak: DataCetak;
  tujuan: TujuanPindah;
  isSubmitting: boolean;
  runAction: RunAction;
  onDone: () => void;
}) {
  const [note, setNote] = useState("");
  const efek = ringkasPindah(status, cetak, tujuan);
  const label = labelPosisi(tujuan);
  const maju = efek.arah === "maju";
  const lewatiReview = efek.dilewati.some((t) => t.key === "review_design");

  const submit = async () => {
    const ok = await runAction(
      "pindah_tahap_cetak",
      { tujuan, note },
      `Tahapan dipindah ke ${label}.`,
    );
    if (ok) onDone();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2">
          {maju ? <SkipForward className="h-5 w-5" /> : <RotateCcw className="h-5 w-5" />}
          {maju ? "Lanjut" : "Kembali"} ke {label}?
        </DialogTitle>
        <DialogDescription>
          Dari <b>{labelPosisi(efek.dari)}</b> ke <b>{label}</b>. Peminta akan diberi notifikasi dan
          perpindahan dicatat di diskusi.
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-2 text-sm">
        {tujuan === "dikerjakan" && (
          <p className="rounded-md bg-muted/50 px-3 py-2">Status kembali ke <b>Sedang Dikerjakan</b>.</p>
        )}
        {tujuan === "review_design" && (
          <p className="rounded-md bg-muted/50 px-3 py-2">
            Peminta diminta mengecek & menyetujui desain lagi sebelum dicetak.
          </p>
        )}
        {efek.dilewati.length > 0 && (
          <div className="rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-amber-800 dark:text-amber-300">
            <p>
              Ditandai <b>dilewati</b>: {efek.dilewati.map((t) => t.label).join(", ")}.
            </p>
            <p className="text-xs mt-1">
              {lewatiReview && "Review Design oleh peminta ikut dilewati. "}
              Nomor MR / PO dan data lain bisa dilengkapi nanti lewat tombol “Lengkapi” di kartu Tahapan Cetak.
            </p>
          </div>
        )}
        {efek.dibatalkan.length > 0 && (
          <div className="rounded-md border px-3 py-2">
            <p>
              Dibuka ulang: {efek.dibatalkan.map((t) => t.label).join(", ")}.
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Data yang sudah diisi (nomor MR/PO, lampiran, catatan) tetap disimpan dan otomatis terisi
              lagi saat tahap tersebut dikerjakan ulang.
              {efek.dibatalkan.some((t) => t.key === "review_design") &&
                " Persetujuan Review Design peminta perlu diulang."}
            </p>
          </div>
        )}
      </div>

      <Label htmlFor="pindah-note">Catatan (opsional)</Label>
      <Textarea
        id="pindah-note"
        rows={3}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder={maju ? "Contoh: MR sudah diajukan via email, nomor menyusul." : "Contoh: PO dibatalkan, ganti vendor."}
      />
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton loading={isSubmitting} onClick={submit}>
          {maju ? "Lanjutkan" : "Kembalikan"} ke {label}
        </SubmitButton>
      </DialogFooter>
    </>
  );
}

function BastForm({
  permintaanId,
  isOwner,
  isSubmitting,
  runAction,
  onDone,
}: {
  permintaanId: string;
  isOwner: boolean;
  isSubmitting: boolean;
  runAction: RunAction;
  onDone: () => void;
}) {
  const [referensi, setReferensi] = useState("");
  const [rating, setRating] = useState(0);
  const [review, setReview] = useState("");
  const { files, uploading, upload, remove } = useUploadCetak(permintaanId);

  const submit = async () => {
    if (isOwner && rating === 0) {
      toast.warning("Berikan rating bintang terlebih dahulu.");
      return;
    }
    const ok = await runAction(
      "bast",
      { referensi, files, rating: rating || undefined, review },
      "Serah terima dikonfirmasi. Permintaan selesai!",
    );
    if (ok) onDone();
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle>Berita Acara Serah Terima (BAST)</DialogTitle>
        <DialogDescription>
          Konfirmasi bahwa hasil cetak sudah diterima sesuai jumlah & kondisi. Permintaan akan
          ditandai selesai.
        </DialogDescription>
      </DialogHeader>
      <div className="space-y-1.5">
        <Label htmlFor="bast-ref">
          Nomor BAST <span className="text-muted-foreground font-normal">(opsional)</span>
        </Label>
        <Input id="bast-ref" value={referensi} onChange={(e) => setReferensi(e.target.value)} />
      </div>
      <div className="space-y-1.5">
        <Label>Dokumen BAST bertanda tangan (opsional)</Label>
        <FileDropzone onFiles={upload} loading={uploading} paste={false} hint="PDF / foto BAST" />
        <FileList files={files} onRemove={remove} />
      </div>
      <div className="flex flex-col items-center gap-2 pt-2">
        <Label>Seberapa puas Anda dengan hasilnya?{!isOwner && " (opsional)"}</Label>
        <div className="flex gap-2">
          {[1, 2, 3, 4, 5].map((star) => (
            <button key={star} type="button" onClick={() => setRating(star)} aria-label={`${star} bintang`}>
              <Star
                className={cn(
                  "h-7 w-7 transition-colors hover:scale-110",
                  star <= rating ? "fill-yellow-400 text-yellow-400" : "text-muted-foreground/40",
                )}
              />
            </button>
          ))}
        </div>
      </div>
      <Textarea
        rows={2}
        value={review}
        onChange={(e) => setReview(e.target.value)}
        placeholder="Ulasan / masukan (opsional)"
      />
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <Button
          className="bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={submit}
          disabled={isSubmitting || uploading}
        >
          {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Konfirmasi BAST & Selesai
        </Button>
      </DialogFooter>
    </>
  );
}

export function SpesifikasiFields({
  value,
  onChange,
  disabled,
}: {
  value: SpesifikasiCetak;
  onChange: (v: SpesifikasiCetak) => void;
  disabled?: boolean;
}) {
  const fields: { key: keyof SpesifikasiCetak; label: string; placeholder: string }[] = [
    { key: "jumlah", label: "Jumlah", placeholder: "Contoh: 500 lembar" },
    { key: "ukuran", label: "Ukuran", placeholder: "Contoh: A4 / 9 x 5,5 cm" },
    { key: "bahan", label: "Bahan", placeholder: "Contoh: Art Paper 260 gsm" },
    { key: "finishing", label: "Finishing", placeholder: "Contoh: Laminasi doff, 2 sisi" },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {fields.map((f) => (
        <div key={f.key} className="flex flex-col gap-1.5">
          <Label htmlFor={`spek-${f.key}`}>{f.label}</Label>
          <Input
            id={`spek-${f.key}`}
            value={value[f.key] ?? ""}
            placeholder={f.placeholder}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, [f.key]: e.target.value })}
          />
        </div>
      ))}
    </div>
  );
}

function SpesifikasiForm({
  awal,
  isSubmitting,
  runAction,
  onDone,
}: {
  awal?: SpesifikasiCetak;
  isSubmitting: boolean;
  runAction: RunAction;
  onDone: () => void;
}) {
  const [value, setValue] = useState<SpesifikasiCetak>(awal ?? {});
  const submit = async () => {
    const ok = await runAction("ubah_spesifikasi", { spesifikasi: value }, "Spesifikasi cetak disimpan.");
    if (ok) onDone();
  };
  return (
    <>
      <DialogHeader>
        <DialogTitle>Spesifikasi Cetak</DialogTitle>
        <DialogDescription>Bisa diubah sampai Review Design disetujui.</DialogDescription>
      </DialogHeader>
      <SpesifikasiFields value={value} onChange={setValue} />
      <DialogFooter>
        <Button variant="ghost" onClick={onDone}>
          Batal
        </Button>
        <SubmitButton loading={isSubmitting} onClick={submit}>
          Simpan
        </SubmitButton>
      </DialogFooter>
    </>
  );
}
