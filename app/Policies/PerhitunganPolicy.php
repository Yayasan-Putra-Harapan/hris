<?php

namespace App\Policies;

use App\Models\Jabatan;
use App\Models\Perhitungan;
use App\Models\User;

/**
 * Matriks 4.2 PRD — Rekomendasi SAW & Riwayat Hasil:
 * - Jalankan SAW:
 *   - Kepala Sekolah: jabatan struktural (non-kepsek) di jenjangnya.
 *   - Ketua SDM: jabatan kepala sekolah.
 *   - Pimpinan Yayasan: TIDAK BOLEH menjalankan perhitungan SAW (TC-17).
 * - Lihat hasil & riwayat:
 *   - Kepala Sekolah: hasil jenjangnya saja.
 *   - Ketua SDM & Pimpinan Yayasan: semua hasil.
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
        return $user->aktif && ($user->isKepalaSekolah() || $user->isKetuaSdm());
    }

    public function runForJabatan(User $user, Jabatan $jabatan): bool
    {
        if (! $user->aktif || $user->peran === null) {
            return false;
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
}
