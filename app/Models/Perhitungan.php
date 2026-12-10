<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Perhitungan extends Model
{
    protected $table = 'perhitungan';

    protected $fillable = [
        'skema_id',
        'jabatan_id',
        'jenjang_id',
        'nama_jabatan',
        'nama_jenjang',
        'mode_bobot',
        'dijalankan_oleh',
        'waktu',
        'catatan',
        'status_persetujuan',
        'disetujui_oleh',
        'disetujui_pada',
        'catatan_persetujuan',
    ];

    protected function casts(): array
    {
        return [
            'skema_id' => 'integer',
            'jabatan_id' => 'integer',
            'jenjang_id' => 'integer',
            'dijalankan_oleh' => 'integer',
            'disetujui_oleh' => 'integer',
            'waktu' => 'datetime',
            'disetujui_pada' => 'datetime',
        ];
    }

    public function skema(): BelongsTo
    {
        return $this->belongsTo(SkemaJabatan::class, 'skema_id');
    }

    public function jabatan(): BelongsTo
    {
        return $this->belongsTo(Jabatan::class, 'jabatan_id');
    }

    public function jenjang(): BelongsTo
    {
        return $this->belongsTo(Jenjang::class, 'jenjang_id');
    }

    public function pelaksana(): BelongsTo
    {
        return $this->belongsTo(User::class, 'dijalankan_oleh');
    }

    public function penyetuju(): BelongsTo
    {
        return $this->belongsTo(User::class, 'disetujui_oleh');
    }

    public function kandidat(): HasMany
    {
        return $this->hasMany(PerhitunganKandidat::class, 'perhitungan_id')
            ->orderBy('peringkat')
            ->orderByDesc('vi')
            ->orderBy('id');
    }

    public function scopeForUser(Builder $query, User $user): Builder
    {
        if ($user->hasAllJenjangAccess()) {
            return $query;
        }

        return $query->where('jenjang_id', $user->jenjang_id);
    }
}
