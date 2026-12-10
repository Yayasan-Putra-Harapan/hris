<?php

namespace App\Services\Saw;

/**
 * Layanan perhitungan SAW murni (pure service, tanpa ketergantungan basis data/tampilan).
 *
 * Mengikuti seluruh rumus & aturan bisnis pada Bagian 6 PRD v1.0:
 * - BR-01: Minimal 2 kandidat dan minimal 2 kriteria.
 * - BR-02: Nilai rating sub-kriteria dimulai dari 1 (aman dari pembagian nol pada cost).
 * - BR-03: Peringkat menurun menurut Vi; nilai seri mendapat peringkat sama lalu melompat (Excel RANK).
 * - BR-04: Perhitungan memakai presisi penuh (float64); pembulatan 4 desimal hanya pada tampilan.
 * - A6: Nilai max/min normalisasi dihitung dari kandidat dalam satu perhitungan.
 * - EW: Bobot awal sama rata w_j = 1 / n.
 */
class SawService
{
    private const WEIGHT_TOLERANCE = 1e-6;

    private const TIE_EPSILON = 1e-12;

    /**
     * Rumus nilai sub-kriteria dengan perskalaan seragam [1 .. S] (penyempurnaan PRD 6.2):
     * - Benefit: 1 + ((k_j - t) / (k_j - 1)) * (S - 1)
     * - Cost:    1 + ((t - 1)   / (k_j - 1)) * (S - 1)
     * dengan t = 1 untuk tingkat terbaik, k_j >= 2, dan S = scaleMax >= 2 (mis. 2, 3, 5, 10, 100).
     *
     * Memastikan seluruh kriteria pada satu skema memiliki rentang nilai konsisten [1, S]
     * sehingga rentang normalisasi [1/S, 1.00] seragam meskipun jumlah tingkat k_j berbeda-beda.
     */
    public static function subCriterionScore(int $totalLevels, int $orderT, string $jenis, int $scaleMax = 5): float
    {
        if ($scaleMax < 2) {
            throw new \InvalidArgumentException("Skala maksimum ({$scaleMax}) harus minimal 2.");
        }

        if ($totalLevels < 1 || $orderT < 1 || $orderT > $totalLevels) {
            throw new \InvalidArgumentException("Urutan tingkat ({$orderT}) harus berada antara 1 dan {$totalLevels}.");
        }

        if ($totalLevels === 1) {
            return match ($jenis) {
                'benefit' => (float) $scaleMax,
                'cost' => 1.0,
                default => throw new \InvalidArgumentException("Jenis kriteria tidak dikenal: {$jenis}."),
            };
        }

        $span = (float) ($scaleMax - 1);
        $steps = (float) ($totalLevels - 1);

        $score = match ($jenis) {
            'benefit' => 1.0 + (($totalLevels - $orderT) / $steps) * $span,
            'cost' => 1.0 + (($orderT - 1) / $steps) * $span,
            default => throw new \InvalidArgumentException("Jenis kriteria tidak dikenal: {$jenis}."),
        };

        return round($score, 6);
    }

    /**
     * Rumus Equal Weighting (PRD 6.3): w_j = 1 / n.
     *
     * @return list<float>
     */
    public static function equalWeights(int $criteriaCount): array
    {
        if ($criteriaCount < 2) {
            throw new \InvalidArgumentException('Minimal 2 kriteria diperlukan untuk pembobotan EW (BR-01).');
        }

        $weight = 1.0 / $criteriaCount;

        return array_fill(0, $criteriaCount, $weight);
    }

