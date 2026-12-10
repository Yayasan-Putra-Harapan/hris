<?php

namespace Tests\Unit;

use App\Services\Saw\SawService;
use InvalidArgumentException;
use PHPUnit\Framework\TestCase;

/**
 * Uji paritas perhitungan SAW terhadap Microsoft Excel (PRD Bagian 6 & 11.3: P-01 s.d. P-09)
 * serta uji performa 100 kandidat x 10 kriteria < 3 detik (NFR-05).
 *
 * Toleransi selisih Vi maksimal 0,0001 dan urutan peringkat harus sama persis (NFR-11).
 */
class SawParityExcelTest extends TestCase
{
    private const TOLERANCE = 0.0001;

    private SawService $saw;

    protected function setUp(): void
    {
        parent::setUp();
        $this->saw = new SawService;
    }

    public function test_p01_and_p06_prd_section_6_6_example_with_equal_weights_and_excel_rank_tie(): void
    {
        $weights = SawService::equalWeights(2);
        $this->assertEqualsWithDelta(0.5, $weights[0], 1e-12);
        $this->assertEqualsWithDelta(0.5, $weights[1], 1e-12);

        $criteria = [
            ['kode' => 'lama_kerja', 'nama' => 'Lama Kerja', 'jenis' => 'benefit', 'bobot' => $weights[0]],
            ['kode' => 'pendidikan', 'nama' => 'Pendidikan', 'jenis' => 'benefit', 'bobot' => $weights[1]],
        ];

        $candidates = [
            ['id' => 'A', 'nama' => 'Kandidat A', 'ratings' => ['lama_kerja' => 5, 'pendidikan' => 3]],
            ['id' => 'B', 'nama' => 'Kandidat B', 'ratings' => ['lama_kerja' => 4, 'pendidikan' => 4]],
            ['id' => 'C', 'nama' => 'Kandidat C', 'ratings' => ['lama_kerja' => 2, 'pendidikan' => 5]],
        ];

        $output = $this->saw->calculate($criteria, $candidates);
        $byId = collect($output['results'])->keyBy('id');

        // Contoh PRD 6.6: A=0.8000 (rank 1), B=0.8000 (rank 1), C=0.7000 (rank 3)
        $this->assertEqualsWithDelta(0.8000, $byId['A']['vi'], self::TOLERANCE);
        $this->assertSame('0.8000', $byId['A']['vi_formatted']);
        $this->assertSame(1, $byId['A']['peringkat']);

        $this->assertEqualsWithDelta(0.8000, $byId['B']['vi'], self::TOLERANCE);
        $this->assertSame('0.8000', $byId['B']['vi_formatted']);
        $this->assertSame(1, $byId['B']['peringkat']);

        $this->assertEqualsWithDelta(0.7000, $byId['C']['vi'], self::TOLERANCE);
        $this->assertSame('0.7000', $byId['C']['vi_formatted']);
        $this->assertSame(3, $byId['C']['peringkat']);
    }

    public function test_p02_four_criteria_equal_weighting_25_percent_each(): void
    {
        $weights = SawService::equalWeights(4);
        foreach ($weights as $w) {
            $this->assertEqualsWithDelta(0.25, $w, 1e-12);
        }

        $criteria = [
            ['kode' => 'c1', 'nama' => 'C1', 'jenis' => 'benefit', 'bobot' => $weights[0]],
            ['kode' => 'c2', 'nama' => 'C2', 'jenis' => 'benefit', 'bobot' => $weights[1]],
            ['kode' => 'c3', 'nama' => 'C3', 'jenis' => 'benefit', 'bobot' => $weights[2]],
            ['kode' => 'c4', 'nama' => 'C4', 'jenis' => 'benefit', 'bobot' => $weights[3]],
        ];

        $candidates = [
            ['id' => 1, 'nama' => 'K1', 'ratings' => ['c1' => 5, 'c2' => 4, 'c3' => 3, 'c4' => 2]],
            ['id' => 2, 'nama' => 'K2', 'ratings' => ['c1' => 3, 'c2' => 5, 'c3' => 4, 'c4' => 4]],
        ];

        // Excel: max = [5, 5, 4, 4]
        // K1: 0.25*(5/5 + 4/5 + 3/4 + 2/4) = 0.25*(1 + 0.8 + 0.75 + 0.5) = 0.7625
        // K2: 0.25*(3/5 + 5/5 + 4/4 + 4/4) = 0.25*(0.6 + 1 + 1 + 1) = 0.9000
        $output = $this->saw->calculate($criteria, $candidates);
        $byId = collect($output['results'])->keyBy('id');

        $this->assertEqualsWithDelta(0.9000, $byId[2]['vi'], self::TOLERANCE);
        $this->assertSame(1, $byId[2]['peringkat']);
        $this->assertEqualsWithDelta(0.7625, $byId[1]['vi'], self::TOLERANCE);
        $this->assertSame(2, $byId[1]['peringkat']);
    }

