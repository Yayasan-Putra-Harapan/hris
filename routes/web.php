<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\SsoController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\GuruMapelController;
use App\Http\Controllers\JabatanController;
use App\Http\Controllers\OperasionalSdmController;
use App\Http\Controllers\PegawaiController;
use App\Http\Controllers\PendaftaranController;
use App\Http\Controllers\PenggunaAuditController;
use App\Http\Controllers\PublicPendaftaranController;
use App\Http\Controllers\ReferensiController;
use App\Http\Controllers\RekomendasiSawController;
use App\Http\Controllers\RiwayatKepegawaianController;
use App\Http\Controllers\RiwayatPerhitunganController;
use App\Http\Controllers\SkemaJabatanController;
use Illuminate\Support\Facades\Route;

// Arahkan root sesuai status autentikasi (FR-01: halaman internal tidak dapat dibuka tanpa masuk).
Route::get('/', [AuthController::class, 'home'])->name('home');

// Formulir pendaftaran pelamar (FR-08, publik tanpa hak akses internal — Asumsi A7).
Route::get('/pendaftaran', [PublicPendaftaranController::class, 'create'])->name('public.pendaftaran.create');
Route::post('/pendaftaran', [PublicPendaftaranController::class, 'store'])->name('public.pendaftaran.store');

// Autentikasi pengguna internal (lokal & Single Sign-On OpenID Connect).
Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->name('login.store');
});

// Endpoint Single Sign-On (OIDC Authorization Code Flow) Yayasan Putra Harapan
Route::get('/auth/redirect', [SsoController::class, 'redirect'])->name('sso.redirect');
Route::get('/auth/callback', [SsoController::class, 'callback'])->name('sso.callback');

