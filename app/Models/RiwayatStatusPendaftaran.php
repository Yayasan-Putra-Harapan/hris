<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiwayatStatusPendaftaran extends Model
{
    protected $table = 'riwayat_status_pendaftaran';

    protected $fillable = [
        'pendaftaran_id',
        'status_lama',
        'status_baru',
        'catatan',
        'diubah_oleh',
        'diubah_pada',
    ];

    protected function casts(): array
    {
        return [
            'pendaftaran_id' => 'integer',
            'diubah_oleh' => 'integer',
            'diubah_pada' => 'datetime',
        ];
    }

    public function pendaftaran(): BelongsTo
    {
        return $this->belongsTo(Pendaftaran::class, 'pendaftaran_id');
    }

    public function pelaku(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diubah_oleh');
    }
}
