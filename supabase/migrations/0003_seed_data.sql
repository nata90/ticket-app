-- ============================================================================
-- 0003_seed_data.sql
-- Seed Master Data, Konfigurasi SLA Default & Pengaturan Auto-Close
-- ============================================================================

-- 1. Kebijakan SLA Default (PRD Bagian 4.5)
INSERT INTO public.sla_policies (priority, first_response_minutes, resolution_minutes, warning_threshold_percent)
VALUES
  ('critical', 15, 240, 75),   -- 15 menit FRT, 4 jam RT
  ('high',     30, 480, 75),   -- 30 menit FRT, 8 jam RT
  ('medium',   120, 1440, 75), -- 2 jam FRT, 24 jam RT
  ('low',      240, 4320, 75)  -- 4 jam FRT, 72 jam RT
ON CONFLICT (priority) DO NOTHING;

-- 2. Pengaturan Sistem Default
INSERT INTO public.system_settings (key, value)
VALUES ('auto_close_days', '3')
ON CONFLICT (key) DO NOTHING;

-- 3. Departemen
INSERT INTO public.departments (name) VALUES
  ('IT & Infrastruktur'),
  ('Keuangan & Akuntansi'),
  ('Human Resources (HRD)'),
  ('Operasional & Logistik'),
  ('Penjualan & Pemasaran'),
  ('Customer Service'),
  ('Manajemen & Umum')
ON CONFLICT (name) DO NOTHING;

-- 4. Daftar Aplikasi Internal
INSERT INTO public.applications (name, code, description) VALUES
  ('ERP Perusahaan', 'ERP', 'Sistem Enterprise Resource Planning untuk pembelian, stok, dan akuntansi'),
  ('HRIS & Absensi', 'HRIS', 'Portal SDM, cuti, absensi, dan penggajian karyawan'),
  ('Point of Sale (POS)', 'POS', 'Aplikasi kasir dan transaksi penjualan cabang'),
  ('Email Kantor & Workspace', 'MAIL', 'Layanan email perusahaan, kalender, dan kolaborasi dokumen'),
  ('VPN & Akses Remote', 'VPN', 'Akses jaringan internal jarak jauh dan SSO'),
  ('CRM & Portal Pelanggan', 'CRM', 'Aplikasi manajemen prospek dan layanan pelanggan')
ON CONFLICT (name) DO NOTHING;

-- 5. Jenis Perangkat Hardware
INSERT INTO public.hardware_types (name, description) VALUES
  ('Laptop', 'Laptop kerja karyawan (Windows / macOS)'),
  ('Desktop PC', 'Komputer meja / workstation kantor'),
  ('Monitor', 'Layar monitor eksternal & kabel display'),
  ('Printer & Scanner', 'Printer jaringan, printer thermal, dan mesin scanner'),
  ('Jaringan / Wi-Fi / Router', 'Access point, kabel LAN, switch, atau koneksi internet ruangan'),
  ('Peripheral & Aksesoris', 'Keyboard, mouse, headset, docking station, webcam, proyektor')
ON CONFLICT (name) DO NOTHING;

-- 6. Lokasi / Ruangan
INSERT INTO public.locations (name, building_floor) VALUES
  ('Lantai 1 - Resepsionis & Lobby', 'Gedung Utama Lt. 1'),
  ('Lantai 2 - Ruang Finance & HRD', 'Gedung Utama Lt. 2'),
  ('Lantai 3 - Ruang Operasional & Sales', 'Gedung Utama Lt. 3'),
  ('Lantai 4 - Ruang IT & Server Room', 'Gedung Utama Lt. 4'),
  ('Gudang A - Area Logistik', 'Gudang Logistik'),
  ('Work From Home / Remote', 'Luar Kantor')
ON CONFLICT (name) DO NOTHING;

-- 7. Sub-Kategori Tiket (Aplikasi & Hardware)
INSERT INTO public.ticket_subcategories (ticket_type, name) VALUES
  ('application', 'Bug / Error Sistem'),
  ('application', 'Akses / Login / Lupa Akun'),
  ('application', 'Performa Lambat / Timeout'),
  ('application', 'Permintaan Data / Laporan'),
  ('application', 'Instalasi / Update Aplikasi'),
  ('hardware', 'Kerusakan Fisik'),
  ('hardware', 'Perangkat Tidak Menyala'),
  ('hardware', 'Jaringan / Wi-Fi / LAN'),
  ('hardware', 'Printer / Peripheral Bermasalah'),
  ('hardware', 'Penggantian / Upgrade Perangkat')
ON CONFLICT (ticket_type, name) DO NOTHING;
