"use client";

import { Content } from "@/components/content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { EditLanjutanDialog } from "@/components/edit-lanjutan-dialog";
import { createClient } from "@/lib/supabase/client";
import { getCurrentProfile, getCurrentUser } from "@/lib/supabase/current-user";
import {
  allowedActions,
  canEditPermintaan,
  hitungWaktuPengerjaan,
  isAdminIT,
  isPengajuanRevisi,
  normalizeStatus,
  STATUS_LIST,
  STATUS_META,
  type PermintaanStatus,
  type Role,
  type WorkflowAction,
} from "@/lib/permintaan-workflow";
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Hand,
  History,
  Loader2,
  MessageSquare,
  Paperclip,
  Pencil,
  RotateCcw,
  Send,
  Star,
  Trash2,
  UploadCloud,
  User,
  ShieldCheck,
  RefreshCw,
  Quote,
  Hourglass,
  AlertTriangle,
  Pause,
  Play,
  SlidersHorizontal,
  Timer,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { FileDropArea, FileDropzone } from "@/components/file-drop";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { PilihUnduh } from "@/components/pilih-unduh";
import { downloadFile, unggahFiles } from "@/lib/permintaan-files";
import { DokumenTerkait } from "@/components/dokumen-desain/dokumen-terkait";
import { BastTerkait } from "@/components/bast/bast-terkait";
import { CetakDialogs, CetakStepper, CetakTracker, type CetakDialogKind } from "@/components/permintaan-cetak";
import { isProyekCetak, tahapBerikutnya, type DataCetak } from "@/lib/permintaan-cetak";

// --- TIPE DATA ---

interface FileItem {
  name: string;
  url: string;
}

interface UserProfile {
  id: string;
  name: string;
  email?: string;
  role: string;
  departemen?: string | null;
}

interface KomentarItem {
  id: number;
  created_at: string;
  message: string;
  user_id: string;
  user_name?: string;
  sender_role?: string;
}

interface RiwayatItem {
  id: string;
  created_at: string;
  status_from: string | null;
  status_to: string;
  changed_by: string | null;
  changed_by_name: string | null;
  catatan: string | null;
}

interface PermintaanDetail {
  id: string;
  judul: string;
  deskripsi: string;
  project: string;
  status: string;
  due_date: string;
  created_at: string;
  updated_at?: string;
  requester: string;
  requester_data?: UserProfile;
  admin?: string | null;
  admin_data?: UserProfile;
  files?: FileItem[] | null;
  rating?: string | number | null;
  review?: string | null;
  departemen?: string;
  progress_at?: string | null;
  review_at?: string | null;
  revision_at?: string | null;
  revision_count?: number | null;
  done_at?: string | null;
  cetak?: DataCetak | null;
  riwayat?: RiwayatItem[];
}

// --- HELPER FORMAT ---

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

