# AIO Tech Operations Hub

Web operasional untuk tim AIO Tech dan AIO PestGuard. Satu tempat untuk notulensi rapat, penjadwalan, papan tugas, inventaris dan peminjaman barang, pengadaan dan RAB, peta unit perangkap di lapangan, laporan kunjungan, data mitra, dokumen, analitik, dan log aktivitas.

Web ini punya dua mode:

1. **Mode Demo.** Aktif otomatis kalau Supabase belum dihubungkan. Semua fitur bisa dicoba dengan data contoh yang tersimpan di browser. Tombol Hapus data contoh di Dashboard atau Pengaturan memperlihatkan tampilan saat data contoh dikosongkan.
2. **Mode Supabase.** Aktif otomatis setelah environment variable diisi. Data tersimpan online dan sinkron realtime ke semua anggota tim.

## Cara login

Tidak ada daftar nama di halaman login. Anggota cukup mengetik:

| Kolom | Isi |
| --- | --- |
| Nama | Nama lengkap atau nama panggilan, contoh `Nazril Ravi Pratama`, `nazril`, atau `Naz` |
| Password | Password tim, bawaannya `naznaznaz123` |

Sistem mengenali nama dengan longgar: huruf besar dan kecil dianggap sama, spasi berlebih dan tanda baca diabaikan, nama depan atau satu kata dari nama lengkap juga diterima, dan salah ketik satu sampai dua huruf masih dikenali. Kalau ada dua anggota yang cocok, sistem meminta nama yang lebih lengkap.

Nama dan panggilan setiap anggota diatur admin di menu **Anggota Tim**. Di Mode Demo sudah ada contoh anggota, salah satunya `Nazril Ravi Pratama` dengan panggilan `Naz` sebagai admin.

## Fitur

| Modul | Isi |
| --- | --- |
| Dashboard | Sapaan, ringkasan cerdas otomatis, jadwal hari ini, grafik produktivitas, status inventaris, tugas terdekat, aktivitas terbaru, kesehatan unit lapangan |
| Analitik | Laporan naratif per periode, KPI penyelesaian dan ketepatan waktu, tren tugas, tangkapan hama per unit, uptime unit, rekomendasi tindakan |
| Notulensi | Catat rapat lengkap dengan peserta, agenda, pembahasan, keputusan, dan tindak lanjut yang otomatis menjadi tugas. Bisa dicetak, disimpan sebagai PDF, atau dibagikan ringkasannya ke WhatsApp |
| Penjadwalan | Kalender bulanan dengan jenis kegiatan berwarna, agenda 30 hari ke depan, ekspor ke Google Calendar lewat file .ics |
| Tugas | Papan Kanban dengan seret dan lepas, filter anggota dan prioritas, penanda tenggat terlambat, tombol Ingatkan yang membuka WhatsApp dengan pesan pengingat terisi |
| Inventaris | Stok siap pakai, peringatan stok menipis, peminjaman dan pengembalian, pengingat pengembalian lewat WhatsApp, QR code per barang, ekspor ke Excel |
| Pengadaan | Pengajuan pembelian per barang seperti format RAB, keputusan ketua atau bendahara dengan catatan, pencatatan harga yang benar-benar dibayar dan foto nota, barang yang diterima langsung masuk inventaris, grafik per kategori dan prioritas, impor dan ekspor CSV format RAB |
| Unit Perangkap | Peta sebaran unit, status, baterai, jadwal servis, status sinyal (online, terakhir kirim data, tanpa sinyal), riwayat tangkapan hama, galeri foto lapangan per unit |
| Laporan Lapangan | Form kunjungan dengan checklist, jumlah serangga, hama dominan, dan sampai 4 foto yang dikompres otomatis. Laporan maintenance memperbarui jadwal servis unit. Data dari alat masuk sebagai laporan otomatis harian |
| Mitra dan Lahan | Data petani, kelompok tani, dinas, vendor, dengan tombol WhatsApp langsung |
| Anggota Tim | Beban kerja per anggota, ketepatan waktu, tambah dan edit nama serta panggilan, pengaturan peran |
| Dokumen | Unggah file sampai 10 MB (PDF, Word, Excel, PowerPoint, gambar) atau simpan tautan Google Drive, Figma, Notion |
| Log Aktivitas | Riwayat siapa mengubah apa dan kapan |
| Pengaturan | Profil dan nama panggilan, tema terang dan gelap, isi atau hapus data contoh, notifikasi browser, pasang sebagai aplikasi, putar ulang animasi pembuka, backup data, ganti password tim |

