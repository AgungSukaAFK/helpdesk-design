// Asset Software: daftar pengguna satu lisensi. Admin saja.
import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedContext } from "@/lib/supabase/authorization";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

const teks = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 200) : "");

/** POST { user_id } untuk akun aplikasi, atau { nama, email?, departemen? } untuk isian manual. */
export async function POST(request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const body = await request.json().catch(() => null);
  const userId = teks(body?.user_id) || null;

  let sumber = body;
  if (userId) {
    const { data: profil, error } = await ctx.client
      .from("user_profiles")
      .select("name, email, departemen, perusahaan")
      .eq("id", userId)
      .maybeSingle();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    if (!profil) return NextResponse.json({ error: "User tidak ditemukan" }, { status: 404 });
    sumber = { ...profil, nama: profil.name || profil.email };
  }

  const nama = teks(sumber?.nama);
  if (!nama) return NextResponse.json({ error: "Nama pengguna wajib diisi" }, { status: 400 });

  const { error } = await ctx.client.from("software_aset_pengguna").insert({
    aset_id: id,
    user_id: userId,
    nama,
    email: teks(sumber?.email).toLowerCase() || null,
    departemen: teks(sumber?.departemen) || null,
    perusahaan: teks(sumber?.perusahaan) || null,
  });

  if (error?.code === "23505") {
    return NextResponse.json({ error: `${nama} sudah ada di daftar pengguna` }, { status: 409 });
  }
  if (error?.code === "23503") return NextResponse.json({ error: "Aset tidak ditemukan" }, { status: 404 });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true }, { status: 201 });
}

/** DELETE ?pengguna=<id> — keluarkan satu pengguna dari daftar. */
export async function DELETE(request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const pengguna = request.nextUrl.searchParams.get("pengguna");
  if (!pengguna) return NextResponse.json({ error: "ID pengguna wajib diisi" }, { status: 400 });

  const { error } = await ctx.client
    .from("software_aset_pengguna")
    .delete()
    .eq("id", pengguna)
    .eq("aset_id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
