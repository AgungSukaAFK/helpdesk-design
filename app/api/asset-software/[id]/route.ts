// Asset Software: ubah & hapus satu lisensi. Admin saja.
import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedContext } from "@/lib/supabase/authorization";
import { bacaIsianAset } from "@/lib/asset-software";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

/** PATCH — simpan seluruh isian form. */
export async function PATCH(request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const isian = bacaIsianAset(await request.json().catch(() => null));
  if (!isian.data) return NextResponse.json({ error: isian.error }, { status: 400 });

  const { data, error } = await ctx.client
    .from("software_aset")
    .update(isian.data)
    .eq("id", id)
    .select("id")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Aset tidak ditemukan" }, { status: 404 });
  return NextResponse.json({ data });
}

/** DELETE — hapus aset beserta daftar penggunanya. */
export async function DELETE(_request: NextRequest, { params }: Params) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const { id } = await params;
  const { error } = await ctx.client.from("software_aset").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