Fitur pendukung di semua halaman:

| Fitur | Isi |
| --- | --- |
| Bisa dipasang seperti aplikasi | Di Android dan laptop lewat tombol Pasang di Pengaturan. Di iPhone lewat Safari, Bagikan, Tambah ke Layar Utama. Halaman yang pernah dibuka tetap tampil saat sinyal hilang |
| Navigasi bawah di HP | Beranda, Tugas, tombol Buat di tengah, Jadwal, dan Menu |
| Tombol Buat cepat | Buat tugas, notulensi, jadwal, laporan lapangan, pengajuan beli, barang, mitra, atau dokumen dari halaman mana pun |
| Notifikasi | Ringkasan sekali sehari dan peringatan merah baru, misalnya unit tanpa sinyal atau tugas lewat tenggat |
| Pencarian cepat | Tekan Ctrl K untuk mencari halaman, tugas, notulensi, barang, unit, mitra, dan pengajuan |
| Bahasa Indonesia dan English | Tombol ID dan EN di bilah atas, di halaman login, dan di Pengaturan. Pilihan tersimpan di browser masing-masing |

Catatan bahasa: seluruh tampilan, tombol, grafik, tanggal, dan angka ikut berganti ke bahasa Inggris. Isi yang diketik tim, misalnya judul tugas atau catatan rapat, tetap tampil sesuai yang ditulis. Kamus terjemahan ada di `lib/i18n-en.ts`, jadi teks baru cukup ditambahkan di sana.

Fitur tambahan: animasi pembuka dengan logo yang digambar ulang, pencarian cepat dengan **Ctrl K**, notifikasi hal mendesak, mode gelap, tampilan responsif untuk HP.

## Teknologi

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Motion untuk animasi, Recharts untuk grafik, Leaflet untuk peta, Supabase untuk database dan login, font Plus Jakarta Sans.

## Langkah 1. Buka di VS Code

1. Ekstrak file zip.
2. Buka folder `aio-tech-ops` di VS Code.

Kalau ingin mencoba di laptop dulu (opsional), pastikan Node.js versi 20 atau lebih baru sudah terpasang, lalu jalankan di terminal VS Code:

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`. Tanpa file `.env.local` web berjalan di Mode Demo.

## Langkah 2. Upload ke GitHub

1. Buat repository baru di GitHub, misalnya `aio-tech-ops`. Jangan centang opsi menambah README.
2. Di terminal VS Code jalankan:

```bash
git init
git add .
git commit -m "AIO Tech Operations Hub"
git branch -M main
git remote add origin https://github.com/USERNAME/aio-tech-ops.git
git push -u origin main
```

Ganti `USERNAME` dengan username GitHub kamu. Bisa juga lewat menu Source Control di VS Code.

## Langkah 3. Deploy ke Vercel

1. Buka vercel.com, klik **Add New** lalu **Project**.
2. Pilih repository `aio-tech-ops`, klik **Import**.
3. Framework otomatis terdeteksi sebagai Next.js. Tidak perlu mengubah pengaturan build.
4. Klik **Deploy**.

Pada tahap ini web sudah online dalam Mode Demo. Masuk dengan nama `Naz` dan password `naznaznaz123`.

Untuk mengganti password tim di Mode Demo, tambahkan environment variable `TEAM_PASSWORD` di Vercel lalu Redeploy. Password diperiksa di server sehingga tidak terlihat di browser. Sebaiknya repository GitHub dibuat **private**.

## Langkah 4. Hubungkan Supabase

### 4a. Buat tabel

1. Buka dashboard Supabase, pilih project kamu.
2. Buka menu **SQL Editor**, klik **New query**.
3. Salin seluruh isi file `supabase/schema.sql`, tempel, lalu klik **Run**.
4. Pastikan muncul pesan Success. File ini aman dijalankan ulang.

### 4b. Buat akun tim

Semua anggota masuk lewat satu akun bersama ini, lalu dikenali dari namanya.

1. Di Supabase buka **Authentication** lalu **Users**.
2. Klik **Add user** lalu **Create new user**.
3. Email `tim@aiotech.id`, password `naznaznaz123`.
4. Centang **Auto Confirm User**, lalu klik **Create user**.

Kalau ingin memakai email lain, ganti juga baris `insert into public.team_accounts` di `schema.sql` dan isi environment variable `NEXT_PUBLIC_TEAM_EMAIL` dengan email tersebut.

### 4c. Matikan pendaftaran akun baru

Buka **Authentication** lalu **Sign In / Providers**, matikan **Allow new users to sign up**, lalu simpan. Database sudah menolak akun selain akun tim, langkah ini menambah lapisan pengaman.

### 4d. Isi environment variable di Vercel

1. Di Supabase klik tombol **Connect** di bagian atas, pilih tab **App Frameworks**, pilih **Next.js**.
2. Salin nilai URL dan key yang muncul.
3. Di Vercel buka project, masuk **Settings** lalu **Environment Variables**, tambahkan:

| Name | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL project, contoh `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key atau anon key |
| `NEXT_PUBLIC_TEAM_EMAIL` | Opsional, hanya jika email akun tim bukan `tim@aiotech.id` |

