# Product Requirements Document (PRD)
## Sistem Tiket Troubleshooting Aplikasi & Hardware (Internal IT Helpdesk)

| Atribut | Detail |
| :--- | :--- |
| **Nama Produk** | IT Helpdesk & Troubleshooting Ticketing System (Aplikasi & Hardware) |
| **Versi Dokumen** | 1.0 (MVP Specification) |
| **Tanggal** | 28 November 2026 |
| **Status** | Final Draft — Siap Pengembangan |
| **Tech Stack Utama** | Next.js (App Router, TypeScript), Tailwind CSS, shadcn/ui, Supabase (PostgreSQL, Auth, RLS) |
| **Bahasa Antarmuka** | Bahasa Indonesia (Light/Dark Mode, Mobile-Responsive) |

---

## 1. Ringkasan Eksekutif & Tujuan Produk

### 1.1 Latar Belakang
Tim IT internal perusahaan menangani dua jenis gangguan operasional utama yang memiliki karakteristik penanganan berbeda: **gangguan Aplikasi** (bug, error sistem, kendala akses/modul) dan **gangguan Hardware** (kerusakan laptop/PC, printer, monitor, jaringan/perangkat kantor). Tanpa sistem tiket terpusat, pelaporan melalui pesan singkat atau lisan menyebabkan laporan terlewat, tidak adanya visibilitas prioritas/SLA, sulitnya melacak progres penanganan, serta tidak tersedianya data evaluasi kinerja tim IT.

### 1.2 Tujuan Produk
Membangun aplikasi web **Internal IT Helpdesk** berbasis **Next.js** dan **Supabase** yang:
1. Menjadi saluran pelaporan tunggal (*single point of contact*) bagi karyawan untuk melaporkan kendala **Aplikasi** maupun **Hardware** melalui form dinamis yang terstruktur.
2. Memisahkan antrean kerja sesuai spesialisasi (**Tim Aplikasi** dan **Tim Hardware**) dengan mekanisme *assignment* fleksibel (*Manual Assign* oleh Admin + *Self-Claim* oleh Teknisi).
3. Menjamin standar layanan melalui siklus hidup tiket standar ITIL dan pelacakan **SLA otomatis** (*First Response Time* & *Resolution Time* dengan fitur *pause* saat menunggu respons pengguna).
4. Menyediakan transparansi progres bagi karyawan, kolaborasi efektif bagi tim IT (*Internal Notes*, *Activity Log*, *Canned Responses*), serta **Dashboard Statistik & KPI** bagi IT Manager.

### 1.3 Metrik Keberhasilan (Success Metrics)
- **SLA Compliance Rate**: ≥ 85% tiket terselesaikan sesuai target SLA masing-masing prioritas.
- **Mean Time to First Response (FRT)**: Penurunan waktu respons awal teknisi sesuai target tiap level prioritas.
- **Mean Time to Resolution (MTTR)**: Penurunan rata-rata durasi penyelesaian masalah Aplikasi dan Hardware secara terukur per bulan.
- **Adopsi Internal**: ≥ 90% laporan kendala IT dicatat melalui aplikasi tiket dalam 30 hari pertama implementasi.

---

## 2. Target Pengguna & Role-Based Access Control (RBAC)

Sistem menerapkan **3 peran (role)** utama yang ditegakkan secara ketat pada lapisan aplikasi (Next.js Server Actions/Middleware) dan lapisan database (**Supabase Row Level Security / RLS**).

### 2.1 Daftar Peran Pengguna

| Role | Deskripsi | Spesialisasi Tim | Cara Mendapatkan Akses |
| :--- | :--- | :--- | :--- |
| **Requester** (`requester`) | Karyawan/staf internal perusahaan yang melaporkan kendala Aplikasi atau Hardware. | Tidak ada (`null`) | Default otomatis saat mendaftar melalui form Register publik. |
| **Technician / Agent** (`technician`) | Staf Tim IT yang menangani dan menyelesaikan tiket troubleshooting. | `application`, `hardware`, atau `both` | Dipromosikan dan ditetapkan spesialisasinya oleh Admin dari akun terdaftar. |
| **Admin / IT Manager** (`admin`) | Pengelola sistem, koordinator triage/assignment, pengatur master data & SLA, serta pemantau KPI. | Akses penuh semua tim | Ditetapkan melalui seeding awal atau dipromosikan oleh Admin lain. |

### 2.2 Matriks Hak Akses (Permissions Matrix)

| Fitur / Aksi | Requester | Technician | Admin |
| :--- | :---: | :---: | :---: |
| Registrasi & Login (Email/Password) | ✅ | ✅ | ✅ |
| Membuat tiket baru (Aplikasi / Hardware) | ✅ | ✅ | ✅ |
| Melihat daftar tiket milik sendiri | ✅ | ✅ | ✅ |
| Melihat antrean tiket tim / semua tiket | ❌ | ✅ | ✅ |
| Self-Claim tiket berstatus `Open` | ❌ | ✅ | ✅ |
| Manual Assign / Re-assign tiket ke Teknisi lain | ❌ | ✅ *(transfer tim/re-assign)* | ✅ |
| Mengubah status (`In Progress`, `Pending User`, `Resolved`) | ❌ | ✅ *(tiket yg ditangani)* | ✅ |
| Mengonfirmasi selesai (`Closed`) atau `Reopen` tiket `Resolved` | ✅ *(tiket sendiri)* | ❌ | ✅ |
| Mengubah prioritas & kategori tiket saat triage | ❌ | ✅ | ✅ |
| Mengirim komentar publik (2 arah) | ✅ *(tiket sendiri)* | ✅ | ✅ |
| Membaca & menulis **Internal Notes** | ❌ *(diblokir RLS)* | ✅ | ✅ |
| Melihat **Activity / Audit Log** tiket | ✅ *(log non-internal)* | ✅ | ✅ |
| Menggunakan **Canned Responses** | ❌ | ✅ | ✅ |
| Mengelola Canned Responses (pribadi / global) | ❌ | ✅ *(pribadi)* | ✅ *(global & semua)* |
| Menerima & mengelola **In-App Notification** | ✅ | ✅ | ✅ |
| Mengelola User, Role & Spesialisasi Tim | ❌ | ❌ | ✅ |
| Mengelola Master Data (Aplikasi, Hardware, Lokasi, Sub-kategori) | ❌ | ❌ | ✅ |
| Mengelola Konfigurasi Target SLA & Auto-Close | ❌ | ❌ | ✅ |
| Melihat Dashboard KPI & Beban Kerja Teknisi | ❌ *(hanya ringkasan pribadi)* | ✅ *(ringkasan tim/pribadi)* | ✅ *(penuh)* |

