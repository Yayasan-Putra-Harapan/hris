<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class SkemaJabatan extends Model
{
    protected $table = 'skema_jabatan';

    protected $fillable = [
        'jabatan_id',
        'jenjang_id',
        'skala_maks',
        'mode_bobot',
        'aktif',
        'dibuat_oleh',
    ];

    protected function casts(): array
    {
        return [
            'jabatan_id' => 'integer',
            'jenjang_id' => 'integer',
            'skala_maks' => 'integer',
            'aktif' => 'boolean',
            'dibuat_oleh' => 'integer',
        ];
    }

    public function jabatan(): BelongsTo
    {
        return $this->belongsTo(Jabatan::class, 'jabatan_id');
    }

    public function jenjang(): BelongsTo
    {
        return $this->belongsTo(Jenjang::class, 'jenjang_id');
    }

    public function pembuat(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dibuat_oleh');
    }

    public function skemaKriteria(): HasMany
    {
        return $this->hasMany(SkemaKriteria::class, 'skema_id')
            ->orderBy('urutan')
            ->orderBy('id');
    }
}
