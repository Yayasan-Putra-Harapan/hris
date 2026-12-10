<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/**
 * Katalog kriteria bawaan (tertutup, 6 kriteria — FR-20).
 */
class Kriteria extends Model
{
    protected $table = 'kriteria';

    protected $fillable = [
        'kode',
        'nama',
        'jenis',
        'sumber_data',
        'tipe_pencocokan',
        'deskripsi',
    ];
}