---

## 3. Ruang Lingkup Produk (MVP vs Phase 2)

### 3.1 Termasuk dalam MVP (v1.0)
- Autentikasi Email & Password + Form Register publik (role default `requester`).
- Manajemen User, Role, dan Spesialisasi Tim (`application`, `hardware`, `both`) oleh Admin.
- Form pembuatan tiket dinamis (Aplikasi vs Hardware) berbasis Master Data yang dikelola Admin.
- Alur Assignment Hybrid (Manual Assign oleh Admin + Self-Claim oleh Teknisi) dengan filter spesialisasi tim.
- Siklus hidup tiket standar ITIL (`Open` -> `In Progress` -> `Pending User` -> `Resolved` -> `Closed`, termasuk konfirmasi Requester, Auto-Close otomatis, dan Reopen).
- 4 Level Prioritas (`Low`, `Medium`, `High`, `Critical`) + SLA Tracking otomatis (FRT & RT, pause saat `Pending User`, indikator Warning & Breach).
- Halaman detail tiket: Komentar 2 arah, Internal Notes (privat tim IT), Activity/Audit Log, dan Canned Responses.
- Sistem In-App Notification (ikon lonceng, unread counter, daftar notifikasi).
- Dashboard Statistik & KPI adaptif per role (status tiket, Aplikasi vs Hardware, SLA compliance rate, MTTR, beban kerja Teknisi) + filter & pencarian standar daftar tiket.
- UI Bahasa Indonesia, Light/Dark mode, Mobile-responsive.

### 3.2 Di Luar Ruang Lingkup MVP (Roadmap Phase 2 / Future Enhancement)
Fitur berikut sengaja ditunda agar rilis MVP fokus, ringan, dan cepat diimplementasikan:
1. **Upload Lampiran File** (foto kerusakan hardware, screenshot error, PDF/log via Supabase Storage).
2. **Realtime Chat & Live Updates** tanpa refresh halaman via Supabase Realtime.
3. **Survei Kepuasan Pengguna (CSAT)** rating 1–5 bintang & ulasan pasca-penutupan tiket.
4. **Notifikasi Eksternal** (Email via Resend/SMTP, Webhook Slack/Teams/Telegram/WhatsApp).
5. **Export Laporan** ke format CSV, Excel, dan PDF.
6. **Knowledge Base / FAQ Troubleshooting** untuk self-service karyawan.
7. **Modul Asset Management Penuh** (inventaris hardware terpusat, riwayat servis per aset, scan QR code).
8. **Perhitungan SLA Berbasis Jam Kerja (Business Hours & Hari Libur Nasional)** serta auto-eskalasi bertingkat.

---

## 4. Spesifikasi Fungsional Mendalam

### 4.1 Autentikasi & Manajemen Profil
- **Register (`/register`)**: Input Nama Lengkap, Email Kantor, Departemen (pilih dari Master Data), Password, dan Konfirmasi Password. Saat berhasil, Supabase Trigger otomatis membuat baris di tabel `profiles` dengan `role = 'requester'`.
- **Login (`/login`)**: Input Email & Password menggunakan Supabase Auth (`signInWithPassword`). Sesi dikelola via HTTP-only cookies menggunakan `@supabase/ssr`.
- **Proteksi Rute**: Pengguna yang belum login diarahkan ke `/login`. Pengguna dengan role `requester` yang mengakses halaman `/admin/*` diarahkan kembali ke `/dashboard` dengan pesan akses ditolak.
- **Lupa Password / Ubah Password**: Pengguna dapat mengubah password di halaman Profil (`/profile`), dan Admin dapat menonaktifkan (`is_active = false`) akun karyawan yang sudah tidak aktif.

### 4.2 Pembuatan Tiket Dinamis (Aplikasi vs Hardware)
Form pembuatan tiket menyesuaikan field input secara dinamis saat pelapor memilih **Tipe Masalah**:

#### Field Umum (Wajib untuk Semua Tiket)
- **Tipe Masalah** *(Wajib)*: `Aplikasi` (`application`) atau `Hardware` (`hardware`).
- **Judul Masalah** *(Wajib, maks 150 karakter)*: Ringkasan singkat kendala.
- **Sub-Kategori** *(Wajib)*: Dropdown dinamis yang terfilter berdasarkan Tipe Masalah dari Master Data (misal Aplikasi: *Bug/Error, Akses/Login, Performa Lambat, Permintaan Data*; Hardware: *Kerusakan Fisik, Tidak Menyala, Jaringan/Wi-Fi, Printer/Peripheral*).
- **Prioritas Awal** *(Wajib, default `Medium`)*: `Low`, `Medium`, `High`, `Critical` disertai panduan singkat dampak agar pelapor memilih secara objektif.
- **Deskripsi Detail** *(Wajib)*: Penjelasan kronologi masalah.

