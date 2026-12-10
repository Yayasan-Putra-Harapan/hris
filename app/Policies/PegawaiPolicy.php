<?php

namespace App\Policies;

use App\Models\Pegawai;
use App\Models\User;

/**
 * Kebijakan akses data operasional pegawai sesuai Matriks 4.2 PRD:
 * - Kepala Sekolah: C, R, U (jenjangnya saja, tanpa arsip)
 * - Ketua SDM: C, R, U, D (semua jenjang)
 * - Pimpinan Yayasan: C, R, U, D (semua jenjang)
 */
class PegawaiPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->aktif && $user->peran !== null;
    }

    public function view(User $user, Pegawai $pegawai): bool 
    {
        return $user->aktif && $user->canAccessJenjang($pegawai->jenjang_id);
    }

    public function create(User $user): bool
    {
        return $user->aktif && $user->peran !== null;
    }

    public function createForJenjang(User $user, int $jenjangId): bool
    {
        return $user->aktif && $user->canAccessJenjang($jenjangId);
    }

    public function update(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canAccessJenjang($pegawai->jenjang_id);
    }

    /**
     * Mengedit biodata pegawai (sinkron ke MDM & HRIS) diperbolehkan untuk
     * Ketua SDM (semua jenjang), Pimpinan Yayasan (semua jenjang), dan Kepala Sekolah (jenjangnya saja).
     */
    public function updateBiodata(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canAccessJenjang($pegawai->jenjang_id);
    }

    public function archive(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canArchive();
    }
}
