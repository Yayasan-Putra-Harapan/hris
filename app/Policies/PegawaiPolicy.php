<?php

namespace App\Policies;

use App\Models\Pegawai;
use App\Models\User;

/**
 * Kebijakan akses data operasional & biodata pegawai:
 * - SDM / Kepsek per Jenjang: C, R, U (jenjangnya saja, tanpa arsip)
 * - SDM Yayasan: C, R, U, D (semua jenjang)
 * - Pimpinan Yayasan: R saja (lihat semua jenjang & cetak biodata; tanpa edit/arsip)
 * - Admin: C, R, U, D (otoritas penuh semua jenjang)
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
        return $user->aktif && $user->canManageOperational();
    }

    public function createForJenjang(User $user, int $jenjangId): bool
    {
        return $user->aktif && $user->canManageOperational() && $user->canAccessJenjang($jenjangId);
    }

    public function update(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canManageOperational() && $user->canAccessJenjang($pegawai->jenjang_id);
    }

    /**
     * Mengedit biodata pegawai (sinkron ke MDM & HRIS) diperbolehkan untuk
     * Admin, SDM Yayasan (semua jenjang), dan SDM / Kepsek per Jenjang (jenjangnya saja).
     * Pimpinan Yayasan bersifat monitoring (hanya lihat & cetak biodata).
     */
    public function updateBiodata(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canManageOperational() && $user->canAccessJenjang($pegawai->jenjang_id);
    }

    public function archive(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canArchive();
    }

    /**
     * Pencatatan dan pembatalan Pengakhiran Hubungan Kerja (FR-17)
     * hanya diperbolehkan bagi SDM Yayasan dan Admin.
     * SDM / Kepsek per Jenjang dan Pimpinan Yayasan hanya dapat melihat & mengunduh berkasnya.
     */
    public function terminate(User $user, Pegawai $pegawai): bool
    {
        return $user->aktif && $user->canArchive();
    }
}