#### Field Dinamis Khusus Kategori `Aplikasi`
- **Nama Aplikasi** *(Wajib)*: Dropdown dari Master Data `applications` (misal: ERP, HRIS, POS, Email Kantor, VPN).
- **Modul / Fitur** *(Opsional, teks)*: Nama menu/modul yang bermasalah.
- **URL / Environment** *(Opsional, teks/select)*: Web URL atau environment (misal: Production Web, Aplikasi Desktop, Mobile App).
- **Pesan Error / Langkah Reproduksi** *(Opsional, textarea)*: Kode error yang tampil dan langkah memicu error.

#### Field Dinamis Khusus Kategori `Hardware`
- **Jenis Perangkat** *(Wajib)*: Dropdown dari Master Data `hardware_types` (misal: Laptop, Desktop PC, Monitor, Printer, Router/Access Point, Scanner).
- **Lokasi / Ruangan** *(Wajib)*: Dropdown dari Master Data `locations` (misal: Lantai 2 - Ruang Finance, Gudang A).
- **Kode Aset / Serial Number** *(Opsional, teks)*: Input manual stiker aset atau SN perangkat jika tersedia.

#### Penomoran Tiket Otomatis
Setiap tiket mendapat nomor unik berformat `TKT-YYYYMMDD-XXXX` (contoh: `TKT-20261128-0001`) yang digenerate otomatis di sisi database.

### 4.3 Siklus Hidup Tiket (ITIL Ticket Lifecycle)

```mermaid
stateDiagram-v2
    [*] --> open : Requester membuat tiket
    open --> in_progress : Teknisi Self-Claim / Admin Assign & mulai kerjakan
    in_progress --> pending_user : Teknisi butuh info/konfirmasi dari Requester (SLA Timer Pause)
    pending_user --> in_progress : Requester membalas / Teknisi melanjutkan (SLA Timer Resume)
    in_progress --> resolved : Teknisi menyelesaikan troubleshooting
    pending_user --> resolved : Masalah terselesaikan tanpa perlu lanjut
    resolved --> closed : Requester konfirmasi selesai ATAU Auto-Close setelah X hari
    resolved --> in_progress : Requester melakukan Reopen (masalah masih terjadi)
    closed --> [*]
```

#### Aturan Transisi Status
1. **`open`**: Tiket baru masuk, belum ditangani. SLA First Response & Resolution mulai berjalan.
2. **`in_progress`**: Tiket sudah memiliki `assignee_id` dan sedang dikerjakan oleh Teknisi. Jika Admin meng-assign tiket yang masih `open`, tiket dapat langsung berpindah ke `in_progress` atau menunggu Teknisi mulai mengerjakan (rekomendasi: saat Teknisi *Self-Claim*, status langsung `in_progress`; saat Admin *Assign*, status berpindah ke `in_progress` dan Teknisi mendapat notifikasi).
3. **`pending_user`**: Teknisi menunggu klarifikasi, akses, atau pengujian dari Requester. **Timer SLA Resolution dijeda (`paused`)**. Saat Requester mengirim komentar publik baru pada tiket `pending_user`, status otomatis kembali ke `in_progress` dan timer SLA dilanjutkan (`resumed`).
4. **`resolved`**: Teknisi menandai masalah selesai dan wajib mengisi **Catatan Penyelesaian (Resolution Summary)**. Timer SLA Resolution berhenti dan `resolved_at` dicatat.
5. **`closed`**: Status final. Terjadi melalui:
   - Klik tombol **"Konfirmasi Selesai"** oleh Requester (atau oleh Admin).
   - **Auto-Close otomatis**: Jika tidak ada respons Requester setelah durasi konfigurasi (default **3 hari / 72 jam** sejak `resolved_at`), sistem menutup tiket secara otomatis dan mencatatnya di Activity Log.
6. **`reopen` (dari `resolved` ke `in_progress`)**: Requester dapat membuka kembali tiket selama masih berstatus `resolved` dengan wajib mengisi alasan/komentar. Jumlah reopen (`reopen_count`) dicatat untuk bahan evaluasi KPI.

### 4.4 Mekanisme Assignment & Spesialisasi Tim
- **Antrean Spesialisasi**:
  - Teknisi dengan spesialisasi `application` secara default melihat tab **"Antrean Tim Aplikasi"** (tiket `open` & belum di-assign dengan `ticket_type = 'application'`).
  - Teknisi dengan spesialisasi `hardware` melihat tab **"Antrean Tim Hardware"**.
  - Teknisi dengan spesialisasi `both` dan Admin melihat seluruh antrean.
- **Self-Claim**: Teknisi dapat mengklik tombol **"Ambil Tiket"** pada tiket `open` yang belum memiliki assignee. Sistem menerapkan penguncian atomik (`WHERE assignee_id IS NULL`) agar tidak terjadi *race condition* jika dua teknisi mengklik bersamaan.
- **Manual Assign & Transfer**:
  - Admin dapat menetapkan atau mengubah `assignee_id` ke teknisi mana pun (menampilkan jumlah tiket aktif tiap teknisi saat memilih agar beban kerja seimbang).
  - Jika pelapor salah memilih kategori (misal memilih Hardware padahal masalahnya Aplikasi), Teknisi atau Admin dapat mengubah `ticket_type` dan melakukan **Transfer ke Tim Terkait** (mengosongkan assignee atau langsung memilih teknisi tim tujuan) disertai catatan di Activity Log.

### 4.5 Prioritas & Sistem Pelacakan SLA Otomatis

#### Konfigurasi Default SLA (Dapat Diubah Admin)

