<?php

namespace App\Services\Saw;

use App\Models\Pegawai;
use App\Models\SkemaJabatan;
use App\Models\SkemaKriteria;
use App\Models\SkemaTingkat;
use App\Services\EmployeeMetricsService;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\MasterDataLinkService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/**
 * Mengambil nilai rating kandidat dari data HRIS dan mencocokkannya dengan
 * tingkat sub-kriteria pada skema jabatan sebelum perhitungan SAW dijalankan (FR-27, FR-28).
 */
class CandidateRatingService
{
    public function __construct(
        private readonly EmployeeMetricsService $metricsService,
    ) {}

    /**
     * @param  Collection<int, Pegawai>  $candidates
     * @param  array<int, EmployeeReferenceData>  $masterMap
     * @return array{
     *     all_complete: bool,
     *     incomplete_count: int,
     *     rows: list<array{
     *         pegawai_id: int,
     *         rujukan_master_id: int,
     *         nama: string,
     *         jenjang_kode: string,
     *         lengkap: bool,
     *         missing_reasons: list<string>,
     *         cells: array<string, array{
     *             kode: string,
     *             nilai_mentah_label: string,
     *             tingkat_label: string|null,
     *             nilai: float|null,
     *             lengkap: bool,
     *             alasan: string|null
     *         }>
     *     }>
     * }
     */
    public function evaluateCandidates(
        SkemaJabatan $skema,
        Collection $candidates,
        array $masterMap = [],
        ?CarbonImmutable $referenceDate = null
    ): array {
        $skema->loadMissing(['skemaKriteria.kriteria', 'skemaKriteria.tingkat']);

        $rows = [];
        $incompleteCount = 0;

        foreach ($candidates as $pegawai) {
            $metrics = $this->metricsService->summarize($pegawai, $referenceDate);
            $master = $masterMap[$pegawai->rujukan_master_id] ?? null;
            $nama = $master?->nama ?? "Pegawai Rujukan #{$pegawai->rujukan_master_id}";

            $cells = [];
            $missingReasons = [];

            foreach ($skema->skemaKriteria as $skemaKriteria) {
                $kode = $skemaKriteria->kriteria->kode;
                [$rawValue, $rawLabel] = $this->extractRawMetric($kode, $metrics);

                if ($rawValue === null) {
                    $reason = "Data {$skemaKriteria->kriteria->nama} belum dilengkapi.";
                    $missingReasons[] = $reason;
                    $cells[$kode] = [
                        'kode' => $kode,
                        'nilai_mentah_label' => 'Belum diisi',
                        'tingkat_label' => null,
                        'nilai' => null,
                        'lengkap' => false,
                        'alasan' => $reason,
                    ];

                    continue;
                }

                $matchedLevel = $this->matchLevel($skemaKriteria, $rawValue, $metrics);

                if ($matchedLevel === null) {
                    $reason = "Nilai {$skemaKriteria->kriteria->nama} ({$rawLabel}) tidak cocok dengan tingkat sub-kriteria mana pun.";
                    $missingReasons[] = $reason;
                    $cells[$kode] = [
                        'kode' => $kode,
                        'nilai_mentah_label' => $rawLabel,
                        'tingkat_label' => null,
                        'nilai' => null,
                        'lengkap' => false,
                        'alasan' => $reason,
                    ];

                    continue;
                }

                $cells[$kode] = [
                    'kode' => $kode,
                    'nilai_mentah_label' => $rawLabel,
                    'tingkat_label' => $matchedLevel->label,
                    'nilai' => (float) $matchedLevel->nilai,
                    'lengkap' => true,
                    'alasan' => null,
                ];
            }

            $lengkap = count($missingReasons) === 0;
            if (! $lengkap) {
                $incompleteCount++;
            }

            $rows[] = [
                'pegawai_id' => $pegawai->id,
                'rujukan_master_id' => $pegawai->rujukan_master_id,
                'nama' => $nama,
                'jenjang_kode' => $pegawai->jenjang->kode,
                'lengkap' => $lengkap,
                'missing_reasons' => $missingReasons,
                'cells' => $cells,
            ];
        }

        return [
            'all_complete' => $incompleteCount === 0,
            'incomplete_count' => $incompleteCount,
            'rows' => $rows,
        ];
    }

