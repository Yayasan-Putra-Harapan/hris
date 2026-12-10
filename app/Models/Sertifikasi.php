<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Sertifikasi extends Model
{
    protected $table = 'sertifikasi';

    protected $fillable = [
        'pegawai_id',
        'jenis',
        'nomor',
        'tanggal_terbit',
        'masa_berlaku',
        'status',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'tanggal_terbit' => 'date',
            'masa_berlaku' => 'date',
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

    /**
     * Status efektif sertifikasi (FR-16): jika masa_berlaku sudah terlewati,
     * otomatis dianggap kedaluwarsa meskipun status tersimpan sebelumnya "berlaku".
     */
    public function effectiveStatus(): string
    {
        if ($this->status === 'kedaluwarsa') {
            return 'kedaluwarsa';
        }

        if ($this->masa_berlaku !== null && $this->masa_berlaku->isPast()) {
            return 'kedaluwarsa';
        }

        return $this->status;
    }
}
