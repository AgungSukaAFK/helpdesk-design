// Asset Software: lisensi yang dipegang user tertentu, untuk User Management. Admin saja.
import { NextRequest, NextResponse } from "next/server";
import { getAuthorizedContext } from "@/lib/supabase/authorization";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f-]{36}$/i;

/**
 * GET ?user=<id>&user=<id> — cocok lewat akun, atau lewat email untuk pengguna
 * yang dulu diisi manual sebelum punya akun.
 */
export async function GET(request: NextRequest) {
  const ctx = await getAuthorizedContext(["admin"]);
  if (!ctx.client) return ctx.response;

  const ids = request.nextUrl.searchParams.getAll("user").filter((id) => UUID.test(id));
  if (ids.length === 0) return NextResponse.json({ error: "User wajib diisi" }, { status: 400 });

  const { data: profil, error: errProfil } = await ctx.client
    .from("user_profiles")
    .select("email")
    .in("id", ids);
  if (errProfil) return NextResponse.json({ error: errProfil.message }, { status: 500 });
  const emails = profil.flatMap((p) => (p.email ? [p.email.toLowerCase()] : []));

  const cari = () =>
    ctx.client
      .from("software_aset_pengguna")
      .select(
        `id, nama,
         aset:software_aset!inner (id, nama, ikon, perusahaan, aktif, selamanya, tanggal_kadaluarsa, reminder_hari)`,
      );
  const [lewatAkun, lewatEmail] = await Promise.all([
    cari().in("user_id", ids),
    cari().is("user_id", null).in("email", emails),
  ]);
  const error = lewatAkun.error || lewatEmail.error;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ data: [...lewatAkun.data!, ...lewatEmail.data!] });
}
