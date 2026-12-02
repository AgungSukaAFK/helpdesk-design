-- Urutan manual Program Kerja (drag & drop baris di dalam satu quartal).
-- Urutan ini juga dipakai saat export Excel & PPTX.
-- Jalankan di Supabase SQL Editor setelah 0036_timeline_post_topic.sql. Aman dijalankan ulang.

alter table public.program_kerja add column if not exists sort_order integer;

-- Isi urutan awal untuk data lama: per tahun + quartal, mengikuti urutan input (created_at)
with ranked as (
  select id,
         row_number() over (partition by year, quartal order by created_at, id) - 1 as rn
  from public.program_kerja
)
update public.program_kerja p
set sort_order = ranked.rn
from ranked
where p.id = ranked.id and p.sort_order is null;

create index if not exists program_kerja_order_idx
  on public.program_kerja (year, quartal, sort_order);

-- Pindah urutan saja tidak dihitung sebagai "diubah", agar sorting
-- "Terakhir diubah" tidak teracak setiap kali baris di-drag.
create or replace function public.set_program_kerja_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'sort_order' - 'updated_at') = (to_jsonb(old) - 'sort_order' - 'updated_at') then
    new.updated_at = old.updated_at;
  else
    new.updated_at = now();
  end if;
  return new;
end;
$$;

-- Notifikasi reload schema ke PostgREST
notify pgrst, 'reload schema';