const fmtDate = (iso?: string | null, long = false) =>
  iso
    ? new Date(iso).toLocaleDateString("id-ID", {
        weekday: long ? "long" : undefined,
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : "-";

// Deadline lama hanya berisi tanggal (tersimpan 00:00 UTC), jadi jamnya tidak ditampilkan
const fmtDeadline = (iso?: string | null) => {
  if (!iso) return "-";
  const tanggal = fmtDate(iso, true);
  if (new Date(iso).toISOString().slice(11, 16) === "00:00") return tanggal;
  const jam = new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  return `${tanggal}, ${jam}`;
};

// Stopwatch: jam bisa lebih dari 24
const fmtStopwatch = (ms: number) => {
  const total = Math.floor(ms / 1000);
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};

const fmtDurasi = (ms: number) => {
  const totalMin = Math.floor(ms / 60_000);
  if (totalMin < 1) return "< 1 mnt";
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d) return `${d} hari${h ? ` ${h} jam` : ""}`;
  if (h) return `${h} jam${m ? ` ${m} mnt` : ""}`;
  return `${m} mnt`;
};

const PAUSE_REASONS = [
  "Ada pekerjaan lain yang lebih mendesak",
  "Menunggu bahan / info dari peminta",
  "Rapat / keperluan kantor",
  "Istirahat",
];

function StatusBadge({ status }: { status: string }) {
  const meta = STATUS_META[normalizeStatus(status)];
  return <Badge className={cn("font-medium", meta.badgeClass)}>{meta.label}</Badge>;
}

// Teks untuk entri riwayat (audit timeline)
function riwayatLabel(r: RiwayatItem, revisionNo: number) {
  if (!r.status_from && r.status_to === "TO DO") return "Permintaan dibuat";
  switch (r.status_to) {
    case "PROGRESS":
      if (r.status_from === "PENDING") return "Pengerjaan dilanjutkan";
      return r.status_from === "TO DO" || !r.status_from
        ? "Mulai dikerjakan"
        : "Kembali dikerjakan";
    case "REVIEW":
      return "Hasil dikirim untuk review";
    case "REVISION":
      return isPengajuanRevisi(r) ? `Revisi ke-${revisionNo} diajukan` : "Revisi dilanjutkan";
    case "PENDING":
      return "Pengerjaan ditunda";
    case "CETAK":
      return r.status_from === "REVIEW" ? "Desain disetujui, masuk tahapan cetak" : "Kembali ke tahapan cetak";
    case "DONE":
      return r.status_from === "CETAK" ? "BAST dikonfirmasi & selesai" : "Diterima & selesai";
    case "TO DO":
      return "Dikembalikan ke antrean";
    default:
      return `Status → ${r.status_to}`;
  }
}

export default function DetailPermintaanPage() {
  const params = useParams();
  const s = createClient();
  const id = params.id as string;

  // State Data Utama
  const [data, setData] = useState<PermintaanDetail | null>(null);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeleting, setIsDeleting] = useState<string | null>(null);

  // Dialog aksi alur kerja
  const [isRevisionOpen, setIsRevisionOpen] = useState(false);
  const [revisionNote, setRevisionNote] = useState("");
  const [isFinishOpen, setIsFinishOpen] = useState(false);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [isSubmitReviewOpen, setIsSubmitReviewOpen] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [isPauseOpen, setIsPauseOpen] = useState(false);
  const [pauseNote, setPauseNote] = useState("");

  // Override status oleh admin (konfirmasi)
  const [pendingStatus, setPendingStatus] = useState<string>("");

  const [isEditLanjutanOpen, setIsEditLanjutanOpen] = useState(false);
  const [cetakDialog, setCetakDialog] = useState<CetakDialogKind>(null);

  // State Diskusi
  const [komentar, setKomentar] = useState<KomentarItem[]>([]);
  const [pesanBaru, setPesanBaru] = useState("");
  const [loadingKomentar, setLoadingKomentar] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // State Upload
  const [isUploading, setIsUploading] = useState(false);

  // --- FETCH DATA ---

  const fetchAllData = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await getCurrentUser();

      if (user) {
        const myProfile = await getCurrentProfile();
        setCurrentUser(myProfile || null);
      }

      // Detail via API (bypass RLS, sekaligus riwayat status)
      const res = await fetch(`/api/permintaan?id=${id}`);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }
      const json = await res.json();
      if (!json.data) {
        throw new Error("Data permintaan tidak ditemukan");
      }

      setData({
        ...json.data,
        files: Array.isArray(json.data.files) ? json.data.files : [],
      });
    } catch (e: any) {
      toast.error("Gagal memuat data: " + e.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  const fetchKomentar = useCallback(async (reqId: string) => {
    setLoadingKomentar(true);
    const { data: chatData, error } = await s
      .from("komentar")
      .select(
        `
        id, created_at, message, user_id,
        user_profiles ( name, role )
      `,
      )
      .eq("permintaan_id", reqId)
      .order("created_at", { ascending: true });

    if (!error && chatData) {
      setKomentar(
        chatData.map((c: any) => ({
          id: c.id,
          created_at: c.created_at,
          message: c.message,
          user_id: c.user_id,
          user_name: c.user_profiles?.name || "Unknown",
          sender_role: c.user_profiles?.role || "user",
        })),
      );
      // Scroll hanya di dalam panel chat, bukan seluruh halaman
      setTimeout(() => {
        const el = chatScrollRef.current;
        if (el) el.scrollTop = el.scrollHeight;
      }, 100);
    }
    setLoadingKomentar(false);
  }, []);

  useEffect(() => {
    if (id) {
      fetchAllData();
      fetchKomentar(id);
    }
  }, [id, fetchAllData, fetchKomentar]);

  const handleRefreshData = async () => {
    const toastId = toast.loading("Menyegarkan data...");
    await Promise.all([fetchAllData(), fetchKomentar(id)]);
    toast.success("Data diperbarui", { id: toastId });
  };

  // --- AKSI ALUR KERJA (semua lewat server) ---

  const runAction = async (
    action: WorkflowAction | "ubah_spesifikasi",
    payload: Record<string, unknown> = {},
    successMessage: string,
  ) => {
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/permintaan/${id}/aksi`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...payload }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `HTTP ${res.status}`);
      toast.success(successMessage);
      await Promise.all([fetchAllData(), fetchKomentar(id)]);
      return true;
    } catch (e: any) {
      toast.error(e.message);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAmbil = () => runAction("ambil", {}, "Permintaan diambil. Selamat mengerjakan!");

  const handleKirimReview = async () => {
    const ok = await runAction(
      "kirim_review",
      { note: reviewNote },
      "Hasil dikirim. Menunggu review dari peminta.",
    );
    if (ok) {
      setIsSubmitReviewOpen(false);
      setReviewNote("");
    }
  };

  const handlePending = async () => {
    const ok = await runAction(
      "pending",
      { note: pauseNote },
      "Pengerjaan ditunda. Timer berhenti sementara.",
    );
    if (ok) {
      setIsPauseOpen(false);
      setPauseNote("");
    }
  };

  const handleLanjutkan = () =>
    runAction("lanjutkan", {}, "Pengerjaan dilanjutkan. Timer berjalan kembali.");

  const handleRequestRevision = async () => {
    if (!revisionNote.trim()) {
      toast.warning("Isi catatan revisi terlebih dahulu.");
      return;
    }
    const ok = await runAction(
      "revisi",
      { note: revisionNote },
      "Revisi dikirim ke desainer.",
    );
    if (ok) {
      setIsRevisionOpen(false);
      setRevisionNote("");
    }
  };

  const handleFinish = async () => {
    const isOwner = data?.requester === currentUser?.id;
    if (isOwner && rating === 0) {
      toast.warning("Berikan rating bintang terlebih dahulu.");
      return;
    }
    const ok = await runAction(
      "selesai",
      { rating: rating || undefined, review: reviewText },
      "Permintaan selesai. Terima kasih!",
    );
    if (ok) setIsFinishOpen(false);
  };

  const handleOverrideStatus = async () => {
    const target = pendingStatus;
    setPendingStatus("");
    await runAction(
      "ubah_status",
      { status: target },
      `Status diubah menjadi ${STATUS_META[normalizeStatus(target)].label}`,
    );
  };

  // --- FILE ---

  const handleDeleteFile = async (fileToDelete: FileItem) => {
    if (!data || !window.confirm(`Hapus file ${fileToDelete.name}?`)) return;

    setIsDeleting(fileToDelete.url);
    try {
      const updatedFiles = (data.files || []).filter(
        (f) => f.url !== fileToDelete.url,
      );
      const { error } = await s
        .from("permintaan")
        .update({ files: updatedFiles })
        .eq("id", id);
      if (error) throw error;

      toast.success("File dihapus.");
      setData((prev) => (prev ? { ...prev, files: updatedFiles } : null));
    } catch (e: any) {
      toast.error("Gagal hapus file: " + e.message);
    } finally {
      setIsDeleting(null);
    }
  };

  const handleUpload = async (files: File[]) => {
    if (files.length === 0 || !data) return;

    setIsUploading(true);
    const toastId = toast.loading(`Mengunggah ${files.length} file...`);

    const { berhasil, gagal } = await unggahFiles(s, files, id);
    const successfulUploads: FileItem[] = berhasil.map(({ name, url }) => ({ name, url }));

    if (successfulUploads.length > 0) {
      const newFilesList = [...(data.files || []), ...successfulUploads];
      const { error: dbError } = await s
        .from("permintaan")
        .update({ files: newFilesList })
        .eq("id", id);

      if (dbError) {
        toast.error("Gagal simpan ke database", { id: toastId });
      } else {
        if (gagal.length > 0) {
          toast.error(`${gagal.length} dari ${files.length} file gagal diunggah`, {
            id: toastId,
            description: gagal.join(", "),
          });
        } else {
          toast.success(`${files.length} file berhasil diunggah`, { id: toastId });
        }
        setData((prev) => (prev ? { ...prev, files: newFilesList } : null));
      }
    } else {
      toast.error("Gagal mengunggah", { id: toastId });
    }

    setIsUploading(false);
  };

  // --- DISKUSI ---

  const handleSendComment = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!pesanBaru.trim() || !currentUser) return;

    const tempMessage = pesanBaru;
    setPesanBaru("");

    const { error } = await s.from("komentar").insert({
      permintaan_id: id,
      user_id: currentUser.id,
      message: tempMessage,
    });

    if (error) {
      toast.error("Gagal kirim pesan");
      setPesanBaru(tempMessage);
    } else {
      await fetchKomentar(id);
    }
  };

  // --- RENDER ---

  if (loading) {
    return (
      <Content title="Memuat Data..." size="lg">
        <div className="flex h-40 items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      </Content>
    );
  }

  if (!data) return <Content title="404" description="Data tidak ditemukan." />;

  const role: Role =
    currentUser?.role === "admin" || currentUser?.role === "designer"
      ? (currentUser.role as Role)
      : "user";
  const actor = { id: currentUser?.id || "", role };
  const status = normalizeStatus(data.status);
  const actions = allowedActions(data, actor);
  const isOwner = !!currentUser && data.requester === currentUser.id;
  const isPic = !!currentUser && data.admin === currentUser.id;
  const canEdit = !!currentUser && canEditPermintaan(data, actor);
  const canUpload = role === "admin" || isPic || isOwner;
  const canDeleteFile = role === "admin" || isPic;
  const fileCount = data.files?.length || 0;
  const revisionCount = data.revision_count ?? 0;
  const proyekCetak = isProyekCetak(data.project);
  const nextTahapCetak = proyekCetak ? tahapBerikutnya(data.cetak) : null;
  const canActCetak =
    (nextTahapCetak?.key === "review_design" && actions.includes("setujui_cetak")) ||
    actions.includes("tahap_cetak") ||
    actions.includes("bast");

  const riwayat = data.riwayat || [];
  const revisions = riwayat.filter(isPengajuanRevisi);
  const lastEntry = riwayat[riwayat.length - 1];
  const pauseEntry = status === "PENDING" && lastEntry?.status_to === "PENDING" ? lastEntry : null;

  // Bandingkan per tanggal kalender: deadline hari ini belum dianggap lewat,
  // baru dianggap lewat mulai H+1 dari tanggal deadline.
  const deadlineDiffDays = (() => {
    if (status === "DONE" || !data.due_date) return null;
    const due = new Date(data.due_date);
    const today = new Date();
    const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate()).getTime();
    const todayDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    return Math.round((dueDay - todayDay) / 86_400_000);
  })();
  const isOverdue = deadlineDiffDays !== null && deadlineDiffDays < 0;
  const isDueToday = deadlineDiffDays === 0;

  return (
    <Content
      title="Detail Permintaan Desain"
      size="lg"
      cardAction={
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={handleRefreshData}
            title="Muat ulang data"
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          {canEdit && (
            <Button variant="outline" asChild>
              <Link href={`/permintaan-desain/${id}/edit`}>
                <Pencil className="mr-2 h-4 w-4" /> Edit
              </Link>
            </Button>
          )}
          {isAdminIT(currentUser) && (
            <Button variant="outline" onClick={() => setIsEditLanjutanOpen(true)}>
              <SlidersHorizontal className="mr-2 h-4 w-4" /> Edit Lanjutan
            </Button>
          )}
          <Button variant="outline" asChild>
            <Link href="/permintaan-desain">
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
            </Link>
          </Button>
        </div>
      }
    >
      {isAdminIT(currentUser) && (
        <EditLanjutanDialog
          open={isEditLanjutanOpen}
          onOpenChange={setIsEditLanjutanOpen}
          data={data}
          currentUserId={currentUser?.id || ""}
          onSuccess={() => {
            fetchAllData();
            fetchKomentar(id);
          }}
        />
      )}

      {proyekCetak && (
        <CetakDialogs
          open={cetakDialog}
          onOpenChange={setCetakDialog}
          permintaanId={id}
          status={status}
          cetak={data.cetak}
          isOwner={isOwner}
          isSubmitting={isSubmitting}
          runAction={runAction}
        />
      )}

      {/* Konfirmasi override status (admin) */}
      <AlertDialog
        open={!!pendingStatus}
        onOpenChange={(open) => !open && setPendingStatus("")}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Ubah status secara manual?</AlertDialogTitle>
            <AlertDialogDescription>
              Status akan diubah dari <b>{STATUS_META[status].label}</b> menjadi{" "}
              <b>{pendingStatus && STATUS_META[normalizeStatus(pendingStatus)].label}</b>{" "}
              tanpa melalui alur normal. Perubahan ini tercatat di audit timeline
              dan peminta akan diberi notifikasi.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleOverrideStatus}>
              Ya, Ubah Status
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog: Ajukan revisi */}
      <Dialog open={isRevisionOpen} onOpenChange={setIsRevisionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ajukan Revisi {revisionCount > 0 && `ke-${revisionCount + 1}`}</DialogTitle>
            <DialogDescription>
              Jelaskan bagian yang perlu diperbaiki. Desainer akan langsung
              mendapat notifikasi dan status berubah menjadi &quot;Sedang
              Direvisi&quot;.
              {status === "DONE" &&
                " Permintaan yang sudah selesai akan dibuka kembali dan rating sebelumnya dihapus."}
            </DialogDescription>
          </DialogHeader>
          <Label htmlFor="revision-note">Detail perbaikan</Label>
          <Textarea
            id="revision-note"
            placeholder="Contoh: Ubah warna font menjadi biru, logo diperbesar sedikit..."
            value={revisionNote}
            onChange={(e) => setRevisionNote(e.target.value)}
            rows={4}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsRevisionOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleRequestRevision} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Kirim Revisi
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Terima hasil & rating */}
      <Dialog open={isFinishOpen} onOpenChange={setIsFinishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Terima Hasil & Beri Rating</DialogTitle>
            <DialogDescription>
              Permintaan akan ditandai selesai. Jika nanti masih ada yang perlu
              diubah, Anda tetap bisa mengajukan revisi.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col items-center gap-4 py-2">
            <Label>Seberapa puas Anda dengan hasil desain ini?</Label>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRating(star)}
                  aria-label={`${star} bintang`}
                >
                  <Star
                    className={cn(
                      "h-8 w-8 transition-colors hover:scale-110",
                      star <= rating
                        ? "fill-yellow-400 text-yellow-400"
                        : "text-muted-foreground/40",
                    )}
                  />
                </button>
              ))}
            </div>
            <div className="w-full">
              <Label htmlFor="review-text">Ulasan / masukan (opsional)</Label>
              <Textarea
                id="review-text"
                placeholder="Tulis ulasan Anda..."
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                className="mt-2"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsFinishOpen(false)}>
              Batal
            </Button>
            <Button
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={handleFinish}
              disabled={isSubmitting}
            >
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Terima & Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Kirim untuk review (desainer) */}
      <Dialog open={isSubmitReviewOpen} onOpenChange={setIsSubmitReviewOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Kirim Hasil untuk Review</DialogTitle>
            <DialogDescription>
              Peminta akan diberi notifikasi untuk mengecek hasil, lalu memilih
              menerima atau mengajukan revisi.
            </DialogDescription>
          </DialogHeader>
          {fileCount === 0 && (
            <div className="flex gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-800 dark:text-amber-300">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
              Belum ada file lampiran. Pastikan hasil sudah diunggah atau
              tuliskan lokasi file di catatan.
            </div>
          )}
          <Label htmlFor="review-note">Catatan untuk peminta (opsional)</Label>
          <Textarea
            id="review-note"
            placeholder="Contoh: Sudah saya buat 2 alternatif warna, silakan dipilih."
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsSubmitReviewOpen(false)}>
              Batal
            </Button>
            <Button onClick={handleKirimReview} disabled={isSubmitting}>
              {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Kirim untuk Review
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog: Tunda pengerjaan (desainer) */}
      <Dialog open={isPauseOpen} onOpenChange={setIsPauseOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Pending — Tunda Pengerjaan</DialogTitle>
            <DialogDescription>
              Timer waktu aktual berhenti sampai Anda klik &quot;Lanjutkan&quot;.
              Peminta akan diberi notifikasi.
            </DialogDescription>
          </DialogHeader>
          <Label htmlFor="pause-note">Alasan (opsional)</Label>
          <div className="flex flex-wrap gap-1.5">
            {PAUSE_REASONS.map((reason) => (
              <Button
                key={reason}
                type="button"
                size="sm"
                variant={pauseNote === reason ? "secondary" : "outline"}
                className="h-7 text-xs"
                onClick={() => setPauseNote(reason)}
              >
                {reason}
              </Button>
            ))}
          </div>
          <Textarea
            id="pause-note"
            placeholder="Contoh: Ada permintaan urgent dari Direksi, dilanjutkan setelah makan siang."
            value={pauseNote}
            onChange={(e) => setPauseNote(e.target.value)}
            rows={3}
          />
          <DialogFooter>
            <Button variant="ghost" onClick={() => setIsPauseOpen(false)}>
              Batal
            </Button>
            <Button onClick={handlePending} disabled={isSubmitting}>
              {isSubmitting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Pause className="mr-2 h-4 w-4" />
              )}
              Pending
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <div className="space-y-6">
        {/* HEADER + STEPPER */}
        <div className="border rounded-lg p-5 bg-card shadow-sm space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between sm:items-start">
            <div className="min-w-0">
              <h2 className="text-2xl font-bold break-words">{data.judul}</h2>
              <div className="flex flex-wrap items-center gap-2 mt-2">
                <Badge variant="outline">{data.project}</Badge>
                {data.departemen && <Badge variant="secondary">{data.departemen}</Badge>}
                {revisionCount > 0 && (
                  <Badge
                    variant="outline"
                    className="border-rose-500/40 text-rose-700 dark:text-rose-400"
                  >
                    <RotateCcw className="mr-1 h-3 w-3" /> {revisionCount}× revisi
                  </Badge>
                )}
              </div>
            </div>
            <StatusBadge status={status} />
          </div>

          {proyekCetak ? (
            <CetakStepper
              status={status}
              cetak={data.cetak}
              waktu={{
                diajukan: data.created_at,
                dikerjakan: data.progress_at,
                review: data.review_at,
                revisi: data.revision_at,
                ditunda: pauseEntry?.created_at,
              }}
              revisionCount={revisionCount}
              bisaPindah={actions.includes("pindah_tahap_cetak")}
              onPindah={(tujuan) => setCetakDialog(`pindah:${tujuan}`)}
            />
          ) : (
            <WorkflowStepper status={status} data={data} />
          )}

          <WorkTimer status={status} riwayat={riwayat} />
        </div>

        {/* LANGKAH SELANJUTNYA */}
        <NextStepPanel
          status={status}
          data={data}
          role={role}
          isOwner={isOwner}
          isPic={isPic}
          actions={actions}
          fileCount={fileCount}
          isSubmitting={isSubmitting}
          canEdit={canEdit}
          pauseReason={pauseEntry?.catatan ?? null}
          onAmbil={handleAmbil}
          onKirimReview={() => setIsSubmitReviewOpen(true)}
          onPending={() => setIsPauseOpen(true)}
          onLanjutkan={handleLanjutkan}
          onRevisi={() => setIsRevisionOpen(true)}
          onSelesai={() => setIsFinishOpen(true)}
          onCetak={setCetakDialog}
        />

        {proyekCetak && (
          <CetakTracker
            status={status}
            cetak={data.cetak}
            canAct={canActCetak}
            canEditSpesifikasi={actions.includes("ubah_spesifikasi")}
            canEditTahap={actions.includes("ubah_tahap_cetak")}
            onOpen={setCetakDialog}
          />
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          {/* KOLOM KIRI */}
          <div className="lg:col-span-2 space-y-6">
            {/* Catatan revisi terbaru */}
            {revisions.length > 0 &&
              (status === "REVISION" ||
                status === "REVIEW" ||
                pauseEntry?.status_from === "REVISION") && (
              <div className="border border-rose-500/30 rounded-lg p-5 bg-rose-500/5 space-y-3">
                <h3 className="font-semibold flex items-center gap-2 text-rose-700 dark:text-rose-400">
                  <RotateCcw className="h-4 w-4" /> Catatan Revisi Terbaru (ke-
                  {revisions.length})
                </h3>
                <p className="text-sm whitespace-pre-wrap">
                  {revisions[revisions.length - 1].catatan || "Tidak ada catatan."}
                </p>
                <p className="text-xs text-muted-foreground">
                  Diajukan {revisions[revisions.length - 1].changed_by_name ?? ""} ·{" "}
                  {fmtDateTime(revisions[revisions.length - 1].created_at)}
                </p>
              </div>
            )}

            {/* Rating jika selesai */}
            {status === "DONE" && data.rating && (
              <div className="bg-yellow-50 dark:bg-yellow-900/10 border border-yellow-200 dark:border-yellow-800 p-4 rounded-lg space-y-2">
                <div className="flex items-center gap-2">
                  <Star className="h-5 w-5 fill-yellow-400 text-yellow-400" />
                  <span className="font-bold text-lg">{data.rating} / 5</span>
                  <span className="text-muted-foreground text-sm ml-1">
                    • Penilaian peminta
                  </span>
                </div>
                {data.review ? (
                  <div className="flex gap-2 items-start">
                    <Quote className="h-4 w-4 text-muted-foreground rotate-180 shrink-0 mt-1" />
                    <p className="text-sm italic text-muted-foreground">{data.review}</p>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground italic">
                    Tidak ada ulasan tertulis.
                  </p>
                )}
              </div>
            )}

            {/* Deskripsi */}
            <div className="border rounded-lg p-5 bg-card shadow-sm space-y-3">
              <h3 className="font-semibold flex items-center gap-2">
                <FileText className="h-4 w-4" /> Deskripsi Kebutuhan
              </h3>
              <div className="text-sm p-4 bg-muted/30 rounded-md whitespace-pre-wrap leading-relaxed">
                {data.deskripsi || "-"}
              </div>
            </div>

            {/* Lampiran */}
            <FileDropArea
              onFiles={handleUpload}
              disabled={!canUpload || isUploading}
              paste={canUpload && !isUploading}
              label={isOwner && !isPic ? "Lepaskan untuk menambah referensi" : "Lepaskan untuk mengunggah hasil"}
              className="border rounded-lg p-5 bg-card shadow-sm space-y-3"
            >
              <div className="flex justify-between items-center gap-2">
                <h3 className="font-semibold flex items-center gap-2">
                  <Paperclip className="h-4 w-4" /> Lampiran & Hasil Desain
                  <span className="text-xs font-normal text-muted-foreground">
                    ({fileCount})
                  </span>
                </h3>
                {canUpload && (
                  <div>
                    <Input
                      type="file"
                      id="file-upload"
                      className="hidden"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = "";
                        void handleUpload(files);
                      }}
                      disabled={isUploading}
                    />
                    <Button variant="outline" size="sm" asChild disabled={isUploading}>
                      <label htmlFor="file-upload" className="cursor-pointer">
                        {isUploading ? (
                          <Loader2 className="h-3 w-3 animate-spin mr-2" />
                        ) : (
                          <UploadCloud className="h-3 w-3 mr-2" />
                        )}
                        {isOwner && !isPic ? "Tambah Referensi" : "Upload Hasil"}
                      </label>
                    </Button>
                  </div>
                )}
              </div>

              {fileCount > 0 ? (
                <PilihUnduh files={data.files!} namaZip={`Lampiran - ${data.judul}`}>
                  {(kotak) => (
                    <ul className="divide-y border rounded-md">
                      {data.files!.map((f, idx) => (
                        <li key={idx} className="flex items-center gap-3 px-3 py-2">
                          {kotak(f)}
                          <Paperclip className="h-4 w-4 shrink-0 text-muted-foreground" />
                          <span className="flex-1 min-w-0 truncate text-sm" title={f.name}>
                            {f.name}
                          </span>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => downloadFile(f)}
                            title="Unduh"
                          >
                            <Download className="h-4 w-4" />
                          </Button>
                          {canDeleteFile && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive hover:text-destructive"
                              onClick={() => handleDeleteFile(f)}
                              disabled={isDeleting === f.url}
                              title="Hapus"
                            >
                              {isDeleting === f.url ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                        </li>
                      ))}
                    </ul>
                  )}
                </PilihUnduh>
              ) : !canUpload ? (
                <div className="text-center p-6 border border-dashed rounded-md text-muted-foreground text-sm">
                  Belum ada file.
                </div>
              ) : null}

              {canUpload && (
                <FileDropzone
                  onFiles={handleUpload}
                  loading={isUploading}
                  paste={false}
                  className={fileCount > 0 ? "py-4" : undefined}
                  hint="Ctrl+V di halaman ini juga menempel gambar/screenshot"
                />
              )}
            </FileDropArea>

            {/* Dokumen Form Desain (pengesahan hasil) */}
            <DokumenTerkait
              permintaanId={data.id}
              bolehBuat={role === "admin" || (role === "designer" && isPic)}
            />

            {/* BAST (serah terima barang fisik) */}
            <BastTerkait
              permintaanId={data.id}
              bolehBuat={role === "admin" || (role === "designer" && isPic)}
            />

            {/* Diskusi */}
            <div className="border rounded-lg bg-card shadow-sm flex flex-col h-[500px]">
              <div className="p-4 border-b bg-muted/20 flex justify-between items-center">
                <h3 className="font-semibold flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" /> Diskusi
                </h3>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => fetchKomentar(id)}
                  title="Muat ulang chat"
                >
                  <RefreshCw className="h-3 w-3" />
                </Button>
              </div>
              <div
                ref={chatScrollRef}
                className="flex-1 overflow-y-auto p-4 space-y-4 bg-slate-50 dark:bg-slate-950/50"
              >
                {loadingKomentar && komentar.length === 0 ? (
                  <div className="flex justify-center py-4">
                    <Loader2 className="animate-spin text-muted-foreground" />
                  </div>
                ) : komentar.length === 0 ? (
                  <div className="text-center text-sm text-muted-foreground py-10 opacity-60">
                    Belum ada diskusi. Gunakan kolom di bawah untuk bertanya
                    atau memberi info tambahan.
                  </div>
                ) : (
                  komentar.map((k) => {
                    const isMe = k.user_id === currentUser?.id;
                    const isSystem = k.message.startsWith("[SYSTEM]");
                    if (isSystem) {
                      return (
                        <div key={k.id} className="flex justify-center">
                          <div className="max-w-[90%] rounded-full border bg-muted px-3 py-1 text-center text-xs text-muted-foreground">
                            {k.message.replace(/^\[SYSTEM\]\s*/, "")}
                            <span className="ml-2 opacity-70">
                              {fmtDateTime(k.created_at)}
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return (
                      <div
                        key={k.id}
                        className={cn("flex gap-3 max-w-[85%]", isMe && "ml-auto flex-row-reverse")}
                      >
                        <Avatar className="h-8 w-8">
                          <AvatarFallback
                            className={cn(
                              "text-xs",
                              isMe && "bg-primary text-primary-foreground",
                            )}
                          >
                            {k.user_name?.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div
                          className={cn(
                            "p-3 rounded-lg text-sm shadow-sm",
                            isMe
                              ? "bg-primary text-primary-foreground rounded-tr-none"
                              : "bg-white dark:bg-slate-800 border rounded-tl-none",
                          )}
                        >
                          <div className="flex items-center gap-2 mb-1 opacity-80 text-xs font-medium">
                            <span>{k.user_name}</span>
                            {(k.sender_role === "admin" || k.sender_role === "designer") && (
                              <Badge variant="secondary" className="h-4 px-1 text-[9px] uppercase">
                                {k.sender_role}
                              </Badge>
                            )}
                            <span className="font-normal text-[10px] opacity-70">
                              {fmtDateTime(k.created_at)}
                            </span>
                          </div>
                          <p className="whitespace-pre-wrap leading-relaxed">{k.message}</p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="p-4 border-t bg-card">
                <form onSubmit={handleSendComment} className="flex gap-2">
                  <Input
                    placeholder="Ketik pesan..."
                    value={pesanBaru}
                    onChange={(e) => setPesanBaru(e.target.value)}
                    className="flex-1"
                  />
                  <Button type="submit" size="icon" disabled={!pesanBaru.trim()}>
                    <Send className="h-4 w-4" />
                  </Button>
                </form>
              </div>
            </div>
          </div>

          {/* KOLOM KANAN */}
          <div className="space-y-6">
            {/* Info */}
            <div className="border rounded-lg p-5 bg-card shadow-sm space-y-4">
              <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
                Info Permintaan
              </h3>

              <InfoRow icon={Calendar} label="Deadline">
                <span
                  className={cn(
                    isOverdue && "text-destructive",
                    isDueToday && "text-amber-600 dark:text-amber-400"
                  )}
                >
                  {fmtDeadline(data.due_date)}
                </span>
                {isOverdue && (
                  <Badge variant="destructive" className="ml-2 h-5 px-1.5 text-[10px]">
                    Lewat deadline
                  </Badge>
                )}
                {isDueToday && (
                  <Badge className="ml-2 h-5 px-1.5 text-[10px] border-transparent bg-amber-500 text-white hover:bg-amber-500/80">
                    Deadline hari ini
                  </Badge>
                )}
              </InfoRow>

              <Separator />

              <InfoRow icon={User} label="Peminta">
                {data.requester_data?.name || "-"}
                {isOwner && <span className="text-xs text-muted-foreground"> (Anda)</span>}
                {data.requester_data?.email && (
                  <p className="text-xs font-normal text-muted-foreground">
                    {data.requester_data.email}
                  </p>
                )}
              </InfoRow>

              <InfoRow icon={ShieldCheck} label="Desainer (PIC)">
                {data.admin_data ? (
                  <>
                    {data.admin_data.name}
                    {isPic && <span className="text-xs text-muted-foreground"> (Anda)</span>}
                  </>
                ) : (
                  <span className="text-amber-600">Belum ada</span>
                )}
              </InfoRow>

              {actions.includes("ubah_status") && (
                <>
                  <Separator />
                  <div className="space-y-2">
                    <Label className="text-xs text-muted-foreground">
                      Override status (khusus admin)
                    </Label>
                    <Select
                      value={status}
                      onValueChange={(v) => v !== status && setPendingStatus(v)}
                      disabled={isSubmitting}
                    >
                      <SelectTrigger className="bg-background">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {STATUS_LIST.map((st) => (
                          <SelectItem key={st} value={st}>
                            {STATUS_META[st].label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <p className="text-[11px] text-muted-foreground">
                      Gunakan hanya jika alur normal tidak memungkinkan.
                    </p>
                  </div>
                </>
              )}
            </div>

            {/* Audit timeline */}
            <AuditTimeline data={data} riwayat={riwayat} />
          </div>
        </div>
      </div>
    </Content>
  );
}

// ===================== KOMPONEN PENDUKUNG =====================

function InfoRow({
  icon: Icon,
  label,
  children,
}: {
  icon: React.ElementType;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <Icon className="h-5 w-5 text-primary shrink-0" />
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="font-medium text-sm">{children}</div>
      </div>
    </div>
  );
}

type Step = { key: PermintaanStatus; title: string; at: (d: PermintaanDetail) => string | null | undefined };

const STEPS_DASAR: Step[] = [
  { key: "TO DO", title: "Diajukan", at: (d) => d.created_at },
  { key: "PROGRESS", title: "Dikerjakan", at: (d) => d.progress_at },
  { key: "REVIEW", title: "Review Peminta", at: (d) => d.review_at },
  { key: "DONE", title: "Selesai", at: (d) => d.done_at },
];

function WorkflowStepper({
  status,
  data,
}: {
  status: PermintaanStatus;
  data: PermintaanDetail;
}) {
  const STEPS = STEPS_DASAR;
  // REVISION & PENDING berada di tahap "Dikerjakan" (desainer memperbaiki / menunda)
  const currentIdx =
    status === "REVISION" || status === "PENDING"
      ? 1
      : STEPS.findIndex((st) => st.key === status);
  const revisionCount = data.revision_count ?? 0;
  const riwayat = data.riwayat || [];
  const pausedAt = status === "PENDING" ? riwayat[riwayat.length - 1]?.created_at : null;

  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEPS.map((step, idx) => {
        const done = idx < currentIdx || status === "DONE";
        const active = idx === currentIdx && status !== "DONE";
        const at = step.at(data);
        const isRevisionStep = idx === 1 && status === "REVISION";
        const isPausedStep = idx === 1 && status === "PENDING";
        return (
          <li key={step.key} className="flex flex-col items-center text-center gap-1.5">
            <div className="flex w-full items-center">
              <div className={cn("h-0.5 flex-1", idx === 0 ? "invisible" : done || active ? "bg-primary" : "bg-border")} />
              <div
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold",
                  done && "border-primary bg-primary text-primary-foreground",
                  active && !isRevisionStep && !isPausedStep && "border-primary text-primary ring-4 ring-primary/15",
                  isRevisionStep && "border-rose-500 text-rose-600 ring-4 ring-rose-500/15",
                  isPausedStep && "border-slate-500 text-slate-600 dark:text-slate-300 ring-4 ring-slate-500/15",
                  !done && !active && "border-border text-muted-foreground",
                )}
              >
                {done ? (
                  <Check className="h-4 w-4" />
                ) : isRevisionStep ? (
                  <RotateCcw className="h-4 w-4" />
                ) : isPausedStep ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  idx + 1
                )}
              </div>
              <div className={cn("h-0.5 flex-1", idx === STEPS.length - 1 ? "invisible" : done ? "bg-primary" : "bg-border")} />
            </div>
            <span className={cn("text-xs font-medium", !done && !active && "text-muted-foreground")}>
              {isPausedStep ? "Ditunda" : isRevisionStep ? `Revisi ke-${revisionCount}` : step.title}
            </span>
            <span className="text-[10px] text-muted-foreground leading-tight">
              {isPausedStep
                ? fmtDateTime(pausedAt)
                : isRevisionStep
                ? fmtDateTime(data.revision_at)
                : done || active
                  ? at
                    ? fmtDateTime(at)
                    : ""
                  : ""}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function NextStepPanel({
  status,
  data,
  role,
  isOwner,
  isPic,
  actions,
  fileCount,
  isSubmitting,
  canEdit,
  pauseReason,
  onAmbil,
  onKirimReview,
  onPending,
  onLanjutkan,
  onRevisi,
  onSelesai,
  onCetak,
}: {
  status: PermintaanStatus;
  data: PermintaanDetail;
  role: Role;
  isOwner: boolean;
  isPic: boolean;
  actions: WorkflowAction[];
  fileCount: number;
  isSubmitting: boolean;
  canEdit: boolean;
  pauseReason: string | null;
  onAmbil: () => void;
  onKirimReview: () => void;
  onPending: () => void;
  onLanjutkan: () => void;
  onRevisi: () => void;
  onSelesai: () => void;
  onCetak: (kind: CetakDialogKind) => void;
}) {
  const designerName = data.admin_data?.name || "Desainer";
  const proyekCetak = isProyekCetak(data.project);
  const requesterName = data.requester_data?.name || "Peminta";
  const isWorker = isPic || role === "admin";

  // Pesan yang menjelaskan "sekarang menunggu siapa & harus apa"
  let tone: "action" | "wait" | "done" = "wait";
  let title = "";
  let description = "";

  if (status === "TO DO") {
    if (actions.includes("ambil")) {
      tone = "action";
      title = "Permintaan ini belum ada yang mengerjakan";
      description = "Ambil permintaan untuk mulai mengerjakan. Peminta akan diberi notifikasi.";
    } else {
      title = "Menunggu desainer mengambil permintaan";
      description = isOwner
        ? "Selama belum dikerjakan, Anda masih bisa mengedit detail permintaan."
        : "Permintaan masih di antrean.";
    }
  } else if (status === "PROGRESS" || status === "REVISION") {
    const revisi = status === "REVISION";
    if (isWorker && actions.includes("kirim_review")) {
      tone = "action";
      title = revisi ? "Kerjakan revisi dari peminta" : "Sedang Anda kerjakan";
      description =
        "Upload file hasil di bagian Lampiran, lalu klik \"Kirim untuk Review\" agar peminta bisa mengecek. Ada keperluan lain? Klik \"Pending\" agar timer berhenti sementara.";
    } else {
      title = revisi
        ? `${designerName} sedang mengerjakan revisi`
        : `${designerName} sedang mengerjakan`;
      description = isOwner
        ? revisi
          ? "Anda akan diberi notifikasi saat hasil revisi dikirim. Jika ada tambahan, tulis di Diskusi."
          : "Anda akan diberi notifikasi saat hasil dikirim. Jika sudah ada hasil sementara dan perlu perbaikan, Anda bisa langsung mengajukan revisi."
        : "";
    }
  } else if (status === "PENDING") {
    if (isWorker && actions.includes("lanjutkan")) {
      tone = "action";
      title = "Pengerjaan sedang ditunda";
      description =
        "Timer waktu aktual berhenti selama ditunda. Klik \"Lanjutkan\" saat siap mengerjakan kembali.";
    } else {
      title = `${designerName} menunda sementara pengerjaan`;
      description = isOwner ? "Anda akan diberi notifikasi saat pengerjaan dilanjutkan." : "";
    }
  } else if (status === "REVIEW") {
    if (isOwner && proyekCetak) {
      tone = "action";
      title = "Review Design sebelum dicetak";
      description = `Cek file di bagian Lampiran${fileCount ? ` (${fileCount} file)` : ""} dengan teliti — setelah disetujui, desain langsung diproses ke percetakan. Ajukan revisi jika masih ada yang salah.`;
    } else if (isOwner) {
      tone = "action";
      title = "Hasil siap — giliran Anda mengecek";
      description = `Cek file di bagian Lampiran${fileCount ? ` (${fileCount} file)` : ""}. Terima jika sudah sesuai, atau ajukan revisi jika masih perlu perbaikan.`;
    } else {
      title = `Menunggu ${requesterName} mengecek hasil`;
      description = "Peminta akan menerima hasil atau mengajukan revisi.";
    }
  } else if (status === "CETAK") {
    const next = tahapBerikutnya(data.cetak);
    if (actions.includes("tahap_cetak") || actions.includes("bast")) {
      tone = "action";
      title = next ? `Tahap cetak berikutnya: ${next.label}` : "Tahapan cetak";
      description = next?.deskripsi ?? "";
    } else {
      title = next?.pelaku === "peminta"
        ? `Menunggu ${requesterName} konfirmasi serah terima (BAST)`
        : `Tim Design memproses cetak${next ? ` — ${next.label}` : ""}`;
      description = isOwner ? "Anda akan diberi notifikasi di setiap tahap cetak." : "";
    }
  } else {
    tone = "done";
    title = "Permintaan selesai";
    description = isOwner
      ? "Jika ternyata masih ada yang perlu diubah, Anda bisa mengajukan revisi untuk membuka kembali permintaan ini."
      : "Hasil sudah diterima oleh peminta.";
  }

  const Icon = tone === "done" ? CheckCircle2 : tone === "action" ? Hand : Hourglass;

  const showRevisi = actions.includes("revisi") && (isOwner || role === "admin");
  const showSelesai = actions.includes("selesai") && (isOwner || role === "admin");
  const showSetujuiCetak = actions.includes("setujui_cetak") && (isOwner || role === "admin");
  const nextCetak = status === "CETAK" ? tahapBerikutnya(data.cetak) : null;

  return (
    <div
      className={cn(
        "rounded-lg border p-5 flex flex-col md:flex-row md:items-center gap-4",
        tone === "action" && "border-primary/40 bg-primary/5",
        tone === "wait" && "bg-muted/40",
        tone === "done" && "border-emerald-500/40 bg-emerald-500/5",
      )}
    >
      <div className="flex gap-3 flex-1 min-w-0">
        <Icon
          className={cn(
            "h-5 w-5 shrink-0 mt-0.5",
            tone === "action" && "text-primary",
            tone === "wait" && "text-muted-foreground",
            tone === "done" && "text-emerald-600",
          )}
        />
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            Langkah selanjutnya
          </p>
          <h3 className="font-semibold">{title}</h3>
          {description && <p className="text-sm text-muted-foreground mt-0.5">{description}</p>}
          {status === "PENDING" && pauseReason && (
            <p className="mt-1.5 text-sm">
              <span className="text-muted-foreground">Alasan:</span> {pauseReason}
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2 md:justify-end">
        {actions.includes("ambil") && (
          <Button onClick={onAmbil} disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Ambil Permintaan
          </Button>
        )}
        {actions.includes("lanjutkan") && isWorker && (
          <Button onClick={onLanjutkan} disabled={isSubmitting}>
            {isSubmitting ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Play className="mr-2 h-4 w-4" />
            )}
            Lanjutkan
          </Button>
        )}
        {actions.includes("kirim_review") && isWorker && (
          <Button onClick={onKirimReview} disabled={isSubmitting}>
            <Send className="mr-2 h-4 w-4" /> Kirim untuk Review
          </Button>
        )}
        {actions.includes("pending") && isWorker && (
          <Button
            variant="outline"
            onClick={onPending}
            disabled={isSubmitting}
            title="Tunda sementara, timer waktu aktual berhenti"
          >
            <Pause className="mr-2 h-4 w-4" /> Pending
          </Button>
        )}
        {status === "TO DO" && isOwner && canEdit && (
          <Button variant="outline" asChild>
            <Link href={`/permintaan-desain/${data.id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" /> Edit Permintaan
            </Link>
          </Button>
        )}
        {showRevisi && (
          <Button variant="outline" onClick={onRevisi} disabled={isSubmitting}>
            <RotateCcw className="mr-2 h-4 w-4" /> Ajukan Revisi
          </Button>
        )}
        {showSelesai && (
          <Button
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={onSelesai}
            disabled={isSubmitting}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {isOwner ? "Terima Hasil" : "Tandai Selesai"}
          </Button>
        )}
        {showSetujuiCetak && (
          <Button
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => onCetak("review")}
            disabled={isSubmitting}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" /> Review & Setujui Cetak
          </Button>
        )}
        {nextCetak && actions.includes("tahap_cetak") && (
          <Button onClick={() => onCetak("tahap")} disabled={isSubmitting}>
            {nextCetak.tombol}
          </Button>
        )}
        {actions.includes("bast") && (
          <Button
            className="bg-emerald-600 hover:bg-emerald-700 text-white"
            onClick={() => onCetak("bast")}
            disabled={isSubmitting}
          >
            <CheckCircle2 className="mr-2 h-4 w-4" /> Konfirmasi BAST
          </Button>
        )}
      </div>
    </div>
  );
}

