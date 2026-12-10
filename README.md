# HRIS Yayasan Pendidikan Putra Harapan (dengan SAW untuk Rekomendasi Promosi Jabatan)

Aplikasi web subsistem **HRIS (Human Resource Information System)** pada Sistem Informasi Terintegrasi Yayasan Pendidikan Putra Harapan, dikembangkan mengikuti **PRD v1.0** dengan metode **Prototyping** iteratif.

## Status Saat Ini: Siklus 4 — Penyempurnaan (Prototipe Final)

Seluruh siklus konstruksi prototipe (Siklus 0 s.d. Siklus 4) telah selesai dibangun mengikuti **PRD v1.0**:
- **Siklus 0 (Persiapan):** Kerangka Laravel 12 + MySQL + Inertia.js (React + TypeScript) + `shadcn/ui`, migrasi referensi jenjang & jabatan (`FR-06`), lapisan penghubung Master Data hanya-baca `mock` & `api` (`FR-07`, `NFR-09`, perintah `php artisan mdm:check`), dan dokumentasi penyesuaian MDM.
- **Siklus 1 (Fondasi):** Autentikasi lokal (`FR-01`), RBAC & isolasi jenjang di backend sesuai Matriks 4.2 (`FR-02`, `FR-03`), formulir pendaftaran pelamar publik + berkas privat (`FR-08`, `NFR-02`), riwayat status & konversi ke pegawai (`FR-09`, `FR-10`), data operasional pegawai (`FR-11`), dan pengarsipan (`FR-19`).
- **Siklus 2 (Riwayat):** Kontrak & SK (`FR-12`), mutasi & promosi jabatan + masa menjabat (`FR-13`), pelanggaran (`FR-14`), pelatihan (`FR-15` Must), sertifikasi (`FR-16`), dan pengakhiran kerja 1:1 (`FR-17`).
- **Siklus 3 (Penilaian & SAW):** Katalog 6 kriteria bawaan tertutup (`FR-20`), skema jabatan & sub-kriteria dinamis (`FR-21`, `FR-22`) dengan perskalaan seragam anti-bias `1–S` (`1–2`, `1–3`, `1–5`, `1–10`, dst.), bobot awal otomatis EW `1/n` & bobot manual total 100% (`FR-23`–`FR-25`), pratinjau rating & blokir data tidak lengkap (`FR-26`–`FR-28`), layanan SAW murni terverifikasi Excel (`FR-29`–`FR-30`), serta *snapshot* transaksional & keterangan rekomendasi (`FR-31`–`FR-33`).
- **Siklus 4 (Penyempurnaan — Fitur Should):**
  - Pengelolaan akun pengguna internal (`FR-04`: tambah, ubah, nonaktifkan, atur peran & jenjang — khusus Ketua SDM & Pimpinan Yayasan).
  - Audit log tindakan penting (`FR-05`, `NFR-04`: pelaku, aksi, objek, detail, waktu).
  - Target peningkatan kompetensi pegawai (`FR-15` Should).
  - Pencarian, penyaringan, dan linimasa riwayat kronologis per pegawai (`FR-18`).
  - Ekspor tabel perhitungan SAW ke CSV (UTF-8 BOM) untuk verifikasi di Microsoft Excel, lengkap dengan keterangan rekomendasi (`FR-34`, `FR-33`).

### Akun Uji Lokal (`UserSeeder`, kata sandi: `password123`)
| Peran | Surel | Cakupan |
| --- | --- | --- |
| Ketua SDM | `sdm@putraharapan.id` | Semua jenjang (termasuk arsip) |
| Pimpinan Yayasan | `pimpinan@putraharapan.id` | Semua jenjang (termasuk arsip) |
| Kepala Sekolah SD | `kepsek.sd@putraharapan.id` | Khusus jenjang SD (tanpa arsip) |
| Kepala Sekolah SMP | `kepsek.smp@putraharapan.id` | Khusus jenjang SMP (tanpa arsip) |
| Kepala Sekolah SMA | `kepsek.sma@putraharapan.id` | Khusus jenjang SMA (tanpa arsip) |
| Akun Nonaktif (uji) | `nonaktif@putraharapan.id` | Ditolak saat masuk |

> Guru dan pegawai aktif **tidak dibuatkan akun** (PRD 2.2 & 4.1).

