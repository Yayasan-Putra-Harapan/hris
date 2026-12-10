<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Pelatihan extends Model
{
    protected $table = 'pelatihan';

    protected $fillable = [
        'pegawai_id',
        'nama',
        'penyelenggara',
        'tanggal_mulai',
        'tanggal_selesai',
        'jam',
        'status',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'tanggal_mulai' => 'date',
            'tanggal_selesai' => 'date',
            'jam' => 'integer',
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
