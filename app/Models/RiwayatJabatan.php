<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RiwayatJabatan extends Model
{
    protected $table = 'riwayat_jabatan';

    protected $fillable = [
        'pegawai_id',
        'jabatan_lama_id',
        'jabatan_baru_id',
        'unit_lama',
        'unit_baru',
        'jenis_perubahan',
        'tanggal_efektif',
        'tanggal_selesai',
        'sk_id',
        'keterangan',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'jabatan_lama_id' => 'integer',
            'jabatan_baru_id' => 'integer',
            'sk_id' => 'integer',
            'tanggal_efektif' => 'date',
            'tanggal_selesai' => 'date',
            'diarsipkan_pada' => 'datetime',
        ];
    }

    public function pegawai(): BelongsTo
    {
        return $this->belongsTo(Pegawai::class, 'pegawai_id');
    }

    public function jabatanLama(): BelongsTo
    {
        return $this->belongsTo(Jabatan::class, 'jabatan_lama_id');
    }

    public function jabatanBaru(): BelongsTo
    {
        return $this->belongsTo(Jabatan::class, 'jabatan_baru_id');
    }

    public function kontrakSk(): BelongsTo
    {
        return $this->belongsTo(KontrakSk::class, 'sk_id');
    }

    public function scopeAktif(Builder $query): Builder
    {
        return $query->whereNull('diarsipkan_pada');
    }
}
