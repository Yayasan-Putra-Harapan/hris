# Catatan Penyesuaian Implementasi PRD v1.0 — Integrasi Master Data Management (MDM)

Dokumen ini mencatat penyesuaian implementasi terhadap **PRD HRIS dengan Metode SAW untuk Rekomendasi Promosi Jabatan pada Yayasan Pendidikan (Draf v1.0)** sehubungan dengan tersedianya dokumentasi resmi REST API Master Data Management (MDM). Seluruh kebutuhan asli PRD v1.0 tetap dipertahankan.

---

## 1. Latar Belakang Perubahan

Pada PRD v1.0:
- **Asumsi A2** dan **Bagian 2.2 (Non-Tujuan)** mengasumsikan subsistem Master Data belum tersedia, sehingga referensi pegawai pada prototipe hanya memakai tabel tiruan (*mock*) melalui lapisan penghubung (`FR-07`, `NFR-09`).

Kondisi terbaru:
- Dokumentasi REST API MDM Yayasan Pendidikan Putra Harapan Purwokerto (OpenAPI `3.1.0`, v1.0.0) telah tersedia pada `https://mdm.putraharapan.my.id/docs/api#/`.

---

## 2. Penyesuaian Arsitektur yang Diterapkan

Lapisan penghubung (*adapter*) tetap dipertahankan sepenuhnya sesuai `FR-07` dan `NFR-09`, dengan menyediakan **dua implementasi** untuk kontrak `App\Services\MasterData\Contracts\EmployeeReferenceReader`:

1. **`MockEmployeeReferenceReader` (`MDM_DRIVER=mock`)**
   - Membaca data tiruan dari tabel `referensi_pegawai_mock` dan `jenjang`.
   - Menjadi default pengembangan lokal dan pengujian otomatis agar pengembangan tetap berjalan tanpa ketergantungan jaringan atau token.
2. **`MdmApiEmployeeReferenceReader` (`MDM_DRIVER=api`)**
   - Menggunakan Laravel HTTP Client dengan autentikasi **Laravel Sanctum Bearer Token** dari environment (`MDM_API_TOKEN`).
   - Bersifat **hanya baca (`GET` saja)**; HRIS tidak pernah mengirim permintaan tulis (`POST`/`PUT`/`PATCH`/`DELETE`) ke MDM.

### Batas Kepemilikan Data (PRD 8.1)
- Identitas dasar pegawai (`nip`, `nuptk`, `nik`, `nama`, `jenis_kelamin`, `tempat_lahir`, `tanggal_lahir`, `telepon`, `email`, `alamat`, `foto_url`), unit, dan peran dasar tetap menjadi tanggung jawab Master Data.
- Tabel operasional `pegawai` di database HRIS **hanya menyimpan satu kolom rujukan unik (`rujukan_master_id`)** yang merujuk pada `KaryawanResource.id`, tanpa menyalin ulang identitas dasar pegawai.
- Data operasional dan historis (pendaftaran, SK/kontrak, mutasi/promosi, pelanggaran, pelatihan, sertifikasi, pengakhiran kerja, skema SAW, dan *snapshot* perhitungan) tetap disimpan di database HRIS.

---

## 3. Pemetaan Endpoint & Skema OpenAPI MDM yang Digunakan

Base URL resmi: `https://mdm.putraharapan.my.id/api` (dapat diarahkan via `MDM_BASE_URL` di `.env`, mis. `https://gevano.my.id/api`).

