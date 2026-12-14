-- Perbaiki salah ketik jenis proyek "Video Instlasi" -> "Video Instalasi"
-- di semua data yang menyimpannya. Jalankan di Supabase SQL Editor setelah
-- 0039_opsi_permintaan.sql. Aman dijalankan ulang (tidak ada yang berubah kalau sudah benar).

begin;

-- 1. Permintaan desain ---------------------------------------------------------
-- updated_at sengaja tidak diubah: ini perbaikan data, bukan edit oleh pengguna.
-- Trigger sinkron Daily Activity tetap jalan, jadi kolom project & remarks di
-- daily_activities yang terhubung ikut diperbarui. Trigger status/riwayat tidak
-- terpengaruh karena status tidak berubah.
alter table public.permintaan disable trigger permintaan_set_updated_at;

update public.permintaan
set project = 'Video Instalasi'
where project = 'Video Instlasi';

alter table public.permintaan enable trigger permintaan_set_updated_at;

-- 2. Daily Activity yang tidak terhubung ke permintaan (data lama/manual) -------
update public.daily_activities
set project = 'Video Instalasi'
where project = 'Video Instlasi';

-- 3. Timeline Desain & Evaluasi Designer (kalau ada yang memakai nama yang sama)
update public.timeline_desain
set type_of_project = 'Video Instalasi'
where type_of_project = 'Video Instlasi';

update public.evaluasi_designer
set project = 'Video Instalasi'
where project = 'Video Instlasi';

-- 4. Opsi dropdown (Konfigurasi Sistem) -----------------------------------------
do $$
begin
  if to_regclass('public.opsi_permintaan') is null then
    return;
  end if;

  if exists (
    select 1 from public.opsi_permintaan
    where kategori = 'jenis_proyek' and nilai = 'Video Instalasi'
  ) then
    -- Admin sudah menambah versi yang benar: pakai itu, buang yang salah ketik.
    update public.opsi_permintaan benar
    set aktif = benar.aktif or salah.aktif
    from public.opsi_permintaan salah
    where benar.kategori = 'jenis_proyek' and benar.nilai = 'Video Instalasi'
      and salah.kategori = 'jenis_proyek' and salah.nilai = 'Video Instlasi';

    delete from public.opsi_permintaan
    where kategori = 'jenis_proyek' and nilai = 'Video Instlasi';
  else
    update public.opsi_permintaan
    set nilai = 'Video Instalasi',
        -- Label hanya diganti kalau admin belum mengubahnya sendiri.
        label = case when label = 'Video Instlasi' then 'Video Instalasi' else label end
    where kategori = 'jenis_proyek' and nilai = 'Video Instlasi';
  end if;
end;
$$;

commit;

notify pgrst, 'reload schema';
