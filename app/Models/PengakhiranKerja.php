<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PengakhiranKerja extends Model
{
    protected $table = 'pengakhiran_kerja';

    protected $fillable = [
        'pegawai_id',
        'jenis',
        'tanggal',
        'nomor_sk',
        'keterangan',
        'nama_berkas_asli',
        'lokasi_berkas',
        'dicatat_oleh',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'tanggal' => 'date',
            'dicatat_oleh' => 'integer',
        ];
    }

    public function pegawai(): BelongsTo
    {
        return $this->belongsTo(Pegawai::class, 'pegawai_id');
    }

    public function pencatat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dicatat_oleh');
    }
}