| Kebutuhan HRIS | Endpoint Resmi MDM | Skema Response OpenAPI | Catatan |
| --- | --- | --- | --- |
| Daftar referensi guru | `GET /v1/guru` | Paginated `KaryawanResource` (`data`, `links`, `meta`) | Menelusuri `meta.last_page` melalui `?page=`. |
| Detail satu referensi guru | `GET /v1/guru/{guru}` | `{ data: KaryawanResource }` | Fallback untuk pencarian ID bila tidak ditemukan di `/v1/karyawan/{id}`. |
| Daftar referensi karyawan | `GET /v1/karyawan` | Paginated `KaryawanResource` (`data`, `links`, `meta`) | Menelusuri `meta.last_page` melalui `?page=`. |
| Detail satu referensi karyawan | `GET /v1/karyawan/{karyawan}` | `{ data: KaryawanResource }` | Mengembalikan `null` saat `404` di kedua endpoint. |
| Daftar referensi unit/jenjang | `GET /v1/units` | Paginated `UnitResource` (`data`, `links`, `meta`) | Enum jenjang resmi: `TPA`, `PG`, `TK`, `SD`, `SMP`, `SMA`, `BOARDING`. |
| Detail satu unit | `GET /v1/units/{unit}` | `{ data: UnitResource }` | Mengembalikan `null` saat `404`. |
| Daftar referensi kelas & mapel | `GET /v1/kelas`, `GET /v1/mata-pelajaran` | Paginated `KelasResource` & `MataPelajaranResource` | Digunakan untuk filter mata pelajaran dan form plotting guru pengampu (di-cache 5 menit). |
| Daftar & plotting guru pengampu | `GET /v1/guru-mapel`, `POST /v1/guru-mapel`, `DELETE /v1/guru-mapel/{id}` | Paginated `GuruMapelResource` / `GuruMapelRequest` | Penyesuaian terverifikasi atas kebutuhan Ketua SDM (pencarian guru per mapel & plotting langsung dari HRIS ke MDM tanpa duplikasi tabel di HRIS). |
| Tambah guru / karyawan baru | `POST /v1/guru` (khusus kategori Guru) atau `POST /v1/karyawan` (khusus kategori Karyawan) | `KaryawanRequest` → `{ data: KaryawanResource }` | Dipanggil tepat 1 kali sesuai kategori (tidak ganda) saat SDM menambah pegawai baru di `/pegawai` atau menerima pelamar menjadi pegawai (`FR-10`), lalu ID MDM langsung ditautkan ke `pegawai.rujukan_master_id` tanpa menyalin identitas dasar ke DB HRIS. |

> **Penyesuaian Terverifikasi (Integrasi Tulis Resmi ke API MDM):** Database HRIS tetap mempertahankan batas kepemilikan data PRD 8.1 (*single source of truth* identitas dasar, unit, kelas, dan mapel tetap berada di database MDM — tabel `pegawai` HRIS tetap hanya menyimpan `rujukan_master_id` dan atribut operasional). Atas kebutuhan alur kerja Ketua SDM dan kesepakatan pengelola MDM, HRIS memanfaatkan REST API resmi MDM melalui kontrak terpisah `GuruMapelGateway` (`/v1/guru-mapel`) dan `EmployeeMasterWriter` (`POST /v1/guru` atau `POST /v1/karyawan`), seluruhnya dengan validasi jenjang di backend, audit log, dan implementasi `mock` terisolasi untuk pengujian otomatis.

> **Pemisahan Guru & Karyawan serta Deduplikasi Peran Ganda:** Pada pembaruan API MDM terbaru, data **Guru** (`GET /v1/guru`) dan **Karyawan** (`GET /v1/karyawan`) dipisahkan ke dua endpoint dengan skema `KaryawanResource` yang sama (menyertakan `role` utama dan daftar `roles[]`). Pegawai dengan peran ganda (mis. `roles: ["guru", "staf"]`) dapat muncul pada kedua endpoint dengan `id` yang sama. `MdmApiEmployeeReferenceReader::allEmployees()` menggabungkan kedua endpoint secara baca-saja, melakukan deduplikasi berdasarkan `id`, dan menandai kategori `guru`, `karyawan`, atau `guru_dan_karyawan`.

