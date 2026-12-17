-- Asset Software: lisensi aplikasi milik perusahaan beserta daftar penggunanya.
-- Dikelola admin di halaman Asset Software. Jalankan di Supabase SQL Editor. Aman dijalankan ulang.
--
-- perusahaan     : satu aset bisa dipakai beberapa perusahaan; nilainya sama dengan
--                  user_profiles.perusahaan (lihat PERUSAHAAN_OPTIONS di lib/profile-options.ts).
-- ikon           : kunci ikon di lib/asset-software.ts (berkas public/software/<ikon>.svg).
-- jumlah_lisensi : jumlah seat; null = belum diketahui / tidak dibatasi.
-- selamanya      : lisensi tanpa batas waktu. tanggal_kadaluarsa null & selamanya false = belum diisi.
-- reminder_hari  : mulai H-berapa pengingat muncul di dashboard (1-90).
-- aktif          : false = sudah tidak dipakai, pengingatnya berhenti.

create table if not exists public.software_aset (
  id                  uuid primary key default gen_random_uuid(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  nama                text not null,
  ikon                text,
  perusahaan          text[] not null check (cardinality(perusahaan) > 0),
  jumlah_lisensi      integer check (jumlah_lisensi > 0),
  akun                text,
  tanggal_mulai       date,
  tanggal_kadaluarsa  date,
  selamanya           boolean not null default false,
  reminder_hari       integer not null default 30 check (reminder_hari between 1 and 90),
  catatan             text,
  aktif               boolean not null default true,
  created_by          uuid references public.user_profiles(id) on delete set null,
  check (not (selamanya and tanggal_kadaluarsa is not null)),
  check (tanggal_kadaluarsa >= tanggal_mulai)
);

drop trigger if exists software_aset_set_updated_at on public.software_aset;
create trigger software_aset_set_updated_at
  before update on public.software_aset
  for each row execute function public.set_updated_at();

-- Pengguna bisa dari akun aplikasi (user_id) atau diketik manual bila tidak punya akun.
-- nama/email/dll. disalin supaya daftar tetap terbaca walau akunnya dihapus.
create table if not exists public.software_aset_pengguna (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  aset_id     uuid not null references public.software_aset(id) on delete cascade,
  user_id     uuid references public.user_profiles(id) on delete set null,
  nama        text not null,
  email       text,
  departemen  text,
  perusahaan  text,
  unique (aset_id, user_id)
);

-- Semua akses lewat API admin (service role); tabel tidak dibuka untuk client.
alter table public.software_aset enable row level security;
alter table public.software_aset_pengguna enable row level security;

-- Data awal (hanya saat tabel masih kosong). Tanggal kadaluarsa sengaja kosong: diisi admin.
insert into public.software_aset (nama, ikon, perusahaan)
select * from (values
  ('Adobe Creative Cloud GIS', 'adobe-creative-cloud', array['PT. Global Inti Sejati']),
  ('Adobe Creative Cloud GMI', 'adobe-creative-cloud', array['PT. Garuda Mart Indonesia']),
  ('Canva', 'canva', array['PT. Garuda Mart Indonesia', 'PT. Global Inti Sejati']),
  ('CapCut', 'capcut', array['PT. Garuda Mart Indonesia', 'PT. Global Inti Sejati'])
) as v(nama, ikon, perusahaan)
where not exists (select 1 from public.software_aset);

notify pgrst, 'reload schema';