> **Catatan Penyesuaian PRD:** Perubahan dari asumsi awal PRD v1.0 (A2: Master Data belum tersedia) menuju integrasi bertahap REST API MDM didokumentasikan pada [`docs/PENYESUAIAN-PRD-MDM.md`](docs/PENYESUAIAN-PRD-MDM.md).

---

## Prasyarat Lingkungan

- PHP `>= 8.2` (ekstensi `pdo_mysql`, `pdo_sqlite`, `mbstring`, `openssl`, `curl`)
- Composer `>= 2.x`
- MySQL / MariaDB (mis. XAMPP)
- Node.js `>= 20.x` & npm
- Google Chrome versi terbaru (peramban pengujian sesuai PRD)

---

## Langkah Pemasangan dari Nol

1. **Salin berkas environment:**
   ```bash
   cp .env.example .env
   ```
2. **Pasang dependensi backend & frontend:**
   ```bash
   composer install
   npm install
   ```
3. **Buat kunci aplikasi:**
   ```bash
   php artisan key:generate
   ```
4. **Siapkan basis data MySQL:**
   Buat basis data `hris_putra_harapan` pada MySQL lokal (mis. melalui phpMyAdmin XAMPP), lalu pastikan kredensial pada `.env` sesuai:
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=hris_putra_harapan
   DB_USERNAME=root
   DB_PASSWORD=
   ```
5. **Jalankan migrasi dan seeder awal:**
   ```bash
   php artisan migrate --seed
   ```
6. **Bangun aset frontend dan jalankan server lokal:**
   ```bash
   npm run build
   php artisan serve
   ```
   Untuk mode pengembangan dengan *hot reload*:
   ```bash
   npm run dev
   ```
   Lalu buka `http://127.0.0.1:8000` di Google Chrome.

---

## Pengaturan Sumber Master Data (Mock vs MDM API)

Sumber data referensi pegawai dikendalikan melalui `.env` tanpa mengubah modul operasional HRIS:

### Mode Tiruan (Default Pengembangan Lokal)
```env
MDM_DRIVER=mock
```

### Mode REST API MDM (Read-Only — `/v1/units`, `/v1/guru`, `/v1/karyawan`)
```env
MDM_DRIVER=api
MDM_BASE_URL=https://mdm.putraharapan.my.id/api
MDM_API_TOKEN=sk-yayasan-ph-token-anda
MDM_TIMEOUT=10
```

Perintah bantu MDM:
```bash
# Cek koneksi baca-saja unit, guru (/v1/guru), dan karyawan (/v1/karyawan)
php artisan mdm:check

# Tautkan seluruh referensi Master Data ke tabel operasional pegawai HRIS (dan arsipkan dummy mock lama)
php artisan mdm:tautkan --arsipkan-mock
```

---

## Menjalankan Pengujian

```bash
php artisan test
```

---

## Peta Siklus Pengembangan (Prototyping — PRD Bagian 12)

- [x] **Siklus 0: Persiapan** — Kerangka Laravel + Inertia/shadcn, migrasi awal, adapter Master Data (`mock` & `api`), seeder *dummy*, dokumentasi.
- [x] **Siklus 1: Fondasi** — Autentikasi, RBAC & isolasi jenjang di backend, formulir pendaftaran pelamar, penerimaan, data operasional pegawai & arsip.
- [x] **Siklus 2: Riwayat** — Kontrak/SK, mutasi/promosi, pelanggaran, pelatihan, sertifikasi, pengakhiran hubungan kerja.
- [x] **Siklus 3: Penilaian (SAW)** — 6 katalog kriteria tertutup, skema jabatan & sub-kriteria dinamis (skala seragam `1–S`), EW & bobot manual 100%, layanan SAW murni, *snapshot* hasil & riwayat.
- [x] **Siklus 4: Penyempurnaan** — Kelola akun (`FR-04`), audit log (`FR-05`), target peningkatan (`FR-15`), linimasa riwayat (`FR-18`), ekspor CSV pembanding Excel (`FR-34`).
- [ ] **Evaluasi** — Uji fungsional & akses negatif (`TC-01`–`TC-17`), uji paritas Microsoft Excel (`P-01`–`P-10`, selisih `Vi ≤ 0,0001`), dan uji performa `100 kandidat × 10 kriteria < 3 detik`.
