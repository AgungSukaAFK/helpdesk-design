-- Samakan nama kolom departemen dengan yang dipakai aplikasi (departemenon).
-- Migrasi 0009 membuat kolom "division", sedangkan halaman Program Kerja menulis
-- "departemenon" — kalau kolomnya belum ada, semua insert/update dari halaman gagal.
-- Aman dijalankan ulang.

do $$
begin
  if not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'program_kerja' and column_name = 'departemenon'
  ) then
    if exists (
      select 1 from information_schema.columns
      where table_schema = 'public' and table_name = 'program_kerja' and column_name = 'division'
    ) then
      alter table public.program_kerja rename column division to departemenon;
    else
      alter table public.program_kerja
        add column departemenon text not null default 'Design & Multimedia';
    end if;
  end if;
end $$;

notify pgrst, 'reload schema';