| Prioritas | Definisi Dampak & Urgensi | Target First Response (FRT) | Target Resolution (RT) | Ambang Warning |
| :--- | :--- | :---: | :---: | :---: |
| **Critical** | Sistem utama down / banyak pengguna lumpuh / perangkat kritikal mati total | 15 menit | 4 jam | 75% waktu terpakai |
| **High** | Fitur penting error tanpa workaround / perangkat kerja utama rusak | 30 menit | 8 jam | 75% waktu terpakai |
| **Medium** | Gangguan sebagian, masih ada solusi sementara (*workaround*) | 2 jam | 24 jam | 75% waktu terpakai |
| **Low** | Pertanyaan minor, gangguan kecil tidak menghambat pekerjaan utama | 4 jam | 72 jam | 75% waktu terpakai |

#### Mekanisme Perhitungan SLA
- **First Response SLA**:
  - Deadline: `sla_response_due_at = created_at + target_response_minutes`.
  - Tercapai saat Teknisi/Admin mengirim **komentar publik pertama** (`first_responded_at`).
  - Breach jika `first_responded_at > sla_response_due_at` (atau belum direspons dan `NOW() > sla_response_due_at`).
- **Resolution SLA (dengan Pause/Resume)**:
  - Deadline awal: `sla_resolution_due_at = created_at + target_resolution_minutes`.
  - Saat masuk `pending_user`: catat `sla_paused_at = NOW()`.
  - Saat keluar dari `pending_user`: hitung `durasi_pause = NOW() - sla_paused_at`, tambahkan ke `sla_paused_seconds`, perbarui `sla_resolution_due_at = sla_resolution_due_at + durasi_pause`, dan set `sla_paused_at = NULL`.
  - Tercapai saat status menjadi `resolved` (`resolved_at`).
  - Breach jika `resolved_at > sla_resolution_due_at` (atau tiket masih aktif di luar `pending_user` dan `NOW() > sla_resolution_due_at`).
- **Status Visual SLA**:
  - 🟢 **On Track**: Sisa waktu > 25%.
  - 🟡 **Warning**: Sisa waktu ≤ 25% (mendekati breach).
  - 🔴 **Breached**: Melewati batas waktu SLA.
  - ⏸️ **Paused**: Status tiket sedang `Pending User`.

### 4.6 Kolaborasi Detail Tiket
1. **Komentar Publik (2 Arah)**:
   - Ruang percakapan kronologis antara Requester dan Tim IT (Teknisi/Admin).
   - Menampilkan nama pengirim, badge role (`Requester` / `Teknisi` / `Admin`), dan timestamp relatif serta absolut.
2. **Internal Notes (Catatan Privat Tim IT)**:
   - Tab/toggle khusus **"Catatan Internal"** di form komentar yang hanya muncul bagi `technician` dan `admin`.
   - Ditampilkan dengan latar belakang visual berbeda (misal aksen kuning/amber dengan ikon gembok) agar tim IT tidak keliru membedakan catatan privat dan balasan publik.
   - **Keamanan**: Tidak pernah dikirim ke client milik `requester` dan diblokir langsung oleh kebijakan RLS Supabase.
3. **Activity / Audit Log**:
   - Timeline otomatis (read-only) yang merekam setiap peristiwa: pembuatan tiket, perubahan status, perubahan prioritas, assignment/transfer teknisi, perubahan kategori, pause/resume SLA, reopen, dan auto-close.
4. **Canned Responses (Template Balasan Cepat)**:
   - Dropdown/modal **"Sisipkan Template"** di kotak balasan Teknisi & Admin.
   - Mendukung pencarian cepat, filter kategori (`Umum`, `Aplikasi`, `Hardware`), serta substitusi variabel otomatis: `{{requester_name}}`, `{{ticket_number}}`, `{{technician_name}}`.
   - Admin mengelola template **Global** (bisa dipakai semua teknisi); Teknisi dapat membuat template **Pribadi**.

### 4.7 Sistem In-App Notification
- Ikon lonceng di top navigation bar menampilkan badge angka notifikasi belum dibaca (*unread count*).
- Klik ikon membuka popover daftar notifikasi terbaru (dan tautan ke halaman `/notifications` untuk riwayat lengkap) dengan tombol **"Tandai semua sudah dibaca"**.
- **Event Pemicu Notifikasi**:
  1. Tiket baru dibuat → Notifikasi ke semua Admin & Teknisi dengan spesialisasi tim terkait.
  2. Tiket di-assign / ditransfer → Notifikasi ke Teknisi penerima tugas & Requester.
  3. Komentar publik baru → Notifikasi ke pihak lawan bicara (Requester ↔ Teknisi yang menangani).
  4. Perubahan status (`Pending User`, `Resolved`, `Reopened`, `Closed`) → Notifikasi ke Requester dan/atau Teknisi terkait.
  5. SLA Warning / SLA Breached → Notifikasi ke Teknisi yang menangani dan semua Admin.

### 4.8 Dashboard Statistik & KPI
Dashboard bersifat adaptif sesuai peran pengguna:

- **Dashboard Admin / IT Manager (`/dashboard`)**:
  - **KPI Summary Cards**: Total Tiket (filter periode: 7 hari, 30 hari, 90 hari, Semua), Tiket Aktif (`Open` + `In Progress` + `Pending User`), **SLA Compliance Rate (%)**, **MTTR (Rata-rata Waktu Penyelesaian)**, dan **Rata-rata First Response Time (FRT)**.
  - **Visualisasi Grafik**:
    1. Perbandingan Volume Tiket **Aplikasi vs Hardware** (Donut/Bar Chart).
    2. Distribusi Tiket per **Status** dan per **Prioritas**.
    3. Tren Tiket Masuk vs Tiket Selesai per minggu/bulan (Line/Area Chart).
  - **Tabel Beban Kerja & Performa Teknisi**: Nama Teknisi, Spesialisasi Tim, Tiket Aktif saat ini, Tiket Selesai (periode terpilih), Rata-rata MTTR, dan SLA Compliance Rate (%).
  - **Daftar Tiket Kritis / Mendekati Breach**: Daftar singkat tiket yang perlu perhatian segera.
