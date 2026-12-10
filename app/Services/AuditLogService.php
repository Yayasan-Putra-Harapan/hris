<?php

namespace App\Services;

use App\Models\AuditLog;
use App\Models\User;

/**
 * Pencatatan audit log untuk tindakan penting: perubahan data, perubahan bobot,
 * pengelolaan akun, dan perhitungan SAW (FR-05 & NFR-04).
 */
class AuditLogService
{
    public static function record(?User $user, string $aksi, string $objek, ?string $detail = null): AuditLog
    {
        return AuditLog::create([
            'pengguna_id' => $user?->id,
            'aksi' => $aksi,
            'objek' => $objek,
            'detail' => $detail,
            'waktu' => now(),
        ]);
    }
}
