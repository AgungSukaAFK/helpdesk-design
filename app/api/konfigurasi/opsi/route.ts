// Kelola opsi dropdown permintaan desain (Jenis Proyek & Departemen). Admin saja.
// Opsi tidak pernah dihapus, hanya dinonaktifkan, dan `nilai` tidak diubah setelah dibuat
// karena teks itulah yang tersimpan di tabel permintaan.
import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedContext } from "@/lib/supabase/authorization";

export const dynamic = "force-dynamic";

const KATEGORI = ["jenis_proyek", "departemen"] as const;
type Kategori = (typeof KATEGORI)[number];

const isKategori = (v: unknown): v is Kategori =>
  typeof v === "string" && (KATEGORI as readonly string[]).includes(v);

const NILAI_TERLARANG = ["lainnya", "lainnya..."];

const bersihkan = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

/** GET ?kategori=jenis_proyek — semua opsi termasuk yang nonaktif, untuk halaman admin. */
export async function GET(request: NextRequest) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const kategori = request.nextUrl.searchParams.get("kategori");
  if (!isKategori(kategori)) {
    return NextResponse.json({ error: "Kategori tidak valid" }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("opsi_permintaan")
    .select("id, kategori, nilai, label, urutan, aktif")
    .eq("kategori", kategori)
    .order("urutan")
    .order("label");

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

/** POST { kategori, nama } — tambah opsi di urutan paling bawah. */
export async function POST(request: NextRequest) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const body = await request.json().catch(() => ({}));
  const kategori = body?.kategori;
  const nama = bersihkan(body?.nama);

  if (!isKategori(kategori)) {
    return NextResponse.json({ error: "Kategori tidak valid" }, { status: 400 });
  }
  if (!nama) return NextResponse.json({ error: "Nama opsi wajib diisi" }, { status: 400 });
  if (nama.length > 100) {
    return NextResponse.json({ error: "Nama opsi maksimal 100 karakter" }, { status: 400 });
  }
  if (kategori === "jenis_proyek" && NILAI_TERLARANG.includes(nama.toLowerCase())) {
    return NextResponse.json(
      { error: "\"Lainnya\" sudah otomatis tersedia di paling bawah" },
      { status: 400 },
    );
  }

  // Cegah duplikat beda huruf besar/kecil, mis. "design poster" vs "Design Poster".
  const { data: ada, error: errAda } = await ctx.client
    .from("opsi_permintaan")
    .select("nilai, aktif, urutan")
    .eq("kategori", kategori);
  if (errAda) return NextResponse.json({ error: errAda.message }, { status: 500 });

  const kembar = ada?.find((r) => r.nilai.toLowerCase() === nama.toLowerCase());
  if (kembar) {
    return NextResponse.json(
      {
        error: kembar.aktif
          ? `"${kembar.nilai}" sudah ada di daftar`
          : `"${kembar.nilai}" sudah ada tapi nonaktif. Aktifkan kembali dari daftar.`,
      },
      { status: 409 },
    );
  }

  const urutan = Math.max(0, ...(ada ?? []).map((r) => r.urutan)) + 10;
  const { data, error } = await ctx.client
    .from("opsi_permintaan")
    .insert({ kategori, nilai: nama, label: nama, urutan })
    .select("id, kategori, nilai, label, urutan, aktif")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data }, { status: 201 });
}

/**
 * PATCH, salah satu:
 *  { id, label?, aktif? }        — ubah nama tampilan / aktifkan / nonaktifkan
 *  { kategori, urutan: [id...] } — simpan urutan baru (seluruh daftar kategori itu)
 */
export async function PATCH(request: NextRequest) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const body = await request.json().catch(() => ({}));

  if (Array.isArray(body?.urutan)) {
    if (!isKategori(body.kategori)) {
      return NextResponse.json({ error: "Kategori tidak valid" }, { status: 400 });
    }
    const ids: unknown[] = body.urutan;
    if (!ids.every((v) => typeof v === "string")) {
      return NextResponse.json({ error: "Urutan tidak valid" }, { status: 400 });
    }
    const hasil = await Promise.all(
      (ids as string[]).map((id, i) =>
        ctx.client
          .from("opsi_permintaan")
          .update({ urutan: (i + 1) * 10 })
          .eq("id", id)
          .eq("kategori", body.kategori),
      ),
    );
    const gagal = hasil.find((r) => r.error);
    if (gagal?.error) return NextResponse.json({ error: gagal.error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return NextResponse.json({ error: "ID opsi wajib diisi" }, { status: 400 });

  const perubahan: { label?: string; aktif?: boolean } = {};
  if (body.label !== undefined) {
    const label = bersihkan(body.label);
    if (!label) return NextResponse.json({ error: "Nama tampilan wajib diisi" }, { status: 400 });
    if (label.length > 100) {
      return NextResponse.json({ error: "Nama tampilan maksimal 100 karakter" }, { status: 400 });
    }
    perubahan.label = label;
  }
  if (typeof body.aktif === "boolean") perubahan.aktif = body.aktif;
  if (Object.keys(perubahan).length === 0) {
    return NextResponse.json({ error: "Tidak ada perubahan" }, { status: 400 });
  }

  const { data, error } = await ctx.client
    .from("opsi_permintaan")
    .update(perubahan)
    .eq("id", id)
    .select("id, kategori, nilai, label, urutan, aktif")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Opsi tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ data });
}
