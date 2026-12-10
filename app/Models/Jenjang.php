<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Jenjang extends Model
{
    protected $table = 'jenjang';

    protected $fillable = [
        'kode',
        'nama',
        'mdm_unit_id',
        'aktif',
    ];

    protected function casts(): array
    {
        return [
            'mdm_unit_id' => 'integer',
            'aktif' => 'boolean',
        ];
    }

    public function jabatan(): HasMany
    {
        return $this->hasMany(Jabatan::class, 'jenjang_id');
    }

    public function pegawai(): HasMany
    {
        return $this->hasMany(Pegawai::class, 'jenjang_id');
    }
}
