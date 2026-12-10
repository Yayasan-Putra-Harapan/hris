<?php

namespace Database\Seeders;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\Kriteria;
use App\Models\SkemaJabatan;
use App\Models\SkemaKriteria;
use App\Models\SkemaTingkat;
use App\Models\User;
use App\Services\Saw\DefaultSubCriteriaProvider;
use App\Services\Saw\SawService;
use Illuminate\Database\Seeder;

class SkemaJabatanSeeder extends Seeder
{
    /**
     * Membuat skema contoh awal untuk peragaan (Risiko R1 PRD):
     * 1. Kepala Sekolah SD (kewenangan Ketua SDM) — 4 kriteria EW (25% masing-masing).
     * 2. Wakil Kepala Sekolah Bidang Kurikulum SD (kewenangan Kepala Sekolah SD) — 4 kriteria EW dengan jumlah tingkat berbeda.
     */
    public function run(): void
    {
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->first();
        if (! $jenjangSd) {
            return;
        }

        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->first();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->first();
        $kriteriaMap = Kriteria::query()->get()->keyBy('kode');

        $kepsekJabatan = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', true)
            ->first();

        if ($kepsekJabatan) {
            $this->seedScheme(
                jabatan: $kepsekJabatan,
                creatorId: $ketuaSdm?->id,
                criteriaCodes: ['lama_kerja', 'pendidikan_terakhir', 'pengalaman_jabatan', 'riwayat_pelanggaran'],
                kriteriaMap: $kriteriaMap
            );
        }

        $wakaJabatan = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', false)
            ->first();

        if ($wakaJabatan) {
            $this->seedScheme(
                jabatan: $wakaJabatan,
                creatorId: $kepsekSd?->id,
                criteriaCodes: ['lama_kerja', 'pendidikan_terakhir', 'pelatihan', 'sertifikasi'],
                kriteriaMap: $kriteriaMap
            );
        }
    }

    /**
     * @param  list<string>  $criteriaCodes
     * @param  \Illuminate\Support\Collection<string, Kriteria>  $kriteriaMap
     */
    private function seedScheme(Jabatan $jabatan, ?int $creatorId, array $criteriaCodes, $kriteriaMap): void
    {
        if (SkemaJabatan::query()->where('jabatan_id', $jabatan->id)->where('jenjang_id', $jabatan->jenjang_id)->exists()) {
            return;
        }

        $skema = SkemaJabatan::create([
            'jabatan_id' => $jabatan->id,
            'jenjang_id' => $jabatan->jenjang_id,
            'skala_maks' => 5,
            'mode_bobot' => 'ew',
            'aktif' => true,
            'dibuat_oleh' => $creatorId,
        ]);

        $weights = SawService::equalWeights(count($criteriaCodes));

        foreach ($criteriaCodes as $index => $kode) {
            $kriteria = $kriteriaMap->get($kode);
            if (! $kriteria) {
                continue;
            }

            $skemaKriteria = SkemaKriteria::create([
                'skema_id' => $skema->id,
                'kriteria_id' => $kriteria->id,
                'bobot' => $weights[$index],
                'urutan' => $index + 1,
            ]);

            $defaultLevels = DefaultSubCriteriaProvider::forCriterionCode($kode);
            $totalLevels = count($defaultLevels);

            foreach ($defaultLevels as $lvlIndex => $level) {
                $orderT = $lvlIndex + 1;
                SkemaTingkat::create([
                    'skema_kriteria_id' => $skemaKriteria->id,
                    'urutan_tingkat' => $orderT,
                    'label' => $level['label'],
                    'aturan_pencocokan' => $level['aturan_pencocokan'],
                    'nilai' => SawService::subCriterionScore($totalLevels, $orderT, $kriteria->jenis, $skema->skala_maks),
                ]);
            }
        }
    }
}
