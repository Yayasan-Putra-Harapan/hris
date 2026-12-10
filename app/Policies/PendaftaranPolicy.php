<?php

namespace App\Policies;

use App\Models\Pendaftaran;
use App\Models\User;

/**
 * Kebijakan akses data pelamar dan penerimaan sesuai Matriks 4.2 PRD:
 * - Kepala Sekolah: R, U (jenjangnya saja, tanpa tambah internal & tanpa arsip)
 * - Ketua SDM: C, R, U, D (semua jenjang)
 * - Pimpinan Yayasan: C, R, U, D (semua jenjang)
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
        return $user->aktif && $user->hasAllJenjangAccess();
    }

    public function update(User $user, Pendaftaran $pendaftaran): bool
    {
        return $user->aktif && $user->canAccessJenjang($pendaftaran->jenjang_id);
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
