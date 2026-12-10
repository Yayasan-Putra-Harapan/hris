<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BerkasPendaftaran extends Model
{
    protected $table = 'berkas_pendaftaran';

    protected $fillable = [
        'pendaftaran_id',
        'jenis',
        'nama_asli',
        'lokasi_berkas',
        'ukuran_byte',
    ];

    protected function casts(): array
    {
        return [
            'pendaftaran_id' => 'integer',
            'ukuran_byte' => 'integer',
        ];
    }

    public function pendaftaran(): BelongsTo
    {
        return $this->belongsTo(Pendaftaran::class, 'pendaftaran_id');
    }
}