    /**
     * Menjalankan perhitungan SAW secara murni.
     *
     * @param  list<array{
     *     kode: string,
     *     nama: string,
     *     jenis: 'benefit'|'cost',
     *     bobot: float
     * }>  $criteria
     * @param  list<array{
     *     id: int|string,
     *     nama: string,
     *     ratings: array<string, int|float>
     * }>  $candidates
     * @return array{
     *     criteria: list<array{kode: string, nama: string, jenis: string, bobot: float, pembagi: float}>,
     *     results: list<array{
     *         id: int|string,
     *         nama: string,
     *         vi: float,
     *         vi_formatted: string,
     *         peringkat: int,
     *         details: array<string, array{
     *             kode: string,
     *             nama: string,
     *             jenis: string,
     *             bobot: float,
     *             nilai: float,
     *             normalisasi: float,
     *             nilai_terbobot: float
     *         }>
     *     }>
     * }
     */
    public function calculate(array $criteria, array $candidates): array
    {
        // BR-01: Minimal 2 kriteria dan minimal 2 kandidat.
        if (count($criteria) < 2) {
            throw new \InvalidArgumentException('Perhitungan SAW memerlukan minimal 2 kriteria (BR-01).');
        }

        if (count($candidates) < 2) {
            throw new \InvalidArgumentException('Perhitungan SAW memerlukan minimal 2 kandidat (BR-01).');
        }

        // Validasi bobot: non-negatif dan total = 1.0 (100%).
        $weightSum = 0.0;
        foreach ($criteria as $criterion) {
            $bobot = (float) $criterion['bobot'];
            if ($bobot < 0.0) {
                throw new \InvalidArgumentException("Bobot kriteria {$criterion['nama']} tidak boleh negatif.");
            }
            if (! in_array($criterion['jenis'], ['benefit', 'cost'], true)) {
                throw new \InvalidArgumentException("Jenis kriteria {$criterion['nama']} harus benefit atau cost.");
            }
            $weightSum += $bobot;
        }

        if (abs($weightSum - 1.0) > self::WEIGHT_TOLERANCE) {
            throw new \InvalidArgumentException(
                sprintf('Total bobot harus 100%% (1.0). Total saat ini: %.4f%%.', $weightSum * 100)
            );
        }

        // Validasi kelengkapan & BR-02 (nilai >= 1), sekaligus hitung max/min per kriteria dari kandidat (A6).
        $divisors = [];
        foreach ($criteria as $criterion) {
            $kode = $criterion['kode'];
            $values = [];

            foreach ($candidates as $candidate) {
                if (! array_key_exists($kode, $candidate['ratings']) || $candidate['ratings'][$kode] === null) {
                    throw new \InvalidArgumentException(
                        "Kandidat {$candidate['nama']} belum memiliki nilai pada kriteria {$criterion['nama']} (FR-28)."
                    );
                }

                $val = (float) $candidate['ratings'][$kode];
                if ($val < 1.0) {
                    throw new \InvalidArgumentException(
                        "Nilai rating kriteria {$criterion['nama']} harus minimal 1 (BR-02)."
                    );
                }

                $values[] = $val;
            }

            $divisors[$kode] = $criterion['jenis'] === 'benefit'
                ? max($values)
                : min($values);
        }

        // Hitung normalisasi (r_ij) dan nilai preferensi (V_i) dalam presisi penuh (BR-04).
        $computed = [];
        foreach ($candidates as $index => $candidate) {
            $vi = 0.0;
            $details = [];

            foreach ($criteria as $criterion) {
                $kode = $criterion['kode'];
                $bobot = (float) $criterion['bobot'];
                $xij = (float) $candidate['ratings'][$kode];
                $pembagi = $divisors[$kode];

                $rij = $criterion['jenis'] === 'benefit'
                    ? ($xij / $pembagi)
                    : ($pembagi / $xij);

                $terbobot = $bobot * $rij;
                $vi += $terbobot;

                $details[$kode] = [
                    'kode' => $kode,
                    'nama' => $criterion['nama'],
                    'jenis' => $criterion['jenis'],
                    'bobot' => $bobot,
                    'nilai' => $xij,
                    'normalisasi' => $rij,
                    'nilai_terbobot' => $terbobot,
                ];
            }

            $computed[] = [
                'id' => $candidate['id'],
                'nama' => $candidate['nama'],
                'original_index' => $index,
                'vi' => $vi,
                'vi_formatted' => number_format($vi, 4, '.', ''),
                'peringkat' => 0,
                'details' => $details,
            ];
        }

        // Urutkan menurun menurut Vi (stabil terhadap urutan awal bila seri).
        usort($computed, function (array $a, array $b): int {
            $diff = $b['vi'] - $a['vi'];
            if (abs($diff) > self::TIE_EPSILON) {
                return $diff > 0 ? 1 : -1;
            }

            return $a['original_index'] <=> $b['original_index'];
        });

        // Tetapkan peringkat mengikuti fungsi RANK Microsoft Excel (BR-03: seri melompat, mis. 1, 1, 3).
        $results = [];
        $prevVi = null;
        $currentRank = 0;

        foreach ($computed as $position => $row) {
            if ($prevVi === null || abs($row['vi'] - $prevVi) > self::TIE_EPSILON) {
                $currentRank = $position + 1;
                $prevVi = $row['vi'];
            }

            unset($row['original_index']);
            $row['peringkat'] = $currentRank;
            $results[] = $row;
        }

        $criteriaSummary = array_map(
            fn (array $criterion) => [
                'kode' => $criterion['kode'],
                'nama' => $criterion['nama'],
                'jenis' => $criterion['jenis'],
                'bobot' => (float) $criterion['bobot'],
                'pembagi' => $divisors[$criterion['kode']],
            ],
            $criteria
        );

        return [
            'criteria' => $criteriaSummary,
            'results' => $results,
        ];
    }
}
