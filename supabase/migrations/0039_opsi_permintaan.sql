-- Opsi dropdown form permintaan desain (Jenis Proyek & Departemen), dikelola admin
-- di halaman Konfigurasi Sistem. Jalankan di Supabase SQL Editor. Aman dijalankan ulang.
--
-- nilai  : teks yang disimpan di public.permintaan (project / departemen); tidak diubah setelah dibuat.
-- label  : teks yang tampil di dropdown; boleh diubah admin.
-- urutan : urutan tampil di dropdown (diatur manual oleh admin).
-- aktif  : false = disembunyikan dari dropdown (opsi tidak dihapus agar permintaan lama tetap terbaca).
-- "Lainnya" untuk jenis proyek tidak disimpan di sini: selalu ditambahkan aplikasi di paling bawah.

create table if not exists public.opsi_permintaan (
  id         uuid primary key default gen_random_uuid(),
  kategori   text not null check (kategori in ('jenis_proyek', 'departemen')),
  nilai      text not null,
  label      text not null,
  urutan     integer not null default 0,
  aktif      boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (kategori, nilai)
);

create index if not exists opsi_permintaan_kategori_idx on public.opsi_permintaan (kategori, urutan);

-- Semua user login boleh membaca; perubahan hanya lewat API admin (service role).
alter table public.opsi_permintaan enable row level security;
drop policy if exists "opsi_permintaan authenticated read" on public.opsi_permintaan;
create policy "opsi_permintaan authenticated read" on public.opsi_permintaan
  for select to authenticated using (true);

create or replace function public.set_opsi_permintaan_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists opsi_permintaan_updated_at on public.opsi_permintaan;
create trigger opsi_permintaan_updated_at before update on public.opsi_permintaan
  for each row execute function public.set_opsi_permintaan_updated_at();

-- Data awal: daftar yang sebelumnya tertulis di kode.
insert into public.opsi_permintaan (kategori, nilai, label, urutan) values
  ('jenis_proyek', 'Cetak', 'Cetak (desain + proses cetak sampai BAST)', 10),
  ('jenis_proyek', 'Design Banner', 'Design Banner', 20),
  ('jenis_proyek', 'Design Brosur', 'Design Brosur', 30),
  ('jenis_proyek', 'Design Buku', 'Design Buku', 40),
  ('jenis_proyek', 'Design Catalog', 'Design Catalog', 50),
  ('jenis_proyek', 'Design Compro', 'Design Compro', 60),
  ('jenis_proyek', 'Design File Presentasi', 'Design File Presentasi', 70),
  ('jenis_proyek', 'Design Flyer', 'Design Flyer', 80),
  ('jenis_proyek', 'Design Kartu Nama', 'Design Kartu Nama', 90),
  ('jenis_proyek', 'Design Kemasan', 'Design Kemasan', 100),
  ('jenis_proyek', 'Design Label', 'Design Label', 110),
  ('jenis_proyek', 'Design Mini Catalog', 'Design Mini Catalog', 120),
  ('jenis_proyek', 'Design Poster', 'Design Poster', 130),
  ('jenis_proyek', 'Design Seragam', 'Design Seragam', 140),
  ('jenis_proyek', 'Design Sertifikat', 'Design Sertifikat', 150),
  ('jenis_proyek', 'Design Stiker', 'Design Stiker', 160),
  ('jenis_proyek', 'Design Tagging', 'Design Tagging', 170),
  ('jenis_proyek', 'Design Template', 'Design Template', 180),
  ('jenis_proyek', 'Photo Editing', 'Photo Editing', 190),
  ('jenis_proyek', 'Photo Event', 'Photo Event', 200),
  ('jenis_proyek', 'Photo Instalasi', 'Photo Instalasi', 210),
  ('jenis_proyek', 'Photo Product', 'Photo Product', 220),
  ('jenis_proyek', 'Video Editing', 'Video Editing', 230),
  ('jenis_proyek', 'Video Event', 'Video Event', 240),
  ('jenis_proyek', 'Video Instalasi', 'Video Instalasi', 250),
  ('jenis_proyek', 'Video Product', 'Video Product', 260),

  ('departemen', 'General Affair', 'General Affair', 10),
  ('departemen', 'Marketing', 'Marketing', 20),
  ('departemen', 'Manufacture', 'Manufacture', 30),
  ('departemen', 'HR', 'HR', 40),
  ('departemen', 'HSE', 'HSE', 50),
  ('departemen', 'K3', 'K3', 60),
  ('departemen', 'IT', 'IT', 70),
  ('departemen', 'Finance', 'Finance', 80),
  ('departemen', 'SCM', 'SCM', 90),
  ('departemen', 'Logistik', 'Logistik', 100),
  ('departemen', 'Purchasing', 'Purchasing', 110),
  ('departemen', 'Warehouse', 'Warehouse', 120),
  ('departemen', 'Service', 'Service', 130),
  ('departemen', 'General Manager', 'General Manager', 140),
  ('departemen', 'Executive Manager', 'Executive Manager', 150),
  ('departemen', 'Boards of Director', 'Boards of Director', 160)
on conflict (kategori, nilai) do nothing;

notify pgrst, 'reload schema';