function AuditTimeline({
  data,
  riwayat,
}: {
  data: PermintaanDetail;
  riwayat: RiwayatItem[];
}) {
  // Data lama (sebelum riwayat dicatat): minimal tampilkan waktu dibuat
  const entries: RiwayatItem[] =
    riwayat.length > 0
      ? riwayat
      : [
          {
            id: "created",
            created_at: data.created_at,
            status_from: null,
            status_to: "TO DO",
            changed_by: data.requester,
            changed_by_name: data.requester_data?.name ?? null,
            catatan: null,
          },
        ];

  let revisionNo = 0;
  const rows = entries.map((r) => {
    if (isPengajuanRevisi(r)) revisionNo++;
    return { r, label: riwayatLabel(r, revisionNo) };
  });

  return (
    <div className="border rounded-lg p-5 bg-card shadow-sm space-y-4">
      <h3 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider flex items-center gap-2">
        <History className="h-4 w-4" /> Audit Timeline
      </h3>
      <ol className="relative space-y-4 border-l pl-5 ml-1.5">
        {rows.map(({ r, label }) => {
          const meta = STATUS_META[normalizeStatus(r.status_to)];
          return (
            <li key={r.id} className="relative">
              <span
                className={cn(
                  "absolute -left-[26px] top-1 h-3 w-3 rounded-full ring-4 ring-card",
                  !r.status_from && r.status_to === "TO DO" ? "bg-blue-600" : meta.dotClass,
                )}
              />
              <p className="text-sm font-medium leading-tight">{label}</p>
              <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                <Clock className="h-3 w-3" /> {fmtDateTime(r.created_at)}
                {r.changed_by_name && <> · {r.changed_by_name}</>}
              </p>
              {r.catatan && (
                <p className="mt-1.5 rounded-md bg-muted/60 px-2.5 py-1.5 text-xs whitespace-pre-wrap">
                  {r.catatan}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function WorkTimer({
  status,
  riwayat,
}: {
  status: PermintaanStatus;
  riwayat: RiwayatItem[];
}) {
  const [now, setNow] = useState(() => Date.now());

  // Detik ikut berjalan selama belum selesai (termasuk saat ditunda/review,
  // agar rincian waktu yang tidak dihitung juga ter-update).
  useEffect(() => {
    if (status === "DONE") return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [status]);

  const waktu = hitungWaktuPengerjaan(riwayat, now);

  const state =
    status === "DONE"
      ? { label: "Selesai", className: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10" }
      : waktu.berjalan
        ? { label: "Berjalan", className: "text-emerald-700 dark:text-emerald-400 bg-emerald-500/10" }
        : status === "PENDING"
          ? { label: "Dijeda · ditunda", className: "text-slate-700 dark:text-slate-300 bg-slate-500/15" }
          : status === "REVIEW"
            ? { label: "Dijeda · menunggu peminta", className: "text-purple-700 dark:text-purple-400 bg-purple-500/10" }
            : status === "CETAK"
            ? { label: "Dijeda · proses cetak", className: "text-cyan-700 dark:text-cyan-400 bg-cyan-500/10" }
            : { label: "Belum dimulai", className: "text-muted-foreground bg-muted" };

  const excluded = [
    { label: "Ditunda", ms: waktu.pendingMs, dotClass: STATUS_META.PENDING.dotClass },
    { label: "Menunggu peminta", ms: waktu.reviewMs, dotClass: STATUS_META.REVIEW.dotClass },
    { label: "Proses cetak", ms: waktu.cetakMs, dotClass: STATUS_META.CETAK.dotClass },
    { label: "Antre sebelum diambil", ms: waktu.antreMs, dotClass: STATUS_META["TO DO"].dotClass },
  ].filter((x) => x.ms >= 60_000);

  return (
    <div className="border-t pt-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
          <Timer className="h-3.5 w-3.5" /> Waktu aktual pengerjaan
        </p>
        <div className="flex items-center gap-3 mt-1">
          <span
            className={cn(
              "font-mono text-3xl font-semibold tabular-nums tracking-tight",
              !waktu.berjalan && "text-muted-foreground",
            )}
          >
            {fmtStopwatch(waktu.aktifMs)}
          </span>
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
              state.className,
            )}
          >
            {waktu.berjalan ? (
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
              </span>
            ) : status === "PENDING" || status === "REVIEW" || status === "CETAK" ? (
              <Pause className="h-3 w-3" />
            ) : null}
            {state.label}
          </span>
        </div>
        <p className="text-[11px] text-muted-foreground mt-1">
          Hanya dihitung saat {STATUS_META.PROGRESS.label.toLowerCase()} atau{" "}
          {STATUS_META.REVISION.label.toLowerCase()}.
          {!waktu.lengkap && riwayat.length > 0 && (
            <span className="text-amber-700 dark:text-amber-400">
              {" "}Riwayat status lama tidak lengkap, angka ini perkiraan.
            </span>
          )}
        </p>
      </div>

      {excluded.length > 0 && (
        <div className="text-xs sm:text-right space-y-1">
          <p className="text-muted-foreground">Tidak dihitung:</p>
          <ul className="flex flex-wrap gap-x-3 gap-y-1 sm:justify-end">
            {excluded.map((x) => (
              <li key={x.label} className="flex items-center gap-1.5">
                <span className={cn("h-2 w-2 rounded-full", x.dotClass)} />
                <span className="text-muted-foreground">{x.label}</span>
                <span className="font-medium tabular-nums">{fmtDurasi(x.ms)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