- **Dashboard Technician (`/dashboard`)**:
  - Ringkasan: Tiket Aktif Saya, Antrean Belum Di-assign (sesuai spesialisasi), Tiket Mendekati/Melewati SLA, dan Tiket Selesai Bulan Ini.
  - Daftar cepat tiket prioritas tinggi milik sendiri & tombol cepat menuju Antrean Tim.
- **Dashboard Requester (`/dashboard`)**:
  - Ringkasan status tiket miliknya (`Open`, `In Progress`, `Pending User`, `Resolved`), daftar tiket aktif terbaru, dan tombol CTA **"Buat Tiket Baru"**.

### 4.9 Manajemen Master Data (Khusus Admin)
Admin memiliki menu `/admin/master-data` untuk mengelola data referensi (Tambah, Edit, Aktifkan/Nonaktifkan dengan soft-delete `is_active` agar data tiket historis tetap valid):
- **Daftar Aplikasi** (`applications`): Nama aplikasi, kode/singkatan, deskripsi, status aktif.
- **Jenis Hardware** (`hardware_types`): Nama perangkat, deskripsi, status aktif.
- **Sub-Kategori Tiket** (`ticket_subcategories`): Nama sub-kategori, tipe (`application` | `hardware`), status aktif.
- **Lokasi / Ruangan** (`locations`): Nama gedung/lantai/ruangan, status aktif.
- **Departemen** (`departments`): Nama departemen karyawan, status aktif.
- **Pengaturan SLA & Auto-Close** (`/admin/sla`): Target menit FRT & RT per level prioritas, ambang warning (%), dan durasi hari Auto-Close setelah `Resolved`.

---

## 5. User Stories & Acceptance Criteria

### Epic 1: Autentikasi & Manajemen Pengguna
- **US-01**: Sebagai karyawan baru, saya ingin mendaftar akun menggunakan email dan password agar dapat melaporkan kendala IT.
  - *AC*: Form validasi email valid & password minimal 8 karakter; akun baru otomatis mendapat role `requester`; setelah daftar langsung masuk ke dashboard Requester.
- **US-02**: Sebagai Admin, saya ingin mengubah role pengguna menjadi Technician beserta spesialisasi timnya (`Aplikasi`/`Hardware`/`Keduanya`) agar mereka bisa menangani tiket sesuai keahlian.
  - *AC*: Admin dapat mencari pengguna, mengubah role & `team_specialty`, perubahan langsung berlaku pada menu navigasi dan RLS pengguna tersebut.

### Epic 2: Pembuatan & Pengelolaan Tiket Dinamis
- **US-03**: Sebagai Requester, saya ingin memilih jenis masalah Aplikasi atau Hardware dan melihat form yang relevan agar informasi kendala lengkap sejak awal.
  - *AC*: Memilih `Aplikasi` menampilkan dropdown Nama Aplikasi, Modul, URL/Env, Pesan Error; memilih `Hardware` menampilkan Jenis Perangkat, Lokasi, Kode Aset/SN; tiket tersimpan dengan nomor unik `TKT-YYYYMMDD-XXXX` dan status `open`.
- **US-04**: Sebagai Teknisi, saya ingin mengambil tiket (`Self-Claim`) dari antrean spesialisasi tim saya agar dapat segera mengerjakannya tanpa menunggu pembagian Admin.
  - *AC*: Tombol "Ambil Tiket" hanya muncul pada tiket `open` tanpa assignee; klik berhasil mengubah `assignee_id` ke ID teknisi, status menjadi `in_progress`, dan mencatat log; jika sudah diambil teknisi lain secara bersamaan, muncul pesan error ramah.
- **US-05**: Sebagai Admin, saya ingin meng-assign atau memindahkan tiket ke Teknisi tertentu sambil melihat beban kerja aktif mereka.
  - *AC*: Dropdown pemilihan teknisi menampilkan spesialisasi tim & jumlah tiket aktif masing-masing; assignment menghasilkan notifikasi in-app bagi teknisi tujuan dan tercatat di Activity Log.

### Epic 3: Lifecycle, SLA & Kolaborasi
- **US-06**: Sebagai Teknisi, saya ingin mengubah status ke `Pending User` saat menunggu balasan karyawan agar perhitungan SLA tidak merugikan tim IT.
  - *AC*: Status menjadi `pending_user`, badge SLA berubah ke `Paused`, waktu jeda dihitung otomatis dan memperpanjang `sla_resolution_due_at` saat Requester membalas atau status kembali ke `in_progress`.
- **US-07**: Sebagai Teknisi, saya ingin menulis Internal Notes dan menggunakan Canned Responses agar koordinasi tim IT tetap privat dan respons lebih cepat.
  - *AC*: Catatan dengan flag `is_internal = true` hanya tampil untuk Technician & Admin (tidak pernah muncul di response API/halaman Requester); pemilihan Canned Response mengisi kotak komentar dengan placeholder variabel yang sudah terisi otomatis.
