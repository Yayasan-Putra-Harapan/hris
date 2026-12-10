<?php

namespace App\Policies;

use App\Models\Pendaftaran;
use App\Models\User;

/**
 * Kebijakan akses data pelamar dan penerimaan:
 * - SDM / Kepsek per Jenjang: R, U (jenjangnya saja, tanpa tambah internal & tanpa arsip)
 * - SDM Yayasan: C, R, U, D (semua jenjang)
 * - Pimpinan Yayasan: R saja (monitoring semua jenjang)
 * - Admin: C, R, U, D (otoritas penuh semua jenjang)
 */
class PendaftaranPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->aktif && $user->peran !== null;
    }

    public function view(User $user, Pendaftaran $pendaftaran): bool
    {
        return $user->aktif && $user->canAccessJenjang($pendaftaran->jenjang_id);
    }

    public function create(User $user): bool
    {
        return $user->aktif && $user->canManageMasterResources();
    }

    public function update(User $user, Pendaftaran $pendaftaran): bool
    {
        return $user->aktif && $user->canManageOperational() && $user->canAccessJenjang($pendaftaran->jenjang_id);
    }

    public function archive(User $user, Pendaftaran $pendaftaran): bool
    {
        return $user->aktif && $user->canArchive();
    }

    public function downloadFile(User $user, Pendaftaran $pendaftaran): bool
    {
        return $this->view($user, $pendaftaran);
    }
}
