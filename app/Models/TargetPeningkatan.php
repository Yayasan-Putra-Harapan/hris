<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class TargetPeningkatan extends Model
{
    protected $table = 'target_peningkatan';

    protected $fillable = [
        'pegawai_id',
        'target',
        'target_selesai',
        'progres',
        'status',
        'catatan',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'target_selesai' => 'date',
            'progres' => 'integer',
            'diarsipkan_pada' => 'datetime',
        ];
    }

    public function pegawai(): BelongsTo
    {
        return $this->belongsTo(Pegawai::class, 'pegawai_id');
    }

    public function scopeAktif(Builder $query): Builder
    {
        return $query->whereNull('diarsipkan_pada');
    }
}
