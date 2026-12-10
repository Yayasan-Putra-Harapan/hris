<?php

namespace App\Policies;

use App\Models\Jabatan;
use App\Models\User;

/**
 * Kebijakan akses Skema Jabatan (kriteria, sub-kriteria, bobot):
 * - SDM / Kepsek per Jenjang: C, R, U untuk jabatan struktural (non-kepsek) di jenjangnya.
 * - SDM Yayasan: C, R, U untuk jabatan kepala sekolah (semua jenjang).
 * - Admin: C, R, U untuk semua jabatan di semua jenjang.
 * - Pimpinan Yayasan: R (semua jenjang), tidak dapat mengubah skema.
 */
class SkemaJabatanPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->aktif && $user->peran !== null;
    }

    public function view(User $user, Jabatan $jabatan): bool
    {
        if (! $user->aktif || $user->peran === null) {
            return false;
        }

        return $user->canAccessJenjang($jabatan->jenjang_id);
    }

    public function manage(User $user, Jabatan $jabatan): bool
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
}
