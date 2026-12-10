<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Jabatan extends Model
{
    protected $table = 'jabatan';

    protected $fillable = [
        'jenjang_id',
        'nama',
        'is_kepala_sekolah',
        'aktif',
    ];

    protected function casts(): array
    {
        return [
            'jenjang_id' => 'integer',
            'is_kepala_sekolah' => 'boolean',
            'aktif' => 'boolean',
        ];
    }

    public function jenjang(): BelongsTo
    {
        return $this->belongsTo(Jenjang::class, 'jenjang_id');
    }
}