Nama `NEXT_PUBLIC_SUPABASE_ANON_KEY` juga diterima kalau Supabase kamu masih memakai anon key.

4. Buka tab **Deployments**, klik titik tiga di deployment teratas, pilih **Redeploy**. Langkah ini wajib karena variabel `NEXT_PUBLIC_` dibaca saat proses build.

Jangan pernah memasukkan **secret key** atau **service_role key** ke variabel yang namanya diawali `NEXT_PUBLIC_`. Satu-satunya tempat service_role key boleh dipakai adalah variabel `SUPABASE_SERVICE_ROLE_KEY` untuk jalur data alat di Langkah 5, karena variabel itu hanya dibaca di server.

### 4e. Login pertama

1. Buka web, ketik nama lengkapmu dan password tim.
2. Karena daftar anggota masih kosong, orang pertama yang masuk otomatis tercatat sebagai **Admin**.
3. Tambahkan anggota lain lewat menu **Anggota Tim**. Mereka bisa langsung masuk dengan nama atau panggilannya.

### 4f. Data contoh (opsional)

Database baru masih kosong sehingga grafik dan insight belum terlihat. Admin cukup menekan satu tombol, **Pakai data contoh di semua modul**, di Dashboard atau di menu **Pengaturan**.

- Semua modul langsung terisi data contoh bertanggal hari ini: notulensi, jadwal, tugas, inventaris dan peminjaman, pengadaan kas operasional, unit perangkap, laporan lapangan, mitra, dokumen, dan 6 anggota contoh yang jabatannya bertanda (contoh).
- Data contoh milik Nazril otomatis menjadi milik akun admin yang menekan tombol.
- Selama data contoh dipakai, Dashboard menampilkan pengingat berwarna kuning.
- Tekan **Hapus data contoh** untuk membersihkannya. Hanya data contoh yang terhapus, data yang dibuat tim dan RAB Operation tetap aman.
- Tombol yang sama juga ada di Mode Demo.
- Isi data contoh ada di file `lib/seed.ts`.

### 4g. Data tetap RAB Operation

RAB Divisi Operation hasil Pertamuda 2026 (16 item, total Rp12.340.500) tersimpan sebagai data tetap di menu Pengadaan. Sebanyak 10 item berstatus Disetujui (Rp9.645.000) dan 6 item yang tidak disetujui founder berstatus Ditolak (Rp2.695.500).

- Di Mode Supabase data ini masuk saat `supabase/schema.sql` dijalankan. Jika schema sudah pernah dijalankan sebelumnya, jalankan ulang sekali saja. Aman, data yang sudah ada tidak berubah.
- Data ini tidak ikut terhapus oleh tombol Hapus data contoh.
- Isinya ada di file `lib/fixed.ts`.

## Langkah 5 (opsional). Hubungkan alat PestGuard

Alat bisa mengirim data langsung ke web. Setiap kiriman memperbarui baterai dan waktu terakhir unit terlihat, sehingga status sinyal di halaman Unit Perangkap berubah menjadi Online. Jika ada jumlah hama, web membuat satu laporan otomatis per unit per hari.

1. Buat token acak minimal 32 karakter, misalnya dari situs pembuat password.
2. Di Supabase buka **Project Settings** lalu **API Keys**, salin **service_role** atau **secret key**.
3. Di Vercel tambahkan dua variabel ini, lalu Redeploy.

| Name | Value |
| --- | --- |
| `PESTGUARD_INGEST_TOKEN` | Token acak dari langkah 1 |
| `SUPABASE_SERVICE_ROLE_KEY` | Key dari langkah 2. Jangan diberi awalan `NEXT_PUBLIC_` |

4. Cek dengan membuka `https://nama-web.vercel.app/api/pestguard`. Jika `ready` bernilai `true`, jalur data siap.

Contoh kiriman dari alat atau terminal:

