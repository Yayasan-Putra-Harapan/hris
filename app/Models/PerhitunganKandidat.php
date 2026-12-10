<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class PerhitunganKandidat extends Model
{
    protected $table = 'perhitungan_kandidat';

    protected $fillable = [
        'perhitungan_id',
        'pegawai_id',
        'rujukan_master_id',
        'nama_kandidat',
        'vi',
        'peringkat',
    ];

    protected function casts(): array
    {
        return [
            'perhitungan_id' => 'integer',
            'pegawai_id' => 'integer',
            'rujukan_master_id' => 'integer',
            'vi' => 'float',
            'peringkat' => 'integer',
        ];
    }

    public function perhitungan(): BelongsTo
    {
        return $this->belongsTo(Perhitungan::class, 'perhitungan_id');
    }

    public function pegawai(): BelongsTo
    {
        return $this->belongsTo(Pegawai::class, 'pegawai_id');
    }

    public function detail(): HasMany
    {
        return $this->hasMany(PerhitunganDetail::class, 'perhitungan_kandidat_id')->orderBy('id');
    }
}