    /**
     * @param  array<string, mixed>  $metrics
     * @return array{0: int|float|string|null, 1: string}
     */
    private function extractRawMetric(string $kode, array $metrics): array
    {
        return match ($kode) {
            'lama_kerja' => [
                (float) $metrics['lama_kerja_tahun'],
                "{$metrics['lama_kerja_label']} ({$metrics['lama_kerja_tahun']} th)",
            ],
            'pendidikan_terakhir' => [
                MasterDataLinkService::normalizePendidikan(
                    is_string($metrics['pendidikan_terakhir']) ? $metrics['pendidikan_terakhir'] : null
                ),
                (string) ($metrics['pendidikan_terakhir'] ?: 'Belum diisi'),
            ],
            'pelatihan' => [
                (int) $metrics['jumlah_pelatihan_selesai'],
                "{$metrics['jumlah_pelatihan_selesai']} pelatihan ({$metrics['total_jam_pelatihan']} jam)",
            ],
            'sertifikasi' => $this->extractCertificationStatus($metrics),
            'riwayat_pelanggaran' => $this->extractViolationStatus($metrics),
            'pengalaman_jabatan' => [
                (float) $metrics['masa_menjabat_tahun'],
                "{$metrics['masa_menjabat_label']} ({$metrics['masa_menjabat_tahun']} th)",
            ],
            default => [null, 'Tidak dikenal'],
        };
    }

    /**
     * @param  array<string, mixed>  $metrics
     * @return array{0: string, 1: string}
     */
    private function extractCertificationStatus(array $metrics): array
    {
        if ((int) $metrics['sertifikasi_berlaku_count'] > 0) {
            return ['berlaku', "Berlaku ({$metrics['sertifikasi_berlaku_count']})"];
        }

        if ((int) $metrics['sertifikasi_kedaluwarsa_count'] > 0) {
            return ['kedaluwarsa', "Kedaluwarsa ({$metrics['sertifikasi_kedaluwarsa_count']})"];
        }

        return ['tidak_ada', 'Belum memiliki sertifikasi'];
    }

    /**
     * @param  array<string, mixed>  $metrics
     * @return array{0: string, 1: string}
     */
    private function extractViolationStatus(array $metrics): array
    {
        $jumlah = (int) $metrics['jumlah_pelanggaran'];
        if ($jumlah === 0) {
            return ['tidak_ada', '0 pelanggaran (Bersih)'];
        }

        $terberat = (string) ($metrics['pelanggaran_terberat'] ?? 'ringan');

        return [$terberat, "{$jumlah} pelanggaran (terberat: {$terberat})"];
    }

    /**
     * @param  array<string, mixed>  $metrics
     */
    private function matchLevel(SkemaKriteria $skemaKriteria, int|float|string $rawValue, array $metrics): ?SkemaTingkat
    {
        foreach ($skemaKriteria->tingkat as $level) {
            $rule = $level->aturan_pencocokan ?? [];
            $type = $rule['type'] ?? $skemaKriteria->kriteria->tipe_pencocokan;

            if ($type === 'range') {
                // Jika pelanggaran dikonfigurasi memakai rentang angka, cocokkan jumlah pelanggaran.
                $numeric = $skemaKriteria->kriteria->kode === 'riwayat_pelanggaran'
                    ? (float) $metrics['jumlah_pelanggaran']
                    : (float) $rawValue;

                $min = array_key_exists('min', $rule) && $rule['min'] !== null && $rule['min'] !== '' ? (float) $rule['min'] : null;
                $max = array_key_exists('max', $rule) && $rule['max'] !== null && $rule['max'] !== '' ? (float) $rule['max'] : null;
                $maxInclusive = (bool) ($rule['max_inclusive'] ?? false);

                $meetsMin = $min === null || $numeric >= $min;
                $meetsMax = $max === null || ($maxInclusive ? $numeric <= $max : $numeric < $max);

                if ($meetsMin && $meetsMax) {
                    return $level;
                }
            } elseif ($type === 'category') {
                $allowed = array_map(
                    fn ($v) => mb_strtolower(trim((string) $v)),
                    (array) ($rule['values'] ?? [])
                );

                if (in_array(mb_strtolower(trim((string) $rawValue)), $allowed, true)) {
                    return $level;
                }
            }
        }

        return null;
    }
}
