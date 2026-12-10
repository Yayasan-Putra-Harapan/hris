<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Collection;

/**
 * Data operasional pegawai pada subsistem HRIS (PRD 8.2).
 * Identitas dasar tetap berada di Master Data dan dirujuk lewat rujukan_master_id.
 */
class Pegawai extends Model
{
    protected $table = 'pegawai';

    protected $fillable = [
        'rujukan_master_id',
        'jenjang_id',
        'status_kepegawaian',
        'tanggal_mulai_kerja',
        'pendidikan_terakhir',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'rujukan_master_id' => 'integer',
            'jenjang_id' => 'integer',
            'tanggal_mulai_kerja' => 'date',
            'diarsipkan_pada' => 'datetime',
        ];
    }

    public function jenjang(): BelongsTo
    {
        return $this->belongsTo(Jenjang::class, 'jenjang_id');
    }

    public function pendaftaran(): HasOne
    {
        return $this->hasOne(Pendaftaran::class, 'pegawai_id');
    }

    public function kontrakSk(): HasMany
    {
        return $this->hasMany(KontrakSk::class, 'pegawai_id')
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id');
    }

    public function riwayatJabatan(): HasMany
    {
        return $this->hasMany(RiwayatJabatan::class, 'pegawai_id')
            ->orderByDesc('tanggal_efektif')
            ->orderByDesc('id');
    }

    public function riwayatPelanggaran(): HasMany
    {
        return $this->hasMany(RiwayatPelanggaran::class, 'pegawai_id')
            ->orderByDesc('tanggal')
            ->orderByDesc('id');
    }

    public function pelatihan(): HasMany
    {
        return $this->hasMany(Pelatihan::class, 'pegawai_id')
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id');
    }

    public function targetPeningkatan(): HasMany
    {
        return $this->hasMany(TargetPeningkatan::class, 'pegawai_id')
            ->orderByDesc('target_selesai')
            ->orderByDesc('id');
    }

    public function sertifikasi(): HasMany
    {
        return $this->hasMany(Sertifikasi::class, 'pegawai_id')
            ->orderByDesc('tanggal_terbit')
            ->orderByDesc('id');
    }

    public function pengakhiranKerja(): HasOne
    {
        return $this->hasOne(PengakhiranKerja::class, 'pegawai_id');
    }

    public function scopeAktif(Builder $query): Builder
    {
        return $query->whereNull('diarsipkan_pada');
    }

    public function scopeArsip(Builder $query): Builder
    {
        return $query->whereNotNull('diarsipkan_pada');
    }

    /**
     * FR-17: Pegawai yang aktif (tidak diarsipkan) dan belum memiliki catatan pengakhiran kerja.
     * Hanya pegawai yang memenuhi scope ini yang dapat dipilih sebagai kandidat promosi SAW.
     */
    public function scopeKandidatAktif(Builder $query): Builder
    {
        return $query
            ->whereNull('diarsipkan_pada')
            ->whereDoesntHave('pengakhiranKerja');
    }

    public function scopeForUser(Builder $query, User $user): Builder
    {
        if ($user->hasAllJenjangAccess()) {
            return $query;
        }

        return $query->where('jenjang_id', $user->jenjang_id);
    }

    public function isNonaktif(): bool
    {
        return $this->diarsipkan_pada !== null || $this->pengakhiranKerja()->exists();
    }

    /**
     * Daftar riwayat jabatan struktural yang sedang aktif dijabat pegawai pada tanggal acuan.
     *
     * @return Collection<int, RiwayatJabatan>
     */
    public function activeJabatanList(?Carbon $referenceDate = null): Collection
    {
        $today = ($referenceDate ?? now())->copy()->startOfDay();

        $records = $this->relationLoaded('riwayatJabatan')
            ? $this->riwayatJabatan
            : $this->riwayatJabatan()->aktif()->with('jabatanBaru.jenjang')->get();

        return $records
            ->filter(function (RiwayatJabatan $rj) use ($today): bool {
                if ($rj->diarsipkan_pada !== null || $rj->jabatan_baru_id === null) {
                    return false;
                }
                if ($rj->tanggal_efektif !== null && $rj->tanggal_efektif->copy()->startOfDay()->gt($today)) {
                    return false;
                }

                return $rj->tanggal_selesai === null
                    || $rj->tanggal_selesai->copy()->startOfDay()->gte($today);
            })
            ->sortByDesc(fn (RiwayatJabatan $rj): array => [
                $rj->tanggal_efektif?->format('Y-m-d') ?? '0000-00-00',
                $rj->id,
            ])
            ->values();
    }

    /**
     * Jabatan struktural aktif utama (terbaru) yang sedang diemban pegawai.
     */
    public function currentJabatan(?Carbon $referenceDate = null): ?RiwayatJabatan
    {
        return $this->activeJabatanList($referenceDate)->first();
    }
}
