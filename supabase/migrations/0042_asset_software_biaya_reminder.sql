-- Asset Software lanjutan: biaya langganan, riwayat perpanjangan, dan catatan pengingat terkirim.
-- Jalankan SETELAH 0041_asset_software.sql di Supabase SQL Editor. Aman dijalankan ulang.

-- biaya        : Rupiah per periode tagihan untuk seluruh lisensi (bukan per pengguna); null = belum diisi.
-- siklus_bulan : panjang satu periode tagihan; null = sekali bayar (tidak dihitung ke biaya tahunan).
alter table public.software_aset
  add column if not exists biaya bigint check (biaya >= 0),
  add column if not exists siklus_bulan integer default 12 check (siklus_bulan in (1, 3, 6, 12));

create table if not exists public.software_aset_perpanjangan (
  id             uuid primary key default gen_random_uuid(),
  created_at     timestamptz not null default now(),
  aset_id        uuid not null references public.software_aset(id) on delete cascade,
  tanggal_bayar  date not null,
  tanggal_lama   date,
  tanggal_baru   date not null,
  biaya          bigint check (biaya >= 0),
  catatan        text,
  -- Nama disalin supaya riwayat tetap terbaca walau akunnya dihapus.
  oleh_nama      text
);

create index if not exists software_aset_perpanjangan_aset_idx
  on public.software_aset_perpanjangan (aset_id, tanggal_baru desc);

-- Pengingat yang sudah dikirim: satu kali per tahap (H-n) untuk tiap tanggal kadaluarsa,
-- jadi setelah diperpanjang hitungannya mulai dari awal. tahap -1 = sudah kadaluarsa.
create table if not exists public.software_aset_reminder (
  aset_id             uuid not null references public.software_aset(id) on delete cascade,
  tanggal_kadaluarsa  date not null,
  tahap               integer not null,
  created_at          timestamptz not null default now(),
  primary key (aset_id, tanggal_kadaluarsa, tahap)
);

-- Semua akses lewat API admin (service role); tabel tidak dibuka untuk client.
alter table public.software_aset_perpanjangan enable row level security;
alter table public.software_aset_reminder enable row level security;

-- Catat perpanjangan dan majukan tanggal kadaluarsa dalam satu transaksi.
create or replace function public.perpanjang_software_aset(
  p_aset_id uuid,
  p_tanggal_baru date,
  p_tanggal_bayar date,
  p_biaya bigint,
  p_catatan text,
  p_oleh_nama text
) returns void
language plpgsql
set search_path = public
as $$
declare
  v_aset public.software_aset;
begin
  select * into v_aset from public.software_aset where id = p_aset_id for update;
  if not found then
    raise exception 'Aset tidak ditemukan';
  end if;
  if v_aset.selamanya then
    raise exception 'Lisensi selamanya tidak perlu diperpanjang';
  end if;
  if p_tanggal_baru <= v_aset.tanggal_kadaluarsa then
    raise exception 'Tanggal baru harus setelah tanggal kadaluarsa sekarang';
  end if;
  if p_tanggal_baru < v_aset.tanggal_mulai then
    raise exception 'Tanggal baru tidak boleh sebelum tanggal mulai';
  end if;

  insert into public.software_aset_perpanjangan
    (aset_id, tanggal_bayar, tanggal_lama, tanggal_baru, biaya, catatan, oleh_nama)
  values
    (p_aset_id, p_tanggal_bayar, v_aset.tanggal_kadaluarsa, p_tanggal_baru, p_biaya, p_catatan, p_oleh_nama);

  update public.software_aset
     set tanggal_kadaluarsa = p_tanggal_baru,
         biaya = coalesce(p_biaya, biaya),
         aktif = true
   where id = p_aset_id;
end;
$$;

revoke execute on function public.perpanjang_software_aset(uuid, date, date, bigint, text, text)
  from public, anon, authenticated;
grant execute on function public.perpanjang_software_aset(uuid, date, date, bigint, text, text)
  to service_role;

notify pgrst, 'reload schema';
