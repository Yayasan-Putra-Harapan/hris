<?php

namespace App\Policies;

use App\Models\Jabatan;
use App\Models\Perhitungan;
use App\Models\User;

/**
 * Kebijakan akses Rekomendasi SAW, Riwayat Hasil, dan Persetujuan:
 * - Jalankan SAW:
 *   - SDM / Kepsek per Jenjang: jabatan struktural (non-kepsek) di jenjangnya.
 *   - SDM Yayasan: jabatan kepala sekolah (semua jenjang).
 *   - Admin: semua jabatan di semua jenjang (otoritas penuh).
 *   - Pimpinan Yayasan: TIDAK menjalankan SAW; berwenang MENYETUJUI / MENOLAK hasil SAW.
 * - Lihat hasil & ekspor CSV:
 *   - SDM / Kepsek per Jenjang: hasil jenjangnya saja.
 *   - SDM Yayasan, Pimpinan Yayasan, Admin: semua hasil.
 */
class PerhitunganPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->aktif && $user->peran !== null;
    }

    public function view(User $user, Perhitungan $perhitungan): bool
    {
        if (! $user->aktif || $user->peran === null) {
            return false;
        }

        return $user->canAccessJenjang($perhitungan->jenjang_id);
    }

    public function accessRunner(User $user): bool
    {
        return $user->aktif && $user->canRunSaw();
    }

    public function runForJabatan(User $user, Jabatan $jabatan): bool
    {
        if (! $user->aktif || $user->peran === null) {
            return false;
        }

        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isPimpinanYayasan()) {
            return false;
        }

        if ($user->isKetuaSdm()) {
            return (bool) $jabatan->is_kepala_sekolah;
        }

        if ($user->isKepalaSekolah()) {
            return ! $jabatan->is_kepala_sekolah && $user->canAccessJenjang($jabatan->jenjang_id);
        }

        return false;
    }

    public function approve(User $user, Perhitungan $perhitungan): bool
    {
        return $user->aktif && $user->canApproveSaw();
    }
}
