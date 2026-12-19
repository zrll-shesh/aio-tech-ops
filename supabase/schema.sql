-- =====================================================================
-- AIO Tech Operations Hub
-- Skema database Supabase
--
-- Cara pakai:
--   1. Buka dashboard Supabase, pilih project, lalu menu SQL Editor
--   2. Klik New query, tempel seluruh isi file ini, lalu klik Run
--   3. File ini aman dijalankan ulang kapan saja
--
-- Cara login:
--   Semua anggota memakai satu akun tim di Supabase (bawaan tim@aiotech.id).
--   Buat akun itu di menu Authentication lalu Users dengan password tim.
--   Di web, anggota cukup mengetik nama lengkap atau panggilan dan password tim.
--   Orang pertama yang masuk otomatis tercatat sebagai admin.
--   Hanya email yang terdaftar di tabel team_accounts yang bisa membaca dan mengubah data.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Tabel
-- ---------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null default '',
  nickname text not null default '',
  email text not null default '',
  role text not null default 'operasional',
  position text not null default '',
  division text not null default 'Operasional',
  phone text not null default '',
  created_at timestamptz not null default now()
);

-- Penyesuaian jika versi lama skema ini pernah dijalankan
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
alter table public.profiles drop constraint if exists profiles_id_fkey;
alter table public.profiles alter column id set default gen_random_uuid();
alter table public.profiles add column if not exists nickname text not null default '';
alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'viewer' where role not in ('admin', 'operasional', 'viewer');
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'operasional', 'viewer'));

create table if not exists public.team_accounts (
  email text primary key
);

insert into public.team_accounts (email) values ('tim@aiotech.id') on conflict (email) do nothing;

