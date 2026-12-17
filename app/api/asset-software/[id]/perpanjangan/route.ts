// Asset Software: riwayat & pencatatan perpanjangan satu lisensi. Admin saja.
import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedContext } from "@/lib/supabase/authorization";
import { biayaValid, tanggalValid } from "@/lib/asset-software";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** GET — riwayat perpanjangan, terbaru dulu. */
export async function GET(_request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const { data, error } = await ctx.client
    .from("software_aset_perpanjangan")
    .select("id, tanggal_bayar, tanggal_lama, tanggal_baru, biaya, catatan, oleh_nama")
    .eq("aset_id", id)
    .order("tanggal_baru", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

/** POST { tanggal_baru, tanggal_bayar, biaya?, catatan? } — catat & majukan tanggal kadaluarsa. */
export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const gagal = (error: string) => NextResponse.json({ error }, { status: 400 });

  if (!tanggalValid(body?.tanggal_baru)) return gagal("Tanggal kadaluarsa baru wajib diisi");
  if (!tanggalValid(body?.tanggal_bayar)) return gagal("Tanggal bayar wajib diisi");
  const biaya = body.biaya ?? null;
  if (biaya !== null && !biayaValid(biaya)) return gagal("Biaya tidak valid");
  const catatan = (typeof body.catatan === "string" && body.catatan.trim().slice(0, 500)) || null;

  const { data: profil } = await ctx.client
    .from("user_profiles")
    .select("name")
    .eq("id", ctx.user.id)
    .maybeSingle();

  const { error } = await ctx.client.rpc("perpanjang_software_aset", {
    p_aset_id: id,
    p_tanggal_baru: body.tanggal_baru,
    p_tanggal_bayar: body.tanggal_bayar,
    p_biaya: biaya,
    p_catatan: catatan,
    p_oleh_nama: profil?.name || ctx.user.email || null,
  });

  // P0001 = aturan di fungsi database (pesannya sudah siap tampil).
  if (error) return NextResponse.json({ error: error.message }, { status: error.code === "P0001" ? 400 : 500 });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** DELETE ?riwayat=<id> — hapus catatan yang salah; tanggal kadaluarsa aset tidak ikut berubah. */
export async function DELETE(request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const riwayat = request.nextUrl.searchParams.get("riwayat");
  if (!riwayat) return NextResponse.json({ error: "ID riwayat wajib diisi" }, { status: 400 });

  const { error } = await ctx.client
    .from("software_aset_perpanjangan")
    .delete()
    .eq("id", riwayat)
    .eq("aset_id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
