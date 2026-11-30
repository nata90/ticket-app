# IT Helpdesk & Troubleshooting Ticketing System (Aplikasi & Hardware)

Implementasi aplikasi web **Internal IT Helpdesk** berdasarkan dokumen [`PRD.md`](./PRD.md) menggunakan **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS v4**, **Radix UI / shadcn-style UI**, **Recharts**, dan **Supabase (PostgreSQL, Auth, RLS, pg_cron)**.

## Fitur Utama (MVP v1.0)

- **Autentikasi & RBAC (3 Role)**: `requester` (default saat registrasi publik via DB trigger), `technician` (spesialisasi `application`, `hardware`, atau `both`), dan `admin` — ditegakkan di Middleware, Server Actions, dan **Supabase Row Level Security (RLS)**.
- **Pembuatan Tiket Dinamis**: Form otomatis menyesuaikan field untuk **Aplikasi** (Nama Aplikasi, Modul, URL/Environment, Pesan Error) vs **Hardware** (Jenis Perangkat, Lokasi/Ruangan, Kode Aset/SN) dengan penomoran otomatis `TKT-YYYYMMDD-XXXX`.
- **Assignment Hybrid & Spesialisasi Tim**: Tab antrean berdasarkan spesialisasi tim, **Self-Claim atomik** (`claim_ticket` RPC), **Manual Assign** dengan indikator beban kerja aktif per teknisi, serta **Triage & Transfer Tim**.
- **Siklus Hidup ITIL & SLA Otomatis**: `Open → In Progress ↔ Pending User (Pause/Resume SLA) → Resolved → Closed` (Konfirmasi Requester / Auto-Close 3 hari / Reopen wajib alasan). Indikator visual SLA (*On Track*, *Warning*, *Breached*, *Paused*).
- **Kolaborasi Tim IT**: Komentar publik 2 arah, **Internal Notes** privat tim IT (diblokir RLS untuk Requester), **Activity / Audit Log**, dan **Canned Responses** (Global & Pribadi) dengan substitusi variabel (`{{requester_name}}`, `{{ticket_number}}`, `{{technician_name}}`).
- **In-App Notifications**: Bell popover dengan unread counter, penandaan baca otomatis, dan halaman riwayat `/notifications`.
- **Dashboard KPI Adaptif**: Dashboard khusus untuk Admin (KPI Cards, SLA Compliance, MTTR, FRT, grafik Recharts Aplikasi vs Hardware, Status/Prioritas, Tren, Beban Kerja Teknisi, Tiket Kritis), Teknisi, dan Requester.
- **Modul Administrasi**: Manajemen User/Role/Spesialisasi (`/admin/users`), CRUD Master Data dengan soft-delete (`/admin/master-data`), dan Konfigurasi SLA & Auto-Close (`/admin/sla`).
- **UX & Aksesibilitas**: Antarmuka Bahasa Indonesia, Light/Dark Mode (`next-themes` + `color-scheme`), mobile-responsive drawer untuk teknisi lapangan.

---

## Panduan Setup & Menjalankan Proyek

### 1. Instalasi Dependensi

```bash
npm install
```

### 2. Konfigurasi Environment Variables

Salin `.env.example` menjadi `.env.local`:

```bash
cp .env.example .env.local
```

Isi kredensial proyek Supabase Anda di `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
CRON_SECRET=replace-with-a-long-random-secret
```

### 3. Jalankan Migrasi Database Supabase

Jalankan file migrasi berikut secara berurutan di **Supabase SQL Editor** (atau melalui Supabase CLI):

1. `supabase/migrations/0001_initial_schema.sql` — Enum, tabel, indeks, trigger `handle_new_user`, generator `TKT-YYYYMMDD-XXXX`, RPC atomik (`claim_ticket`, `requester_confirm_close`, `requester_reopen_ticket`), serta fungsi `check_sla_status()` dan `auto_close_resolved_tickets()`.
2. `supabase/migrations/0002_rls_policies.sql` — Mengaktifkan RLS di seluruh tabel dan menerapkan matriks izin ketat (termasuk memblokir `is_internal = true` bagi `requester`).
3. `supabase/migrations/0003_seed_data.sql` — Seed Master Data awal (Departemen, Aplikasi, Hardware, Lokasi, Sub-Kategori), kebijakan SLA default, dan `auto_close_days = 3`.
4. `supabase/migrations/0004_pg_cron.sql` *(opsional)* — Mengaktifkan jadwal `pg_cron` setiap 10–15 menit. Alternatif tanpa `pg_cron`: panggil endpoint `POST /api/cron/sla` dan `POST /api/cron/auto-close` dengan header `Authorization: Bearer <CRON_SECRET>`.

### 4. Buat Akun Admin Pertama

Daftar akun melalui `/register`, lalu promosikan melalui Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'admin', team_specialty = 'both'
WHERE email = 'admin@perusahaan.com';
```

### 5. Jalankan Server Pengembangan

```bash
npm run dev
```

Buka `http://localhost:3000`.