create table if not exists public.meetings (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  date date not null default current_date,
  start_time text not null default '09:00',
  end_time text not null default '10:00',
  location text not null default '',
  type text not null default 'Internal',
  status text not null default 'final' check (status in ('draft', 'final')),
  facilitator_id uuid references public.profiles (id) on delete set null,
  note_taker_id uuid references public.profiles (id) on delete set null,
  attendees uuid[] not null default '{}',
  agenda text not null default '',
  discussion text not null default '',
  decisions text[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  date date not null default current_date,
  start_time text not null default '09:00',
  end_time text not null default '10:00',
  type text not null default 'meeting' check (type in ('meeting', 'kunjungan', 'instalasi', 'maintenance', 'deadline', 'lainnya')),
  location text not null default '',
  attendees uuid[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null default '',
  status text not null default 'todo' check (status in ('todo', 'doing', 'review', 'done')),
  priority text not null default 'sedang' check (priority in ('rendah', 'sedang', 'tinggi', 'urgent')),
  assignee_id uuid references public.profiles (id) on delete set null,
  due_date date,
  meeting_id uuid references public.meetings (id) on delete set null,
  completed_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_items (
  id uuid primary key default gen_random_uuid(),
  code text not null default '',
  name text not null,
  category text not null default 'Lainnya',
  quantity integer not null default 0 check (quantity >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  unit text not null default 'pcs',
  condition text not null default 'baik' check (condition in ('baik', 'perlu_cek', 'rusak')),
  location text not null default '',
  price bigint not null default 0,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.inventory_loans (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references public.inventory_items (id) on delete cascade,
  borrower_id uuid references public.profiles (id) on delete set null,
  quantity integer not null default 1 check (quantity > 0),
  purpose text not null default '',
  loan_date date not null default current_date,
  due_date date not null default (current_date + 7),
  returned_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text not null default 'Petani',
  contact_person text not null default '',
  phone text not null default '',
  email text not null default '',
  location text not null default '',
  commodity text not null default '',
  land_area double precision not null default 0,
  status text not null default 'aktif' check (status in ('aktif', 'prospek', 'nonaktif')),
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.trap_units (
  id uuid primary key default gen_random_uuid(),
  code text not null default '',
  name text not null,
  partner_id uuid references public.partners (id) on delete set null,
  location_name text not null default '',
  latitude double precision not null default -7.2756,
  longitude double precision not null default 112.7936,
  commodity text not null default 'Padi',
  status text not null default 'gudang' check (status in ('aktif', 'maintenance', 'offline', 'gudang')),
  battery integer not null default 100 check (battery between 0 and 100),
  firmware text not null default '',
  installed_at date,
  last_service_at date,
  next_service_at date,
  last_seen_at timestamptz,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.field_reports (
  id uuid primary key default gen_random_uuid(),
  unit_id uuid references public.trap_units (id) on delete cascade,
  officer_id uuid references public.profiles (id) on delete set null,
  visit_date date not null default current_date,
  type text not null default 'inspeksi',
  condition text not null default 'baik' check (condition in ('baik', 'tindak_lanjut', 'kritis')),
  checklist jsonb not null default '{"kamera":false,"panel_surya":false,"baterai":false,"lampu_uv":false,"koneksi":false,"kebersihan":false}'::jsonb,
  pest_count integer not null default 0 check (pest_count >= 0),
  dominant_pest text not null default '',
  notes text not null default '',
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'Lainnya',
  url text not null default '',
  file_ref text,
  file_name text,
  file_size bigint,
  file_type text,
  description text not null default '',
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  budget_source text not null default 'Kas operasional',
  proposer_id uuid references public.profiles (id) on delete set null,
  proposer_name text not null default '',
  item_name text not null,
  category text not null default 'Lainnya',
  spec text not null default '',
  quantity integer not null default 1 check (quantity > 0),
  unit text not null default 'unit',
  unit_price bigint not null default 0 check (unit_price >= 0),
  priority text not null default 'sedang' check (priority in ('tinggi', 'sedang', 'rendah')),
  reason text not null default '',
  ref_url text not null default '',
  status text not null default 'diajukan' check (status in ('diajukan', 'disetujui', 'ditolak', 'dibeli', 'diterima')),
  approver_note text not null default '',
  decided_by uuid references public.profiles (id) on delete set null,
  decided_at timestamptz,
  vendor text not null default '',
  actual_total bigint check (actual_total is null or actual_total >= 0),
  purchased_at date,
  received_at date,
  receipt_ref text,
  inventory_item_id uuid references public.inventory_items (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists purchases_status_idx on public.purchases (status);
create index if not exists purchases_source_idx on public.purchases (budget_source);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (action in ('create', 'update', 'delete')),
  entity text not null,
  entity_label text not null default '',
  message text not null default '',
  created_at timestamptz not null default now()
);

-- Penyesuaian kolom untuk versi lama skema
alter table public.trap_units add column if not exists last_seen_at timestamptz;
alter table public.field_reports add column if not exists photos text[] not null default '{}';
alter table public.field_reports drop constraint if exists field_reports_type_check;
alter table public.field_reports add constraint field_reports_type_check check (type in ('instalasi', 'maintenance', 'inspeksi', 'pencabutan', 'otomatis'));
alter table public.documents add column if not exists file_ref text;
alter table public.documents add column if not exists file_name text;
alter table public.documents add column if not exists file_size bigint;
alter table public.documents add column if not exists file_type text;
alter table public.documents alter column url set default '';

create index if not exists tasks_assignee_idx on public.tasks (assignee_id);
create index if not exists tasks_meeting_idx on public.tasks (meeting_id);
create index if not exists loans_item_idx on public.inventory_loans (item_id);
create index if not exists reports_unit_idx on public.field_reports (unit_id);
create index if not exists events_date_idx on public.events (date);
create index if not exists activity_created_idx on public.activity_log (created_at desc);

-- ---------------------------------------------------------------------
-- Akses: hanya akun tim yang terdaftar di team_accounts
-- ---------------------------------------------------------------------

create or replace function public.is_team()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.team_accounts
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

do $$
declare
  t text;
  pol record;
begin
  foreach t in array array['profiles', 'meetings', 'events', 'tasks', 'inventory_items', 'inventory_loans', 'partners', 'trap_units', 'field_reports', 'documents', 'purchases', 'activity_log', 'team_accounts']
  loop
    execute format('alter table public.%I enable row level security', t);
    for pol in select policyname from pg_policies where schemaname = 'public' and tablename = t
    loop
      execute format('drop policy if exists %I on public.%I', pol.policyname, t);
    end loop;
    if t <> 'team_accounts' then
      execute format('create policy %I on public.%I for all to authenticated using (public.is_team()) with check (public.is_team())', t || '_team', t);
    end if;
  end loop;
end
$$;

drop function if exists public.is_editor();
drop function if exists public.is_member();
drop function if exists public.my_role();

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on public.team_accounts from anon, authenticated;
revoke all on all tables in schema public from anon;
grant execute on function public.is_team() to authenticated;

-- ---------------------------------------------------------------------
-- Penyimpanan file: dokumen dan foto laporan lapangan
-- Bucket privat, hanya akun tim yang bisa mengunggah dan membuka file
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('aio-files', 'aio-files', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists aio_files_select on storage.objects;
create policy aio_files_select on storage.objects
  for select to authenticated
  using (bucket_id = 'aio-files' and public.is_team());

drop policy if exists aio_files_insert on storage.objects;
create policy aio_files_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'aio-files' and public.is_team());

drop policy if exists aio_files_update on storage.objects;
create policy aio_files_update on storage.objects
  for update to authenticated
  using (bucket_id = 'aio-files' and public.is_team())
  with check (bucket_id = 'aio-files' and public.is_team());

drop policy if exists aio_files_delete on storage.objects;
create policy aio_files_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'aio-files' and public.is_team());

-- ---------------------------------------------------------------------
-- Realtime, agar perubahan langsung muncul di layar anggota lain
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  foreach t in array array['profiles', 'meetings', 'events', 'tasks', 'inventory_items', 'inventory_loans', 'partners', 'trap_units', 'field_reports', 'documents', 'purchases', 'activity_log']
  loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception
      when duplicate_object then null;
      when undefined_object then null;
    end;
  end loop;
end
$$;

-- ---------------------------------------------------------------------
-- Data tetap: RAB Divisi Operation hasil Pertamuda 2026
-- Baris yang tidak disetujui founder tercatat sebagai ditolak. Aman dijalankan ulang:
-- baris yang sudah ada tidak diubah. Data ini tidak ikut terhapus oleh tombol Hapus data contoh.
-- ---------------------------------------------------------------------

insert into public.purchases (id, budget_source, proposer_name, item_name, category, spec, quantity, unit, unit_price, priority, reason, ref_url, status, approver_note, created_at) values
  ('e1000000-0000-4000-8000-000000000001', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Kabel Converter Type C to HDMI', 'Peralatan', 'Type-C to HDMI 4K 60Hz, Plug and Play', 1, 'unit', 50000, 'tinggi', 'Menghubungkan laptop tim ke TV atau proyektor saat presentasi internal maupun eksternal', 'https://shopee.co.id/list/Converter/HDMI', 'ditolak', 'Tidak disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000002', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Stop Kontak Kabel 4 Lubang', 'Peralatan', 'Kabel 1.5 meter, 4 lubang, saklar on/off SNI', 2, 'unit', 20000, 'tinggi', 'Menyediakan colokan listrik agar laptop peserta rapat tidak kehabisan daya saat meeting', 'https://shopee.co.id/STOP-KONTAK-KABEL-4-LUBANG-1.5-METER-i.5852835.15645185227', 'ditolak', 'Tidak disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000003', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Papan Tulis Whiteboard Gantung', 'Peralatan', 'Ukuran 60x90 cm, single face, frame aluminium', 1, 'unit', 80000, 'tinggi', 'Media visual untuk mencatat poin evaluasi, alur kerja, dan sesi brainstorming tim', 'https://shopee.co.id/New-Papan-Tulis-White-Board-Gantung-Ukuran-60X90-cm-i.441404418.11406396512', 'ditolak', 'Tidak disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000004', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Kartu Perdana dan Paket Data IoT', 'Software / Langganan', 'Kartu perdana by.U + kuota internet (estimasi pemakaian 3 bulan)', 3, 'bulan', 65000, 'tinggi', 'Koneksi jaringan internet untuk operasional perangkat IoT (item pindahan dari anggaran Marketing)', 'https://pidaw-webfront.cx.byu.id/web/product-selection', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000005', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Pengemasan dan Label Pengiriman Produk Lite', 'Perlengkapan habis pakai', 'Kardus packing, pelindung papan lem, kartu panduan scan barcode, bubble wrap, lakban logo, dan kertas thermal resi (isi 100 paket)', 2, 'paket', 250000, 'tinggi', 'Kebutuhan pengemasan dan pelabelan pengiriman untuk 200 unit Produk Lite (item pindahan dari anggaran Marketing)', '', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000006', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Spidol Whiteboard Non-Permanen', 'Perlengkapan habis pakai', 'Snowman BG-12 (warna hitam, biru, merah)', 3, 'paket', 8500, 'sedang', 'Digunakan saat sesi ideation, design thinking, dan pembagian tugas cepat antar divisi', 'https://shopee.co.id/search?keyword=sticky%20notes', 'ditolak', 'Tidak disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000007', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Printer Thermal Bluetooth Resi', 'Peralatan', 'Ukuran 80mm / A6, USB + Bluetooth, tanpa tinta', 1, 'unit', 450000, 'tinggi', 'Mencetak label resi pengiriman produk (kertas thermal pada item no. 5) dengan cepat dan rapi', 'http://shopee.co.id/list/Printer/Thermal', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000008', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Jasa Pendirian PT dan Virtual Office Surabaya (1 Tahun)', 'Jasa', 'Paket Akta Notaris, SK Kemenkum, NPWP Badan, NIB, dan Sewa Virtual Office Surabaya 1 tahun', 1, 'paket', 5500000, 'tinggi', 'Legalitas badan hukum resmi untuk kerja sama B2B dengan kelompok tani/BUMDes sekaligus alamat domisili komersial resmi karena belum ada kantor fisik', 'https://www.npcoffice.com/virtual-office-surabaya/', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000009', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Setoran Awal Pembukaan Rekening Bisnis PT', 'Transportasi', 'Pembukaan rekening giro / tabungan bisnis non-perorangan atas nama PT (Mandiri / BNI / BCA)', 1, 'paket', 1000000, 'tinggi', 'Rekening resmi perusahaan untuk menampung dana hibah/inkubasi dan transaksi sewa atau pembelian unit AIO PestGuard', 'https://izin.co.id/blog/cara-buka-rekening-bisnis-pt-baru/', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-00000000000a', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Pendaftaran HKI Merek Dagang (AIO PestGuard)', 'Jasa', 'Pendaftaran 1 kelas merek dan logo di DJKI Kemenkum (tarif khusus UMK memakai NIB PT)', 1, 'paket', 500000, 'tinggi', 'Kelengkapan legalisasi dokumen pembukaan rekening PT, MoU demplot kelompok tani, dan kontrak sewa perangkat IoT', '', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-00000000000b', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Stempel Perusahaan dan Materai Administrasi', 'Perlengkapan habis pakai', 'Stempel flash logo PT (1 pcs) + Materai 10.000 (10 lembar)', 1, 'paket', 150000, 'tinggi', 'Kelengkapan legalisasi dokumen pembukaan rekening PT, MoU demplot kelompok tani, dan kontrak sewa perangkat IoT', '', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-00000000000c', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Modem WiFi Portable / MiFi 4G All Operator', 'Peralatan', 'Router MiFi 4G LTE, baterai tahan lama, support hingga 10 perangkat', 1, 'unit', 550000, 'tinggi', 'Koneksi internet portabel saat tim turun ke lahan pertanian untuk deployment perangkat IoT, kalibrasi kamera AI, dan demo aplikasi', '', 'ditolak', 'Tidak disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-00000000000d', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Timbangan Digital Paket', 'Peralatan', 'Kapasitas maksimal 30 sampai 50 kg, layar LCD digital, akurasi 1 sampai 5 gram', 1, 'unit', 150000, 'sedang', 'Mengukur berat pengiriman paket Produk Lite (papan lem perangkap hama dan panduan scan barcode) secara akurat sebelum masuk ekspedisi', 'https://shopee.co.id/list/Timbangan/Digital', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-00000000000e', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Biaya Ekspedisi Pengiriman Produk Lite', 'Jasa', 'Ongkos kirim distribusi tahap awal (estimasi 50 paket reguler)', 50, 'paket', 15000, 'tinggi', 'Distribusi sampel dan pesanan awal Produk Lite ke mitra kelompok tani serta penguji lapangan', '', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-00000000000f', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Rak Penyimpanan dan Kontainer Stok Operasional', 'Peralatan', 'Rak besi susun 4 sampai 5 tingkat + 3 box kontainer plastik tertutup ukuran besar', 1, 'paket', 450000, 'sedang', 'Penyimpanan rapi dan aman dari debu/lembap untuk stok kemasan Produk Lite serta komponen cadangan IoT sebelum punya kantor', '', 'disetujui', 'Disetujui founder', '2026-12-10T21:00:00+07:00'),
  ('e1000000-0000-4000-8000-000000000010', 'Pertamuda 2026', 'Nazril Ravi Pratama', 'Langganan Jira Software Standard', 'Software / Langganan', 'Paket Standard untuk 5 user (estimasi 3 bulan, 250GB storage, sprint dan task tracking)', 3, 'bulan', 650000, 'sedang', 'Manajemen proyek lintas divisi (tech, hardware IoT, dan operation) saat skala pengembangan produk meningkat', 'https://www.atlassian.com/software/jira/pricing', 'ditolak', 'Tidak disetujui founder', '2026-12-10T21:00:00+07:00')
on conflict (id) do nothing;

-- Selesai. Langkah berikutnya: buat akun tim di Authentication lalu Users, centang Auto Confirm User.
