<?php

namespace App\Services;

use App\Models\Pegawai;
use App\Models\RiwayatJabatan;
use App\Models\Sertifikasi;
use Carbon\CarbonImmutable;

/**
 * Menghitung ringkasan metrik operasional & riwayat seorang pegawai (FR-13, FR-15, FR-16, FR-17).
 * Juga disiapkan sebagai sumber nilai otomatis bagi layanan SAW pada Siklus 3.
 */
class EmployeeMetricsService
{
    /**
     * @return array{
     *     lama_kerja_tahun: float,
     *     lama_kerja_label: string,
     *     pendidikan_terakhir: string|null,
     *     jumlah_pelatihan_selesai: int,
     *     total_jam_pelatihan: int,
     *     sertifikasi_berlaku_count: int,
     *     sertifikasi_kedaluwarsa_count: int,
     *     jumlah_pelanggaran: int,
     *     pelanggaran_terberat: string|null,
     *     masa_menjabat_bulan: int,
     *     masa_menjabat_tahun: float,
     *     masa_menjabat_label: string,
     *     jumlah_riwayat_jabatan: int,
     *     kandidat_aktif: bool
     * }
     */
    public function summarize(Pegawai $pegawai, ?CarbonImmutable $referenceDate = null): array
    {
        $asOf = $referenceDate ?? CarbonImmutable::today();

        $pengakhiran = $pegawai->relationLoaded('pengakhiranKerja')
            ? $pegawai->pengakhiranKerja
            : $pegawai->pengakhiranKerja()->first();

        $effectiveEndDate = $pengakhiran?->tanggal
            ? CarbonImmutable::instance($pengakhiran->tanggal)
            : $asOf;

        // 1. Lama kerja (tahun)
        $lamaKerjaBulan = 0;
        if ($pegawai->tanggal_mulai_kerja) {
            $start = CarbonImmutable::instance($pegawai->tanggal_mulai_kerja);
            if ($start->lessThanOrEqualTo($effectiveEndDate)) {
                $lamaKerjaBulan = (int) $start->diffInMonths($effectiveEndDate);
            }
        }
        $lamaKerjaTahun = round($lamaKerjaBulan / 12, 2);

        // 2. Pelatihan selesai (FR-15)
        $pelatihanAktif = $pegawai->pelatihan()->aktif()->where('status', 'selesai')->get();
        $jumlahPelatihanSelesai = $pelatihanAktif->count();
        $totalJamPelatihan = (int) $pelatihanAktif->sum('jam');

        // 3. Sertifikasi (FR-16)
        $sertifikasiAktif = $pegawai->sertifikasi()->aktif()->get();
        $sertifikasiBerlaku = $sertifikasiAktif->filter(fn (Sertifikasi $s) => $s->effectiveStatus() === 'berlaku')->count();
        $sertifikasiKedaluwarsa = $sertifikasiAktif->filter(fn (Sertifikasi $s) => $s->effectiveStatus() === 'kedaluwarsa')->count();

        // 4. Pelanggaran (FR-14)
        $pelanggaranAktif = $pegawai->riwayatPelanggaran()->aktif()->get();
        $jumlahPelanggaran = $pelanggaranAktif->count();
        $tingkatOrder = ['ringan' => 1, 'sedang' => 2, 'berat' => 3];
        $pelanggaranTerberat = null;
        $maxScore = 0;
        foreach ($pelanggaranAktif as $item) {
            $score = $tingkatOrder[strtolower($item->tingkat)] ?? 0;
            if ($score > $maxScore) {
                $maxScore = $score;
                $pelanggaranTerberat = strtolower($item->tingkat);
            }
        }

        // 5. Masa menjabat struktural dari riwayat jabatan (FR-13)
        $riwayatJabatan = $pegawai->riwayatJabatan()
            ->aktif()
            ->orderBy('tanggal_efektif')
            ->orderBy('id')
            ->get();

        $masaMenjabatBulan = $this->calculateStructuralTenureMonths($riwayatJabatan, $effectiveEndDate);
        $masaMenjabatTahun = round($masaMenjabatBulan / 12, 2);

        return [
            'lama_kerja_tahun' => $lamaKerjaTahun,
            'lama_kerja_label' => $this->formatMonths($lamaKerjaBulan),
            'pendidikan_terakhir' => $pegawai->pendidikan_terakhir,
            'jumlah_pelatihan_selesai' => $jumlahPelatihanSelesai,
            'total_jam_pelatihan' => $totalJamPelatihan,
            'sertifikasi_berlaku_count' => $sertifikasiBerlaku,
            'sertifikasi_kedaluwarsa_count' => $sertifikasiKedaluwarsa,
            'jumlah_pelanggaran' => $jumlahPelanggaran,
            'pelanggaran_terberat' => $pelanggaranTerberat,
            'masa_menjabat_bulan' => $masaMenjabatBulan,
            'masa_menjabat_tahun' => $masaMenjabatTahun,
            'masa_menjabat_label' => $this->formatMonths($masaMenjabatBulan),
            'jumlah_riwayat_jabatan' => $riwayatJabatan->count(),
            'kandidat_aktif' => $pegawai->diarsipkan_pada === null && $pengakhiran === null,
        ];
    }

    /**
     * Menghitung total bulan menjabat pada jabatan struktural berdasarkan riwayat_jabatan (FR-13).
     *
     * @param  \Illuminate\Support\Collection<int, RiwayatJabatan>  $records
     */
    private function calculateStructuralTenureMonths($records, CarbonImmutable $effectiveEndDate): int
    {
        $totalMonths = 0;
        $count = $records->count();

        for ($i = 0; $i < $count; $i++) {
            /** @var RiwayatJabatan $current */
            $current = $records[$i];

            if ($current->jabatan_baru_id === null || ! $current->tanggal_efektif) {
                continue;
            }

            $start = CarbonImmutable::instance($current->tanggal_efektif);

            if ($current->tanggal_selesai) {
                $end = CarbonImmutable::instance($current->tanggal_selesai);
            } elseif (isset($records[$i + 1]) && $records[$i + 1]->tanggal_efektif) {
                $end = CarbonImmutable::instance($records[$i + 1]->tanggal_efektif);
            } else {
                $end = $effectiveEndDate;
            }

            if ($end->greaterThan($effectiveEndDate)) {
                $end = $effectiveEndDate;
            }

            if ($start->lessThanOrEqualTo($end)) {
                $totalMonths += (int) $start->diffInMonths($end);
            }
        }

        return $totalMonths;
    }

    private function formatMonths(int $totalMonths): string
    {
        if ($totalMonths <= 0) {
            return '0 bulan';
        }

        $years = intdiv($totalMonths, 12);
        $months = $totalMonths % 12;

        if ($years > 0 && $months > 0) {
            return "{$years} tahun {$months} bulan";
        }

        if ($years > 0) {
            return "{$years} tahun";
        }

        return "{$months} bulan";
    }
}