    public function test_p03_manual_weights_total_100_percent(): void
    {
        $criteria = [
            ['kode' => 'c1', 'nama' => 'C1', 'jenis' => 'benefit', 'bobot' => 0.40],
            ['kode' => 'c2', 'nama' => 'C2', 'jenis' => 'benefit', 'bobot' => 0.30],
            ['kode' => 'c3', 'nama' => 'C3', 'jenis' => 'benefit', 'bobot' => 0.20],
            ['kode' => 'c4', 'nama' => 'C4', 'jenis' => 'benefit', 'bobot' => 0.10],
        ];

        $candidates = [
            ['id' => 1, 'nama' => 'K1', 'ratings' => ['c1' => 5, 'c2' => 3, 'c3' => 4, 'c4' => 2]],
            ['id' => 2, 'nama' => 'K2', 'ratings' => ['c1' => 4, 'c2' => 5, 'c3' => 2, 'c4' => 4]],
        ];

        // Excel: max = [5, 5, 4, 4]
        // K1: 0.40*(5/5) + 0.30*(3/5) + 0.20*(4/4) + 0.10*(2/4) = 0.40 + 0.18 + 0.20 + 0.05 = 0.8300
        // K2: 0.40*(4/5) + 0.30*(5/5) + 0.20*(2/4) + 0.10*(4/4) = 0.32 + 0.30 + 0.10 + 0.10 = 0.8200
        $output = $this->saw->calculate($criteria, $candidates);
        $byId = collect($output['results'])->keyBy('id');

        $this->assertEqualsWithDelta(0.8300, $byId[1]['vi'], self::TOLERANCE);
        $this->assertSame(1, $byId[1]['peringkat']);
        $this->assertEqualsWithDelta(0.8200, $byId[2]['vi'], self::TOLERANCE);
        $this->assertSame(2, $byId[2]['peringkat']);
    }

