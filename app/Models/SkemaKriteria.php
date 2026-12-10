<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SkemaKriteria extends Model
{
    protected $table = 'skema_kriteria';

    protected $fillable = [
        'skema_id',
        'kriteria_id',
        'bobot',
        'urutan',
    ];

    protected function casts(): array
    {
        return [
            'skema_id' => 'integer',
            'kriteria_id' => 'integer',
            'bobot' => 'float',
            'urutan' => 'integer',
        ];
    }

    public function skema(): BelongsTo
    {
        return $this->belongsTo(SkemaJabatan::class, 'skema_id');
    }

    public function kriteria(): BelongsTo
    {
        return $this->belongsTo(Kriteria::class, 'kriteria_id');
    }

    public function tingkat(): HasMany
    {
        return $this->hasMany(SkemaTingkat::class, 'skema_kriteria_id')
            ->orderBy('urutan_tingkat');
    }

    public function riwayatBobot(): HasMany
    {
        return $this->hasMany(RiwayatBobot::class, 'skema_kriteria_id')
            ->orderByDesc('waktu')
            ->orderByDesc('id');
    }
}
