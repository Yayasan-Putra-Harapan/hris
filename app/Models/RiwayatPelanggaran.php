<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiwayatPelanggaran extends Model
{
    protected $table = 'riwayat_pelanggaran';

    protected $fillable = [
        'pegawai_id',
        'jenis',
        'tingkat',
        'sanksi',
        'tanggal',
        'keterangan',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'tanggal' => 'date',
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