```bash
curl -X POST https://nama-web.vercel.app/api/pestguard \
  -H "Authorization: Bearer TOKEN_KAMU" \
  -H "Content-Type: application/json" \
  -d '{"unit_code":"PG-001","battery":87,"pest_count":42,"dominant_pest":"Wereng Coklat"}'
```

| Kolom | Wajib | Keterangan |
| --- | --- | --- |
| `unit_code` | Ya | Kode unit seperti di halaman Unit Perangkap, contoh `PG-001` |
| `battery` | Tidak | Persen baterai 0 sampai 100 |
| `pest_count` | Tidak | Jumlah hama **kumulatif hari itu**. Mengirim ulang angka yang sama aman dan tidak dihitung dua kali |
| `dominant_pest` | Tidak | Nama hama terbanyak hasil deteksi kamera |
| `status` | Tidak | `aktif`, `maintenance`, atau `offline` |
| `recorded_at` | Tidak | Waktu pengukuran format ISO, contoh `2026-12-19T08:00:00+07:00` |
| `notes` | Tidak | Catatan bebas |

Bisa juga mengirim array berisi beberapa unit sekaligus, maksimal 100 data per kiriman. Kondisi laporan otomatis menjadi Perlu tindak lanjut saat hama mencapai 100 ekor dan Kritis saat mencapai 125 ekor.

## Pengadaan dan impor RAB

1. Di Google Sheets RAB, pilih **File**, **Download**, **Comma Separated Values (.csv)**.
2. Di web buka **Pengadaan**, klik **Impor CSV**, pilih file tadi.
3. Periksa pratinjau, isi nama sumber anggaran (terisi otomatis dari judul sheet), lalu klik **Impor**.

Baris contoh dilewati otomatis, nama pengusul dicocokkan dengan anggota tim, dan baris yang sudah pernah diimpor bisa dilewati. Tombol **Ekspor RAB** menghasilkan CSV dengan urutan kolom yang sama ditambah kolom realisasi, toko, dan tanggal beli, sehingga bisa ditempel kembali ke spreadsheet.

Alur status pengajuan: Diajukan, Disetujui atau Ditolak oleh admin, Dibeli setelah dibayar, lalu Diterima. Saat diterima, barang fisik bisa langsung masuk ke Inventaris.

## Struktur folder

```
app/                 Halaman (App Router)
  (app)/             Halaman setelah login
  api/pestguard/     Jalur data otomatis dari alat
  login/             Halaman masuk
  manifest.ts        Pengaturan aplikasi terpasang
components/
  brand/             Logo, animasi pembuka, ilustrasi lahan
  charts/            Komponen grafik
  features/          Form dan komponen per fitur
  layout/            Sidebar, topbar, pencarian cepat
  ui/                Tombol, kartu, input, modal
lib/                 Tipe data, penyimpanan, login, pengenal nama, insight otomatis
assets/              Foto sawah dan foto unit PestGuard
public/sw.js         Service worker untuk mode offline dan notifikasi
public/icons/        Ikon aplikasi
supabase/schema.sql  Skema database lengkap dengan aturan akses
```

## Kalau ada kendala

| Gejala | Solusi |
| --- | --- |
| Masih muncul Mode Demo setelah isi variable | Lakukan Redeploy di Vercel |
| Muncul pesan tabel belum dibuat | Jalankan `supabase/schema.sql` di SQL Editor |
| Password benar tapi nama ditolak | Minta admin menambahkan nama atau panggilanmu di menu Anggota Tim |
| Password selalu salah di Mode Supabase | Pastikan akun tim sudah dibuat dengan Auto Confirm User dan emailnya sama dengan di team_accounts |
| Unggah file atau foto gagal di Mode Supabase | Jalankan ulang `supabase/schema.sql` agar bucket penyimpanan `aio-files` dibuat |
| Notifikasi tidak muncul | Aktifkan di Pengaturan dan izinkan notifikasi di browser. Di iPhone, notifikasi hanya bekerja setelah web dipasang ke Layar Utama |
| Tombol Pasang tidak muncul | Buka lewat Chrome atau Edge. Jika sudah terpasang, tombol memang disembunyikan |
| `/api/pestguard` membalas 503 | Isi `PESTGUARD_INGEST_TOKEN` dan `SUPABASE_SERVICE_ROLE_KEY` lalu Redeploy |
| `/api/pestguard` membalas Kode unit tidak terdaftar | Samakan `unit_code` dengan kode unit di halaman Unit Perangkap |
| Build gagal di Vercel | Salin isi Build Logs untuk dicek |

Innovating for a Smarter Agriculture.