// Seluruh halaman internal dilindungi autentikasi & status akun aktif (FR-01, FR-02, FR-03).
Route::middleware(['auth', 'active'])->group(function () {
    Route::post('/logout', [AuthController::class, 'logout'])->name('logout');

    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/referensi', [ReferensiController::class, 'index'])->name('referensi.index');

    // Plotting Guru Pengampu Mata Pelajaran terintegrasi MDM (/v1/guru-mapel)
    Route::get('/plotting-guru', [GuruMapelController::class, 'index'])->name('guru-mapel.index');
    Route::post('/guru-mapel', [GuruMapelController::class, 'store'])->name('guru-mapel.store');
    Route::delete('/guru-mapel/{guruMapelId}', [GuruMapelController::class, 'destroy'])->name('guru-mapel.destroy');

    // Daftar & Pengelolaan Jabatan Struktural Sekolah (HRIS)
    Route::get('/jabatan', [JabatanController::class, 'index'])->name('jabatan.index');
    Route::post('/jabatan', [JabatanController::class, 'store'])->name('jabatan.store');
    Route::put('/jabatan/{jabatan}', [JabatanController::class, 'update'])->name('jabatan.update');

    // Menu Operasional SDM Lintas Pegawai (FR-12 s.d. FR-17)
    Route::get('/kontrak-sk', [OperasionalSdmController::class, 'kontrakSk'])->name('operasional.kontrak-sk');
    Route::get('/mutasi-promosi', [OperasionalSdmController::class, 'mutasiPromosi'])->name('operasional.mutasi-promosi');
    Route::get('/pelatihan', [OperasionalSdmController::class, 'pelatihan'])->name('operasional.pelatihan');
    Route::get('/sertifikasi', [OperasionalSdmController::class, 'sertifikasi'])->name('operasional.sertifikasi');
    Route::get('/pelanggaran', [OperasionalSdmController::class, 'pelanggaran'])->name('operasional.pelanggaran');
    Route::get('/pengakhiran-kerja', [OperasionalSdmController::class, 'pengakhiranKerja'])->name('operasional.pengakhiran-kerja');

    // Modul Pelamar & Penerimaan (FR-08, FR-09, FR-10, FR-19)
    Route::get('/pelamar', [PendaftaranController::class, 'index'])->name('pelamar.index');
    Route::post('/pelamar', [PendaftaranController::class, 'store'])->name('pelamar.store');
    Route::get('/pelamar/{pendaftaran}', [PendaftaranController::class, 'show'])->name('pelamar.show');
    Route::get('/pelamar/{pendaftaran}/berkas/{berkas}', [PendaftaranController::class, 'downloadBerkas'])->name('pelamar.berkas.download');
    Route::patch('/pelamar/{pendaftaran}/status', [PendaftaranController::class, 'updateStatus'])->name('pelamar.status.update');
    Route::post('/pelamar/{pendaftaran}/terima-pegawai', [PendaftaranController::class, 'convertToPegawai'])->name('pelamar.convert');
    Route::post('/pelamar/{pendaftaran}/arsip', [PendaftaranController::class, 'archive'])->name('pelamar.archive');

    // Modul Pegawai Operasional (FR-11, FR-19)
    Route::get('/pegawai', [PegawaiController::class, 'index'])->name('pegawai.index');
    Route::get('/pegawai/tambah', [PegawaiController::class, 'create'])->name('pegawai.create');
    Route::post('/pegawai', [PegawaiController::class, 'store'])->name('pegawai.store');
    Route::post('/pegawai/buat-mdm', [PegawaiController::class, 'storeToMasterData'])->name('pegawai.store-mdm');
    Route::get('/pegawai/{pegawai}', [PegawaiController::class, 'show'])->name('pegawai.show');
    Route::get('/pegawai/{pegawai}/biodata', [PegawaiController::class, 'biodata'])->name('pegawai.biodata');
    Route::put('/pegawai/{pegawai}/biodata', [PegawaiController::class, 'updateBiodata'])->name('pegawai.biodata.update');
    Route::get('/pegawai/{pegawai}/ubah', [PegawaiController::class, 'edit'])->name('pegawai.edit');
    Route::put('/pegawai/{pegawai}', [PegawaiController::class, 'update'])->name('pegawai.update');
    Route::post('/pegawai/{pegawai}/arsip', [PegawaiController::class, 'archive'])->name('pegawai.archive');

    // Modul Riwayat Kepegawaian Siklus 2 (FR-12 s.d. FR-17 & FR-19)
    Route::prefix('/pegawai/{pegawai}')->name('pegawai.riwayat.')->group(function () {
        // FR-12: Kontrak & SK
        Route::post('/kontrak-sk', [RiwayatKepegawaianController::class, 'storeKontrakSk'])->name('sk.store');
        Route::put('/kontrak-sk/{kontrakSk}', [RiwayatKepegawaianController::class, 'updateKontrakSk'])->name('sk.update');
        Route::get('/kontrak-sk/{kontrakSk}/berkas', [RiwayatKepegawaianController::class, 'downloadKontrakSk'])->name('sk.download');
        Route::post('/kontrak-sk/{kontrakSk}/arsip', [RiwayatKepegawaianController::class, 'archiveKontrakSk'])->name('sk.archive');

        // FR-13: Mutasi & Promosi Jabatan
        Route::post('/riwayat-jabatan', [RiwayatKepegawaianController::class, 'storeRiwayatJabatan'])->name('jabatan.store');
        Route::put('/riwayat-jabatan/{riwayatJabatan}', [RiwayatKepegawaianController::class, 'updateRiwayatJabatan'])->name('jabatan.update');
        Route::post('/riwayat-jabatan/{riwayatJabatan}/arsip', [RiwayatKepegawaianController::class, 'archiveRiwayatJabatan'])->name('jabatan.archive');

        // FR-14: Pelanggaran & Hukuman
        Route::post('/pelanggaran', [RiwayatKepegawaianController::class, 'storePelanggaran'])->name('pelanggaran.store');
        Route::put('/pelanggaran/{pelanggaran}', [RiwayatKepegawaianController::class, 'updatePelanggaran'])->name('pelanggaran.update');
        Route::post('/pelanggaran/{pelanggaran}/arsip', [RiwayatKepegawaianController::class, 'archivePelanggaran'])->name('pelanggaran.archive');

        // FR-15 (Must): Pelatihan
        Route::post('/pelatihan', [RiwayatKepegawaianController::class, 'storePelatihan'])->name('pelatihan.store');
        Route::put('/pelatihan/{pelatihan}', [RiwayatKepegawaianController::class, 'updatePelatihan'])->name('pelatihan.update');
        Route::post('/pelatihan/{pelatihan}/arsip', [RiwayatKepegawaianController::class, 'archivePelatihan'])->name('pelatihan.archive');

        // FR-16: Sertifikasi
        Route::post('/sertifikasi', [RiwayatKepegawaianController::class, 'storeSertifikasi'])->name('sertifikasi.store');
        Route::put('/sertifikasi/{sertifikasi}', [RiwayatKepegawaianController::class, 'updateSertifikasi'])->name('sertifikasi.update');
        Route::post('/sertifikasi/{sertifikasi}/arsip', [RiwayatKepegawaianController::class, 'archiveSertifikasi'])->name('sertifikasi.archive');

        // FR-15 (Should): Target Peningkatan Kompetensi
        Route::post('/target-peningkatan', [RiwayatKepegawaianController::class, 'storeTarget'])->name('target.store');
        Route::put('/target-peningkatan/{targetPeningkatan}', [RiwayatKepegawaianController::class, 'updateTarget'])->name('target.update');
        Route::post('/target-peningkatan/{targetPeningkatan}/arsip', [RiwayatKepegawaianController::class, 'archiveTarget'])->name('target.archive');

        // FR-17: Pengakhiran Hubungan Kerja (1:1 — khusus SDM Yayasan & Admin)
        Route::post('/pengakhiran', [RiwayatKepegawaianController::class, 'storePengakhiran'])->name('pengakhiran.store');
        Route::get('/pengakhiran/berkas', [RiwayatKepegawaianController::class, 'downloadPengakhiran'])->name('pengakhiran.download');
        Route::delete('/pengakhiran', [RiwayatKepegawaianController::class, 'cancelPengakhiran'])->name('pengakhiran.cancel');
    });

    // Modul Skema Jabatan & Pembobotan SAW (FR-20 s.d. FR-25)
    Route::get('/skema', [SkemaJabatanController::class, 'index'])->name('skema.index');
    Route::get('/skema/{jabatan}', [SkemaJabatanController::class, 'show'])->name('skema.show');
    Route::post('/skema/{jabatan}/kriteria', [SkemaJabatanController::class, 'syncKriteria'])->name('skema.kriteria.sync');
    Route::put('/skema/{jabatan}/skala', [SkemaJabatanController::class, 'updateSkala'])->name('skema.skala.update');
    Route::put('/skema/{jabatan}/kriteria/{skemaKriteria}/tingkat', [SkemaJabatanController::class, 'updateTingkat'])->name('skema.tingkat.update');
    Route::put('/skema/{jabatan}/bobot', [SkemaJabatanController::class, 'updateBobot'])->name('skema.bobot.update');
    Route::post('/skema/{jabatan}/bobot/reset-ew', [SkemaJabatanController::class, 'resetEqualWeights'])->name('skema.bobot.reset-ew');

    // Modul Rekomendasi SAW (FR-26 s.d. FR-31) — hanya Kepala Sekolah & Ketua SDM (Pimpinan Yayasan 403)
    Route::get('/rekomendasi', [RekomendasiSawController::class, 'create'])->name('rekomendasi.create');
    Route::post('/rekomendasi', [RekomendasiSawController::class, 'store'])->name('rekomendasi.store');

    // Modul Riwayat Hasil SAW & Persetujuan Pimpinan Yayasan / Admin
    Route::get('/riwayat-saw', [RiwayatPerhitunganController::class, 'index'])->name('riwayat-saw.index');
    Route::get('/riwayat-saw/{perhitungan}', [RiwayatPerhitunganController::class, 'show'])->name('riwayat-saw.show');
    Route::get('/riwayat-saw/{perhitungan}/ekspor-csv', [RiwayatPerhitunganController::class, 'exportCsv'])->name('riwayat-saw.export-csv');
    Route::patch('/riwayat-saw/{perhitungan}/persetujuan', [RiwayatPerhitunganController::class, 'updateApproval'])->name('riwayat-saw.approve');

    // Sinkronisasi Tautan MDM — khusus SDM Yayasan & Admin
    Route::middleware('role:ketua_sdm,admin')->group(function () {
        Route::post('/referensi/tautkan', [ReferensiController::class, 'syncMasterData'])->name('referensi.sync-mdm');
    });

    // Modul Pengguna & Audit Log — khusus Admin saja
    Route::middleware('role:admin')->group(function () {
        Route::get('/pengguna-audit', [PenggunaAuditController::class, 'index'])->name('pengguna-audit.index');
        Route::post('/pengguna-audit/pengguna', [PenggunaAuditController::class, 'store'])->name('pengguna-audit.users.store');
        Route::put('/pengguna-audit/pengguna/{user}', [PenggunaAuditController::class, 'update'])->name('pengguna-audit.users.update');
        Route::patch('/pengguna-audit/pengguna/{user}/status', [PenggunaAuditController::class, 'toggleStatus'])->name('pengguna-audit.users.toggle');
    });
});
