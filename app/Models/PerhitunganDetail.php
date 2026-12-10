<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PerhitunganDetail extends Model
{
    protected $table = 'perhitungan_detail';

    protected $fillable = [
        'perhitungan_kandidat_id',
        'kode_kriteria',
        'kriteria',
        'jenis',
        'bobot',
        'nilai_mentah',
        'tingkat',
        'nilai',
        'normalisasi',
        'nilai_terbobot',
    ];

    protected function casts(): array
    {
        return [
            'perhitungan_kandidat_id' => 'integer',
            'bobot' => 'float',
            'nilai' => 'float',
            'normalisasi' => 'float',
            'nilai_terbobot' => 'float',
        ];
    }

    public function kandidat(): BelongsTo
    {
        return $this->belongsTo(PerhitunganKandidat::class, 'perhitungan_kandidat_id');
    }
}
