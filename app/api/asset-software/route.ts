// Asset Software: daftar & tambah lisensi aplikasi. Admin saja.
import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedContext } from "@/lib/supabase/authorization";
import { bacaIsianAset } from "@/lib/asset-software";

export const dynamic = "force-dynamic";

/** GET — semua aset beserta penggunanya. */
export async function GET() {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { data, error } = await ctx.client
    .from("software_aset")
    .select(
      `id, nama, ikon, perusahaan, jumlah_lisensi, akun, biaya, siklus_bulan, tanggal_mulai, tanggal_kadaluarsa,
       selamanya, reminder_hari, catatan, aktif,
       pengguna:software_aset_pengguna (id, user_id, nama, email, departemen, perusahaan)`,
    )
    .order("nama")
    .order("nama", { referencedTable: "software_aset_pengguna" });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data });
}

/** POST — tambah aset. */
export async function POST(request: NextRequest) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const isian = bacaIsianAset(await request.json().catch(() => null));
  if (!isian.data) return NextResponse.json({ error: isian.error }, { status: 400 });

  const { data, error } = await ctx.client
    .from("software_aset")
    .insert({ ...isian.data, created_by: ctx.user.id })
    .select("id")
    .single();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ data }, { status: 201 });
}