- **US-08**: Sebagai Requester, saya ingin mengonfirmasi tiket `Resolved` menjadi `Closed` atau membukanya kembali (`Reopen`) jika masalah masih terjadi.
  - *AC*: Pada tiket `resolved`, Requester melihat banner aksi "Konfirmasi Selesai" & "Buka Kembali Tiket"; klik Reopen wajib menyertakan alasan dan mengembalikan status ke `in_progress`; jika didiamkan 3 hari, job otomatis menutup tiket ke `closed`.

### Epic 4: Notifikasi & Dashboard KPI
- **US-09**: Sebagai Pengguna, saya ingin melihat notifikasi in-app saat tiket saya diperbarui agar tidak ketinggalan informasi.
  - *AC*: Badge unread count akurat; klik item notifikasi menandai `is_read = true` dan mengarahkan langsung ke `/tickets/[id]`.
- **US-10**: Sebagai Admin/IT Manager, saya ingin memantau KPI SLA Compliance, MTTR, distribusi Aplikasi vs Hardware, dan beban kerja Teknisi di dashboard.
  - *AC*: Dashboard menampilkan angka agregasi akurat berdasarkan filter periode waktu dan seluruh grafik merender responsif di desktop maupun mobile.

---

## 6. Arsitektur Teknis & Blueprint Implementasi

### 6.1 Tech Stack & Dependensi
- **Framework**: Next.js 15+ (App Router, React Server Components, Server Actions, TypeScript strict mode).
- **Styling & UI**: Tailwind CSS v4, shadcn/ui (Radix UI primitives), `lucide-react` (ikon), `next-themes` (Light/Dark mode), `recharts` (grafik dashboard).
- **Form & Validasi**: `react-hook-form`, `zod`, `@hookform/resolvers`.
- **Database & Auth**: Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PostgreSQL 15+, Supabase Auth, `pg_cron` (untuk Auto-Close & pengecekan SLA Warning/Breach berkala).