> **Penautan Data Operasional HRIS (`php artisan mdm:tautkan`):** Untuk menautkan data referensi MDM aktif ke tabel operasional `pegawai` (melalui `rujukan_master_id` tanpa menyalin identitas dasar), tersedia layanan `MasterDataLinkService`, perintah CLI `php artisan mdm:tautkan --arsipkan-mock`, serta tombol **Tautkan dari Master Data** pada halaman `/referensi` (khusus Ketua SDM & Pimpinan Yayasan). Teks bebas `pendidikan_terakhir` dari MDM (mis. `"S2 Pendidikan Matematika"`) dinormalkan otomatis ke daftar baku HRIS (`S3`, `S2`, `S1`, `D3`, `SMA/MA/SMK/MAK`).

> **Catatan Jabatan Struktural:** OpenAPI MDM saat ini tidak menyediakan endpoint referensi jabatan struktural (`jabatan`), melainkan hanya atribut `role` / `roles` pada karyawan (`guru`, `pustakawan`, `musyrif`, `ketua_yayasan`, `kepala_sekolah`, `staf`). Oleh karena itu, referensi jabatan struktural per jenjang (`FR-06`) tetap dikelola pada tabel `jabatan` di HRIS.

---

## 4. Penyempurnaan Skala Sub-Kriteria Seragam (Catatan Revisi PRD Bagian 6.2)

Pada PRD v1.0 Bagian 6.2, rumus awal `Benefit: k_j - t + 1` dan `Cost: t` menimbulkan bias rentang normalisasi (*scale compression*) apabila jumlah tingkat (`k_j`) antar kriteria berbeda (mis. kriteria 2 tingkat memiliki lantai normalisasi `0,50`, sedangkan kriteria 8 tingkat memiliki lantai `0,125`).

Sebagai penyempurnaan anti-bias tanpa mengubah kebebasan jumlah tingkat (`FR-22`) maupun aturan batas bawah `≥ 1` (`BR-02`), setiap `skema_jabatan` menyediakan pengaturan **skala rating seragam `1` s.d. `S`** (`skala_maks`, dapat diatur mis. `1–2`, `1–3`, `1–5`, `1–10`, default `1–5`):
- **Benefit:** `x_ij = 1 + ((k_j - t) / (k_j - 1)) × (S - 1)`
- **Cost:** `x_ij = 1 + ((t - 1) / (k_j - 1)) × (S - 1)`

Dengan demikian seluruh kriteria dalam satu skema (baik *benefit* maupun *cost*, berapapun jumlah tingkatnya) selalu memiliki rentang nilai `[1, S]` dan rentang normalisasi seragam `[1/S, 1,00]`. Ketika `k_j = S = 5`, hasilnya identik persis dengan bilangan bulat `5, 4, 3, 2, 1` pada contoh PRD Bagian 6.2 dan 6.6.

---

## 5. Daftar Pertanyaan Terbuka PRD Bagian 14 (Belum Diputuskan)

Seluruh butir berikut **belum memiliki keputusan bisnis permanen** dan ditandai untuk konfirmasi dosen pembimbing, yayasan, dan pemegang Master Data sebelum dikunci pada siklus terkait:

1. Siapa yang berhak mengubah kriteria dan sub-kriteria (selain bobot) — *PRD #2, Matriks 4.2 tanda `*`*.
2. Pembagian kewenangan promosi struktural jenjang & promosi kepala sekolah — *PRD #3, #4, #5*.
3. Pemisahan konfigurasi bobot per jenjang dan jabatan — *PRD #6*.
4. Autentikasi lokal Laravel vs *Single Sign-On* (SSO) proyek besar — *PRD #7, Asumsi A3*.
5. Mekanisme akun pelamar (formulir tanpa akun vs memiliki akun) — *PRD #7, Asumsi A7*.
6. Cara penentuan kandidat promosi (dipilih manual vs seluruh pegawai aktif di jenjang) — *PRD #8, Asumsi A5*.
7. Syarat kelayakan kandidat (apakah menjadi syarat wajib atau cukup kriteria pengalaman jabatan) — *PRD #9*.
8. Penggunaan penilaian kinerja sebagai kriteria (modul belum tersedia) — *PRD #10*.
9. Istilah resmi "Ketua SDM" atau "Kepala SDM" serta pengelola akun pengguna — *PRD #12, #13*.
