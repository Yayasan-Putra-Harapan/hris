<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiwayatBobot extends Model
{
    protected $table = 'riwayat_bobot';

    protected $fillable = [
        'skema_kriteria_id',
        'bobot_lama',
        'bobot_baru',
        'diubah_oleh',
        'waktu',
    ];

    protected function casts(): array
    {
        return [
            'skema_kriteria_id' => 'integer',
            'bobot_lama' => 'float',
            'bobot_baru' => 'float',
            'diubah_oleh' => 'integer',
            'waktu' => 'datetime',
        ];
    }

    public function skemaKriteria(): BelongsTo
    {
        return $this->belongsTo(SkemaKriteria::class, 'skema_kriteria_id');
    }

    public function pelaku(): BelongsTo
    {
        return $this->belongsTo(User::class, 'diubah_oleh');
    }
}
