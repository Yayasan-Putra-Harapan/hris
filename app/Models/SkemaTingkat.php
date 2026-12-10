<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class SkemaTingkat extends Model
{
    protected $table = 'skema_tingkat';

    protected $fillable = [
        'skema_kriteria_id',
        'urutan_tingkat',
        'label',
        'aturan_pencocokan',
        'nilai',
    ];

    protected function casts(): array
    {
        return [
            'skema_kriteria_id' => 'integer',
            'urutan_tingkat' => 'integer',
            'aturan_pencocokan' => 'array',
            'nilai' => 'float',
        ];
    }

    public function skemaKriteria(): BelongsTo
    {
        return $this->belongsTo(SkemaKriteria::class, 'skema_kriteria_id');
    }
}
