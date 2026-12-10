<?php

namespace App\Models;

use App\Enums\StatusPendaftaran;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Pendaftaran extends Model
{
    protected $table = 'pendaftaran';

    protected $fillable = [
        'nama_pelamar',
        'kontak',
        'telepon',
        'email',
        'pendidikan_terakhir',
        'jenjang_id',
        'posisi',
        'status',
        'tanggal_daftar',
        'pegawai_id',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'jenjang_id' => 'integer',
            'pegawai_id' => 'integer',
            'status' => StatusPendaftaran::class,
            'tanggal_daftar' => 'date',
            'diarsipkan_pada' => 'datetime',
        ];
    }

    public function jenjang(): BelongsTo
    {
        return $this->belongsTo(Jenjang::class, 'jenjang_id');
    }

    public function pegawai(): BelongsTo
    {
        return $this->belongsTo(Pegawai::class, 'pegawai_id');
    }

    public function berkas(): HasMany
    {
        return $this->hasMany(BerkasPendaftaran::class, 'pendaftaran_id');
    }

    public function riwayatStatus(): HasMany
    {
        return $this->hasMany(RiwayatStatusPendaftaran::class, 'pendaftaran_id')
            ->orderByDesc('diubah_pada')
            ->orderByDesc('id');
    }

    public function scopeAktif(Builder $query): Builder
    {
        return $query->whereNull('diarsipkan_pada');
    }

    public function scopeArsip(Builder $query): Builder
    {
        return $query->whereNotNull('diarsipkan_pada');
    }

    public function scopeForUser(Builder $query, User $user): Builder
    {
        if ($user->hasAllJenjangAccess()) {
            return $query;
        }

        return $query->where('jenjang_id', $user->jenjang_id);
    }
}
