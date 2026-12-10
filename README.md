# HRIS Yayasan Pendidikan Putra Harapan

Aplikasi web **Human Resource Information System (HRIS)** untuk Yayasan Pendidikan Putra Harapan yang terintegrasi dengan Master Data Management (MDM) serta dilengkapi Sistem Pendukung Keputusan metode **Simple Additive Weighting (SAW)** untuk rekomendasi promosi jabatan.

## Fitur Utama

- **Rekrutmen & Penerimaan:** Formulir pendaftaran pelamar publik (`/pendaftaran`), unggah berkas persyaratan, alur seleksi searah (*Terdaftar → Seleksi Administrasi → Wawancara → Diterima / Ditolak*), kontak pelamar via WhatsApp & Gmail Web, serta konversi pelamar diterima langsung menjadi pegawai (sinkron ke MDM).
- **Kepegawaian & Master Data (MDM):** Manajemen data guru dan karyawan terintegrasi REST API MDM, tambah/edit biodata pegawai, cetak biodata siap cetak (A4), serta **Plotting Guru Pengampu Mata Pelajaran**.
- **Operasional SDM Lintas Pegawai:** Menu terpisah maupun tab per pegawai untuk **Kontrak & SK** (sinkron otomatis ke status kepegawaian + pengingat kontrak H-30), **Mutasi & Promosi**, **Pelatihan & Target Kompetensi**, **Sertifikasi**, **Pelanggaran**, dan **Pengakhiran Kerja**.
- **Rekomendasi Promosi Jabatan (SAW):** Konfigurasi skema kriteria & sub-kriteria dinamis, pembobotan *Equal Weighting* / manual, perhitungan SAW dengan *snapshot* hasil tetap, serta ekspor CSV ke Microsoft Excel.
- **Hak Akses & Audit:** Pembatasan akses per peran (**Ketua SDM**, **Pimpinan Yayasan**, **Kepala Sekolah** per jenjang), manajemen pengguna, dan log audit aktivitas.

## Teknologi

- **Backend:** Laravel 12 (PHP 8.2+)
- **Database:** MySQL / MariaDB
- **Frontend:** Inertia.js, React, TypeScript, Tailwind CSS, shadcn/ui

## Instalasi Lokal

1. Salin berkas environment dan pasang dependensi:
   ```bash
   cp .env.example .env
   composer install
   npm install
   php artisan key:generate
   ```

2. Buat database MySQL `hris_putra_harapan` lalu sesuaikan pengaturan `DB_*` di `.env`:
   ```env
   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=hris_putra_harapan
   DB_USERNAME=root
   DB_PASSWORD=
   ```

3. Jalankan migrasi, seeder awal, dan build frontend:
   ```bash
   php artisan migrate --seed
   npm run build
   php artisan serve
   ```
   Akses aplikasi di `http://127.0.0.1:8000` (gunakan `npm run dev` untuk mode pengembangan).

## Konfigurasi Master Data (MDM)

Atur sumber Master Data melalui `.env`:

- **Mode Lokal / Mock (tanpa server MDM):**
  ```env
  MDM_DRIVER=mock
  ```
- **Mode API MDM:**
  ```env
  MDM_DRIVER=api
  MDM_BASE_URL=https://mdm.putraharapan.my.id/api
  MDM_API_TOKEN=token-bearer-mdm-anda
  MDM_TIMEOUT=10
  ```

Perintah bantu:
```bash
php artisan mdm:check                     # Cek koneksi ke API MDM
php artisan mdm:tautkan --arsipkan-mock   # Sinkronkan tautan pegawai dari MDM
```

## Akun Uji Lokal

Kata sandi default seluruh akun uji: `password123`

| Peran | Email | Cakupan |
| --- | --- | --- |
| Ketua SDM | `sdm@putraharapan.id` | Semua jenjang |
| Pimpinan Yayasan | `pimpinan@putraharapan.id` | Semua jenjang |
| Kepala Sekolah SD | `kepsek.sd@putraharapan.id` | Khusus jenjang SD |
| Kepala Sekolah SMP | `kepsek.smp@putraharapan.id` | Khusus jenjang SMP |
| Kepala Sekolah SMA | `kepsek.sma@putraharapan.id` | Khusus jenjang SMA |

## Pengujian

```bash
php artisan test
```