    public function test_p04_mixed_sub_criteria_levels_2_5_and_8_with_uniform_scaling_prevent_bias(): void
    {
        // Skala seragam 1-5: berapa pun jumlah tingkat (2, 5, 8), rentang selalu [1 .. 5] -> normalisasi [0.20 .. 1.00]
        $this->assertEqualsWithDelta(5.0, SawService::subCriterionScore(2, 1, 'benefit', 5), 1e-6);
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(2, 2, 'benefit', 5), 1e-6);
        $this->assertEqualsWithDelta(5.0, SawService::subCriterionScore(5, 1, 'benefit', 5), 1e-6);
        $this->assertEqualsWithDelta(3.0, SawService::subCriterionScore(5, 3, 'benefit', 5), 1e-6);
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(5, 5, 'benefit', 5), 1e-6);
        $this->assertEqualsWithDelta(5.0, SawService::subCriterionScore(8, 1, 'benefit', 5), 1e-6);
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(8, 8, 'benefit', 5), 1e-6);

        // Skala seragam 1-3 dan 1-2 juga konsisten
        $this->assertEqualsWithDelta(3.0, SawService::subCriterionScore(2, 1, 'benefit', 3), 1e-6);
        $this->assertEqualsWithDelta(2.0, SawService::subCriterionScore(5, 3, 'benefit', 3), 1e-6);
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(5, 5, 'benefit', 3), 1e-6);
        $this->assertEqualsWithDelta(2.0, SawService::subCriterionScore(5, 1, 'benefit', 2), 1e-6);
        $this->assertEqualsWithDelta(1.5, SawService::subCriterionScore(5, 3, 'benefit', 2), 1e-6);
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(5, 5, 'benefit', 2), 1e-6);

        // Uji paritas SAW dengan 2, 5, dan 8 tingkat pada skala seragam 1-5 (bobot EW 1/3)
        $w = SawService::equalWeights(3);
        $criteria = [
            ['kode' => 'k2', 'nama' => '2 Tingkat', 'jenis' => 'benefit', 'bobot' => $w[0]],
            ['kode' => 'k5', 'nama' => '5 Tingkat', 'jenis' => 'benefit', 'bobot' => $w[1]],
            ['kode' => 'k8', 'nama' => '8 Tingkat', 'jenis' => 'benefit', 'bobot' => $w[2]],
        ];

        $k8Rank4 = SawService::subCriterionScore(8, 4, 'benefit', 5); // 1 + (4/7)*4 = 3.285714
        $candidates = [
            ['id' => 1, 'nama' => 'A', 'ratings' => ['k2' => 5.0, 'k5' => 4.0, 'k8' => $k8Rank4]],
            ['id' => 2, 'nama' => 'B', 'ratings' => ['k2' => 1.0, 'k5' => 5.0, 'k8' => 5.0]],
        ];

        // Excel: max = [5, 5, 5]
        // A: (1/3)*(5/5 + 4/5 + 3.285714/5) = (1/3)*(1 + 0.8 + 0.6571428) = 0.8190476
        // B: (1/3)*(1/5 + 5/5 + 5/5)        = (1/3)*(0.2 + 1 + 1)         = 0.7333333
        $output = $this->saw->calculate($criteria, $candidates);
        $byId = collect($output['results'])->keyBy('id');

        $this->assertEqualsWithDelta(0.8190, $byId[1]['vi'], self::TOLERANCE);
        $this->assertSame(1, $byId[1]['peringkat']);
        $this->assertEqualsWithDelta(0.7333, $byId[2]['vi'], self::TOLERANCE);
        $this->assertSame(2, $byId[2]['peringkat']);
    }

    public function test_p05_combined_benefit_and_cost_normalization(): void
    {
        // Cost pada skala seragam 1-5: t=1 -> 1.0 (terbaik), t=k_j -> 5.0 (terburuk)
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(2, 1, 'cost', 5), 1e-6);
        $this->assertEqualsWithDelta(5.0, SawService::subCriterionScore(2, 2, 'cost', 5), 1e-6);
        $this->assertEqualsWithDelta(1.0, SawService::subCriterionScore(4, 1, 'cost', 5), 1e-6);
        $this->assertEqualsWithDelta(5.0, SawService::subCriterionScore(4, 4, 'cost', 5), 1e-6);

        $criteria = [
            ['kode' => 'lama_kerja', 'nama' => 'Lama Kerja', 'jenis' => 'benefit', 'bobot' => 0.6],
            ['kode' => 'pelanggaran', 'nama' => 'Riwayat Pelanggaran', 'jenis' => 'cost', 'bobot' => 0.4],
        ];

        $candidates = [
            ['id' => 1, 'nama' => 'Bersih', 'ratings' => ['lama_kerja' => 4, 'pelanggaran' => 1]],
            ['id' => 2, 'nama' => 'Melanggar Sedang', 'ratings' => ['lama_kerja' => 5, 'pelanggaran' => 3]],
            ['id' => 3, 'nama' => 'Melanggar Ringan', 'ratings' => ['lama_kerja' => 5, 'pelanggaran' => 2]],
        ];

        // Excel: benefit max = 5, cost min = 1
        // Bersih:           0.6*(4/5) + 0.4*(1/1) = 0.48 + 0.40 = 0.8800 (rank 1)
        // Melanggar Ringan: 0.6*(5/5) + 0.4*(1/2) = 0.60 + 0.20 = 0.8000 (rank 2)
        // Melanggar Sedang: 0.6*(5/5) + 0.4*(1/3) = 0.60 + 0.133333... = 0.7333 (rank 3)
        $output = $this->saw->calculate($criteria, $candidates);
        $byId = collect($output['results'])->keyBy('id');

        $this->assertEqualsWithDelta(0.8800, $byId[1]['vi'], self::TOLERANCE);
        $this->assertSame(1, $byId[1]['peringkat']);

        $this->assertEqualsWithDelta(0.8000, $byId[3]['vi'], self::TOLERANCE);
        $this->assertSame(2, $byId[3]['peringkat']);

        $this->assertEqualsWithDelta(0.73333333, $byId[2]['vi'], self::TOLERANCE);
        $this->assertSame('0.7333', $byId[2]['vi_formatted']);
        $this->assertSame(3, $byId[2]['peringkat']);
    }

    public function test_p07_divisor_is_taken_from_candidates_not_scale_maximum(): void
    {
        // Skala 1..5, tetapi tidak ada kandidat bernilai 5 (maksimum kandidat = 3, minimum cost = 2)
        $criteria = [
            ['kode' => 'b', 'nama' => 'Benefit', 'jenis' => 'benefit', 'bobot' => 0.5],
            ['kode' => 'c', 'nama' => 'Cost', 'jenis' => 'cost', 'bobot' => 0.5],
        ];

        $candidates = [
            ['id' => 1, 'nama' => 'K1', 'ratings' => ['b' => 3, 'c' => 2]],
            ['id' => 2, 'nama' => 'K2', 'ratings' => ['b' => 2, 'c' => 4]],
        ];

        // Pembagi benefit = 3 (bukan 5), pembagi cost = 2 (bukan 1)
        // K1: 0.5*(3/3) + 0.5*(2/2) = 1.0000
        // K2: 0.5*(2/3) + 0.5*(2/4) = 0.333333... + 0.25 = 0.583333...
        $output = $this->saw->calculate($criteria, $candidates);
        $byId = collect($output['results'])->keyBy('id');

        $this->assertEqualsWithDelta(3.0, $output['criteria'][0]['pembagi'], 1e-12);
        $this->assertEqualsWithDelta(2.0, $output['criteria'][1]['pembagi'], 1e-12);
        $this->assertEqualsWithDelta(1.0000, $byId[1]['vi'], self::TOLERANCE);
        $this->assertEqualsWithDelta(0.58333333, $byId[2]['vi'], self::TOLERANCE);
    }

    public function test_p08_all_candidates_identical_have_equal_vi_and_rank_1(): void
    {
        $criteria = [
            ['kode' => 'c1', 'nama' => 'C1', 'jenis' => 'benefit', 'bobot' => 0.5],
            ['kode' => 'c2', 'nama' => 'C2', 'jenis' => 'cost', 'bobot' => 0.5],
        ];

        $candidates = [
            ['id' => 1, 'nama' => 'A', 'ratings' => ['c1' => 3, 'c2' => 2]],
            ['id' => 2, 'nama' => 'B', 'ratings' => ['c1' => 3, 'c2' => 2]],
            ['id' => 3, 'nama' => 'C', 'ratings' => ['c1' => 3, 'c2' => 2]],
        ];

        $output = $this->saw->calculate($criteria, $candidates);

        foreach ($output['results'] as $row) {
            $this->assertEqualsWithDelta(1.0000, $row['vi'], self::TOLERANCE);
            $this->assertSame(1, $row['peringkat']);
        }
    }

    public function test_p09_and_nfr05_performance_100_candidates_10_criteria_under_3_seconds(): void
    {
        // Uji skala NFR-05 (100 kandidat x 10 kriteria < 3 detik; melampaui P-09 50 kandidat)
        $criteriaCount = 10;
        $candidateCount = 100;
        $weights = SawService::equalWeights($criteriaCount);

        $criteria = [];
        for ($j = 0; $j < $criteriaCount; $j++) {
            $criteria[] = [
                'kode' => "c{$j}",
                'nama' => "Kriteria {$j}",
                'jenis' => $j % 3 === 0 ? 'cost' : 'benefit',
                'bobot' => $weights[$j],
            ];
        }

        $candidates = [];
        for ($i = 0; $i < $candidateCount; $i++) {
            $ratings = [];
            for ($j = 0; $j < $criteriaCount; $j++) {
                $ratings["c{$j}"] = (($i * 7 + $j * 3) % 5) + 1;
            }
            $candidates[] = [
                'id' => $i + 1,
                'nama' => 'Kandidat '.($i + 1),
                'ratings' => $ratings,
            ];
        }

        $startedAt = microtime(true);
        $output = $this->saw->calculate($criteria, $candidates);
        $elapsed = microtime(true) - $startedAt;

        $this->assertCount(100, $output['results']);
        $this->assertLessThan(3.0, $elapsed, "Perhitungan 100x10 harus < 3 detik (aktual: {$elapsed}s).");

        // Verifikasi paritas terhadap komputasi independen (simulasi formula Excel)
        $maxOrMin = [];
        foreach ($criteria as $c) {
            $col = array_map(fn ($cand) => $cand['ratings'][$c['kode']], $candidates);
            $maxOrMin[$c['kode']] = $c['jenis'] === 'benefit' ? max($col) : min($col);
        }

        $byId = collect($output['results'])->keyBy('id');
        foreach ($candidates as $cand) {
            $expectedVi = 0.0;
            foreach ($criteria as $c) {
                $val = (float) $cand['ratings'][$c['kode']];
                $r = $c['jenis'] === 'benefit'
                    ? $val / $maxOrMin[$c['kode']]
                    : $maxOrMin[$c['kode']] / $val;
                $expectedVi += $c['bobot'] * $r;
            }
            $this->assertEqualsWithDelta($expectedVi, $byId[$cand['id']]['vi'], self::TOLERANCE);
        }
    }

    public function test_business_rule_validations_reject_invalid_inputs(): void
    {
        $validCriteria = [
            ['kode' => 'c1', 'nama' => 'C1', 'jenis' => 'benefit', 'bobot' => 0.5],
            ['kode' => 'c2', 'nama' => 'C2', 'jenis' => 'benefit', 'bobot' => 0.5],
        ];

        // BR-01: < 2 kandidat
        try {
            $this->saw->calculate($validCriteria, [
                ['id' => 1, 'nama' => 'Satu', 'ratings' => ['c1' => 3, 'c2' => 4]],
            ]);
            $this->fail('Seharusnya menolak perhitungan dengan 1 kandidat.');
        } catch (InvalidArgumentException) {
            $this->assertTrue(true);
        }

        // Bobot tidak 100%
        try {
            $this->saw->calculate([
                ['kode' => 'c1', 'nama' => 'C1', 'jenis' => 'benefit', 'bobot' => 0.4],
                ['kode' => 'c2', 'nama' => 'C2', 'jenis' => 'benefit', 'bobot' => 0.5],
            ], [
                ['id' => 1, 'nama' => 'A', 'ratings' => ['c1' => 3, 'c2' => 4]],
                ['id' => 2, 'nama' => 'B', 'ratings' => ['c1' => 2, 'c2' => 5]],
            ]);
            $this->fail('Seharusnya menolak total bobot 90%.');
        } catch (InvalidArgumentException) {
            $this->assertTrue(true);
        }

        // BR-02: nilai rating 0 ditolak (cegah pembagian nol)
        try {
            $this->saw->calculate([
                ['kode' => 'c1', 'nama' => 'C1', 'jenis' => 'benefit', 'bobot' => 0.5],
                ['kode' => 'c2', 'nama' => 'C2', 'jenis' => 'cost', 'bobot' => 0.5],
            ], [
                ['id' => 1, 'nama' => 'A', 'ratings' => ['c1' => 3, 'c2' => 0]],
                ['id' => 2, 'nama' => 'B', 'ratings' => ['c1' => 2, 'c2' => 2]],
            ]);
            $this->fail('Seharusnya menolak nilai rating < 1.');
        } catch (InvalidArgumentException) {
            $this->assertTrue(true);
        }
    }
}