### 6.2 Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    departments ||--o{ profiles : "has"
    profiles ||--o{ tickets : "requests (requester_id)"
    profiles ||--o{ tickets : "handles (assignee_id)"
    applications ||--o{ tickets : "referenced_by"
    hardware_types ||--o{ tickets : "referenced_by"
    locations ||--o{ tickets : "referenced_by"
    ticket_subcategories ||--o{ tickets : "categorizes"
    tickets ||--o{ ticket_comments : "has"
    tickets ||--o{ ticket_activities : "logs"
    tickets ||--o{ notifications : "triggers"
    profiles ||--o{ ticket_comments : "authors"
    profiles ||--o{ ticket_activities : "performs"
    profiles ||--o{ notifications : "receives"
    profiles ||--o{ canned_responses : "creates"
```

### 6.3 Desain Skema Database PostgreSQL (Supabase)

Berikut rancangan skema inti tabel dan enum utama:

```sql
-- 1. ENUM TYPES
CREATE TYPE user_role AS ENUM ('requester', 'technician', 'admin');
CREATE TYPE team_specialty AS ENUM ('application', 'hardware', 'both');
CREATE TYPE ticket_type AS ENUM ('application', 'hardware');
CREATE TYPE ticket_priority AS ENUM ('low', 'medium', 'high', 'critical');
CREATE TYPE ticket_status AS ENUM ('open', 'in_progress', 'pending_user', 'resolved', 'closed');

-- 2. MASTER DATA TABLES
CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE hardware_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  building_floor TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE ticket_subcategories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_type ticket_type NOT NULL,
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (ticket_type, name)
);

-- 3. PROFILES (TERHUBUNG KE auth.users)
CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  role user_role NOT NULL DEFAULT 'requester',
  team_specialty team_specialty, -- wajib diisi jika role = 'technician'
  department_id UUID REFERENCES departments(id),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. KONFIGURASI SLA & SISTEM
CREATE TABLE sla_policies (
  priority ticket_priority PRIMARY KEY,
  first_response_minutes INTEGER NOT NULL,
  resolution_minutes INTEGER NOT NULL,
  warning_threshold_percent INTEGER NOT NULL DEFAULT 75,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Contoh seed: ('auto_close_days', '3')

-- 5. TICKETS
CREATE TABLE tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number TEXT NOT NULL UNIQUE, -- TKT-YYYYMMDD-XXXX
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  ticket_type ticket_type NOT NULL,
  subcategory_id UUID NOT NULL REFERENCES ticket_subcategories(id),
  priority ticket_priority NOT NULL DEFAULT 'medium',
  status ticket_status NOT NULL DEFAULT 'open',

  requester_id UUID NOT NULL REFERENCES profiles(id),
  assignee_id UUID REFERENCES profiles(id),

  -- Field Khusus Aplikasi
  application_id UUID REFERENCES applications(id),
  app_module TEXT,
  app_environment TEXT,
  error_message TEXT,

  -- Field Khusus Hardware
  hardware_type_id UUID REFERENCES hardware_types(id),
  location_id UUID REFERENCES locations(id),
  asset_code TEXT,

  -- SLA & Lifecycle Tracking
  sla_response_due_at TIMESTAMPTZ NOT NULL,
  sla_resolution_due_at TIMESTAMPTZ NOT NULL,
  first_responded_at TIMESTAMPTZ,
  sla_paused_at TIMESTAMPTZ,
  sla_paused_seconds INTEGER NOT NULL DEFAULT 0,
  sla_response_breached BOOLEAN NOT NULL DEFAULT false,
  sla_resolution_breached BOOLEAN NOT NULL DEFAULT false,
  sla_warning_notified BOOLEAN NOT NULL DEFAULT false,
  sla_breach_notified BOOLEAN NOT NULL DEFAULT false,

  resolution_summary TEXT,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  reopen_count INTEGER NOT NULL DEFAULT 0,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. KOMENTAR & INTERNAL NOTES
CREATE TABLE ticket_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_id UUID NOT NULL REFERENCES profiles(id),
  body TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 7. ACTIVITY / AUDIT LOG
CREATE TABLE ticket_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_id UUID REFERENCES profiles(id), -- NULL jika aksi sistem (auto-close)
  action TEXT NOT NULL, -- 'created', 'status_changed', 'assigned', 'priority_changed', 'transferred', 'reopened', 'auto_closed'
  old_value TEXT,
  new_value TEXT,
  metadata JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 8. CANNED RESPONSES
CREATE TABLE canned_responses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  ticket_type ticket_type, -- NULL berarti berlaku umum
  is_global BOOLEAN NOT NULL DEFAULT false,
  created_by UUID NOT NULL REFERENCES profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 9. IN-APP NOTIFICATIONS
CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE,
  type TEXT NOT NULL, -- 'ticket_created', 'assigned', 'comment', 'status_changed', 'sla_warning', 'sla_breach'
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- INDEXES PENTING
CREATE INDEX idx_tickets_status ON tickets(status);
CREATE INDEX idx_tickets_type_status ON tickets(ticket_type, status);
CREATE INDEX idx_tickets_requester ON tickets(requester_id);
CREATE INDEX idx_tickets_assignee ON tickets(assignee_id);
CREATE INDEX idx_tickets_sla_due ON tickets(sla_resolution_due_at) WHERE status IN ('open', 'in_progress');
CREATE INDEX idx_comments_ticket ON ticket_comments(ticket_id, created_at);
CREATE INDEX idx_notifications_user_unread ON notifications(user_id, is_read, created_at DESC);
```

### 6.4 Keamanan & Kebijakan Supabase RLS (Row Level Security)
Seluruh tabel wajib mengaktifkan `ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`. Helper function `public.current_user_role()` (`SECURITY DEFINER`) digunakan untuk membaca role pengguna dari `profiles` secara efisien.

Ringkasan kebijakan RLS utama:
1. **`profiles`**:
   - *SELECT*: Pengguna bisa melihat profilnya sendiri; `technician` dan `admin` bisa melihat seluruh profil (untuk tampilan nama pelapor & assignment).
   - *UPDATE*: Pengguna hanya bisa mengubah `full_name` & `department_id` miliknya sendiri (tidak bisa mengubah `role` atau `is_active`); hanya `admin` yang dapat mengubah `role`, `team_specialty`, dan `is_active`.
   - *INSERT*: Hanya dilakukan oleh database trigger `handle_new_user` setelah registrasi di `auth.users` dengan paksaan `role = 'requester'`.
2. **`tickets`**:
   - *SELECT*: `requester` hanya melihat baris dengan `requester_id = auth.uid()`; `technician` dan `admin` dapat melihat seluruh tiket.
   - *INSERT*: Semua pengguna aktif dapat membuat tiket dengan syarat `requester_id = auth.uid()`.
   - *UPDATE*:
     - `admin`: dapat memperbarui seluruh kolom tiket.
     - `technician`: dapat memperbarui tiket yang `assignee_id = auth.uid()` atau mengklaim tiket saat `assignee_id IS NULL`.
     - `requester`: hanya diizinkan melakukan transisi `resolved -> closed` atau `resolved -> in_progress` (reopen) pada tiket miliknya (ditegakkan via RPC / Server Action tervalidasi).
3. **`ticket_comments`**:
   - *SELECT*: `requester` hanya dapat melihat komentar pada tiket miliknya **DAN** `is_internal = false`. `technician` dan `admin` dapat melihat semua komentar termasuk `is_internal = true`.
   - *INSERT*: `requester` hanya bisa insert komentar dengan `is_internal = false` pada tiket miliknya; `technician` dan `admin` bisa insert komentar publik maupun `is_internal = true`.
4. **`canned_responses`**:
   - *SELECT*: Hanya `technician` dan `admin` yang dapat membaca (melihat `is_global = true` atau `created_by = auth.uid()`). `requester` tidak memiliki akses.
   - *INSERT/UPDATE/DELETE*: `technician` hanya untuk miliknya (`is_global = false`); `admin` untuk semua termasuk `is_global = true`.
5. **`notifications`**:
   - *SELECT/UPDATE*: Pengguna hanya dapat membaca dan menandai `is_read` notifikasi dengan `user_id = auth.uid()`.
6. **Master Data & SLA Policies**:
   - *SELECT*: Semua pengguna terautentikasi dapat membaca (untuk dropdown form).
   - *INSERT/UPDATE/DELETE*: Hanya `admin`.

### 6.5 Scheduled Jobs (Supabase `pg_cron`)
Dua fungsi PostgreSQL dijalankan berkala menggunakan `pg_cron` (setiap 10–15 menit):
1. **`check_sla_status()`**: Memeriksa tiket aktif (`open`, `in_progress`) yang belum di-pause:
   - Jika waktu terpakai ≥ `warning_threshold_percent` dan `sla_warning_notified = false` → buat notifikasi `sla_warning` ke assignee & admin, set flag `true`.
   - Jika `NOW() > sla_resolution_due_at` (atau `first_responded_at IS NULL AND NOW() > sla_response_due_at`) → tandai flag breach & buat notifikasi `sla_breach`.
2. **`auto_close_resolved_tickets()`**: Memeriksa tiket berstatus `resolved` di mana `NOW() >= resolved_at + (auto_close_days || ' days')::interval` → ubah status ke `closed`, isi `closed_at`, catat di `ticket_activities` (`action = 'auto_closed'`), dan kirim notifikasi ke Requester.

### 6.6 Struktur Rute & Halaman Next.js (App Router)

```text
src/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx               # Halaman Login Email & Password
│   │   └── register/page.tsx            # Halaman Register (default Requester)
│   ├── (protected)/
│   │   ├── layout.tsx                   # Sidebar responsif, Topbar, ThemeToggle, Notification Bell
│   │   ├── dashboard/page.tsx           # Dashboard adaptif (Requester / Technician / Admin KPI)
│   │   ├── tickets/
│   │   │   ├── page.tsx                 # Daftar Tiket (Tab: Tiket Saya / Antrean Tim / Semua Tiket)
│   │   │   ├── new/page.tsx             # Form Buat Tiket Dinamis (Aplikasi vs Hardware)
│   │   │   └── [id]/page.tsx            # Detail Tiket, SLA Badge, Komentar, Internal Notes, Log
│   │   ├── canned-responses/page.tsx    # Manajemen Canned Responses (Technician & Admin)
│   │   ├── notifications/page.tsx       # Daftar Lengkap In-App Notification
│   │   ├── profile/page.tsx             # Profil & Ganti Password
│   │   └── admin/
│   │       ├── users/page.tsx           # Manajemen User, Role & Spesialisasi Tim
│   │       ├── master-data/page.tsx     # CRUD Aplikasi, Hardware, Sub-Kategori, Lokasi, Departemen
│   │       └── sla/page.tsx             # Konfigurasi SLA per Prioritas & Durasi Auto-Close
│   └── api/
│       └── cron/                        # Fallback endpoint (opsional) jika tidak memakai pg_cron
├── actions/                             # Next.js Server Actions (tervalidasi Zod)
│   ├── auth.ts
│   ├── tickets.ts
│   ├── comments.ts
│   ├── notifications.ts
│   ├── canned-responses.ts
│   └── admin.ts
├── components/
│   ├── ui/                              # Komponen shadcn/ui
│   ├── layout/                          # Sidebar, Header, NotificationBell, ThemeToggle
│   ├── tickets/                         # DynamicTicketForm, SlaBadge, StatusTransitionBar, CommentThread
│   └── dashboard/                       # KpiCards, CategoryChart, TrendChart, TechnicianWorkloadTable
└── lib/
    ├── supabase/                        # client.ts, server.ts, middleware.ts
    ├── validations/                     # Skema Zod untuk form & actions
    └── sla.ts                           # Helper kalkulasi tampilan sisa waktu & status SLA
```

---

## 7. Kebutuhan Non-Fungsional (Non-Functional Requirements)

| Aspek | Standar Target |
| :--- | :--- |
| **Performa** | Waktu muat halaman utama (LCP) < 2 detik pada jaringan kantor standar; query daftar tiket menggunakan pagination (20 item/halaman) dan indeks PostgreSQL. |
| **Keamanan** | Semua akses data melalui RLS Supabase; validasi input ganda (client & server via Zod); proteksi CSRF bawaan Server Actions; pencegahan eskalasi privilege saat registrasi via DB trigger. |
| **Responsivitas & UX** | Tata letak *mobile-responsive* penuh (sidebar berubah menjadi *drawer/sheet* pada layar mobile) sehingga Teknisi Hardware di lapangan dapat memperbarui tiket langsung dari smartphone. |
| **Tema & Aksesibilitas** | Mendukung Light & Dark Mode dengan kontras warna memenuhi standar WCAG AA, dukungan navigasi keyboard, dan label aria dari Radix/shadcn. |
| **Integritas Data** | Master data memakai *soft-delete* (`is_active = false`) agar referensi pada tiket historis tetap utuh; operasi *Self-Claim* bersifat atomik untuk mencegah konflik assignment ganda. |

---

## 8. Rencana Tahapan Pengembangan (Implementation Roadmap)

### Fase 1: Fondasi & Autentikasi (Minggu 1)
- Inisialisasi proyek Next.js (App Router + TypeScript), Tailwind CSS, shadcn/ui, `next-themes`.
- Setup proyek Supabase, migrasi skema database lengkap, trigger `handle_new_user`, generator nomor tiket, seed Master Data & SLA default, serta implementasi seluruh RLS Policies.
- Implementasi halaman `/login`, `/register`, middleware sesi `@supabase/ssr`, dan layout navigasi responsif per role.

### Fase 2: Manajemen Admin & Core Ticketing (Minggu 2)
- Implementasi modul Admin: Manajemen User/Role/Spesialisasi, Master Data CRUD, dan Pengaturan SLA.
- Implementasi Form Buat Tiket Dinamis (Aplikasi vs Hardware) & Halaman Daftar Tiket dengan tab spesialisasi + filter/pencarian dasar.
- Implementasi alur Hybrid Assignment (Self-Claim atomik & Manual Assign/Transfer).

### Fase 3: Lifecycle ITIL, SLA Engine & Kolaborasi (Minggu 3)
- Implementasi state machine status tiket (`Open -> In Progress -> Pending User -> Resolved -> Closed` + Reopen) dan kalkulasi SLA (Pause/Resume & Badge indikator).
- Implementasi Detail Tiket: Komentar 2 arah, Internal Notes, Activity Log, dan Canned Responses.
- Setup `pg_cron` untuk Auto-Close tiket `Resolved` dan pemeriksaan SLA Warning/Breach.

### Fase 4: Notifikasi, Dashboard KPI & QA (Minggu 4)
- Implementasi In-App Notification (Bell icon, unread badge, halaman notifikasi, pemicu seluruh event).
- Implementasi Dashboard adaptif per role (KPI Cards, Grafik Recharts Aplikasi vs Hardware, Tren, MTTR, SLA Compliance, Beban Kerja Teknisi).
- Pengujian End-to-End (termasuk pengujian keamanan RLS untuk memastikan Requester tidak bisa membaca Internal Notes atau data tiket karyawan lain) & UAT internal.
