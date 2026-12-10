<?php

namespace App\Models;

use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class KontrakSk extends Model
{
    public const WARNING_DAYS = 30;

    protected $table = 'kontrak_sk';

    protected $fillable = [
        'pegawai_id',
        'nomor_sk',
        'jenis',
        'tanggal_mulai',
        'tanggal_berakhir',
        'status',
        'nama_berkas_asli',
        'lokasi_berkas',
        'diarsipkan_pada',
    ];

    protected function casts(): array
    {
        return [
            'pegawai_id' => 'integer',
            'tanggal_mulai' => 'date',
            'tanggal_berakhir' => 'date',
            'diarsipkan_pada' => 'datetime',
        ];
    }

    public function pegawai(): BelongsTo
    {
        return $this->belongsTo(Pegawai::class, 'pegawai_id');
    }

    public function scopeAktif(Builder $query): Builder
    {
        return $query->whereNull('diarsipkan_pada');
    }

    /**
     * Sisa hari hingga tanggal berakhir untuk SK/kontrak berstatus aktif.
     * Nilai negatif berarti sudah melewati tanggal berakhir.
     */
    public function daysRemaining(?Carbon $referenceDate = null): ?int
    {
        if ($this->status !== 'aktif' || $this->tanggal_berakhir === null || $this->diarsipkan_pada !== null) {
            return null;
        }

        $today = ($referenceDate ?? now())->copy()->startOfDay();
        $end = $this->tanggal_berakhir->copy()->startOfDay();

        return (int) $today->diffInDays($end, false);
    }

    /**
     * Status peringatan masa berlaku kontrak:
     * - 'kadaluarsa'    : melewati tanggal berakhir
     * - 'akan_berakhir' : berakhir dalam <= 30 hari (H-30)
     * - null            : aman / tanpa batas akhir / sudah berakhir
     */
    public function expiryState(?Carbon $referenceDate = null): ?string
    {
        $days = $this->daysRemaining($referenceDate);
        if ($days === null) {
            return null;
        }

        if ($days < 0) {
            return 'kadaluarsa';
        }

        if ($days <= self::WARNING_DAYS) {
            return 'akan_berakhir';
        }

        return null;
    }

    /**
     * Menentukan apakah SK ini merupakan kontrak/SK status kepegawaian
     * (bukan SK jabatan struktural), agar penutupan kontrak lama tidak menutup SK jabatan.
     */
    public function isEmploymentStatusContract(): bool
    {
        $jenis = strtolower(trim($this->jenis));
        if (preg_match('/jabatan|struktural/', $jenis) === 1) {
            return false;
        }

        return preg_match('/kontrak|honorer|tetap|gtt|gty|ptt|pty|pkwt|pengangkatan/', $jenis) === 1
            || $this->tanggal_berakhir !== null;
    }
}
