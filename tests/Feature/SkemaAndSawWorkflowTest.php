<?php

namespace Tests\Feature;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\Kriteria;
use App\Models\Pegawai;
use App\Models\Perhitungan;
use App\Models\RiwayatBobot;
use App\Models\SkemaJabatan;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Uji fungsional & hak akses Siklus 3 (PRD 11.2: TC-09 s.d. TC-17, FR-20 s.d. FR-33, P-10).
 */
class SkemaAndSawWorkflowTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_catalog_has_exact_six_built_in_criteria(): void
    {
        $codes = Kriteria::query()->orderBy('id')->pluck('kode')->all();

        $this->assertSame([
            'lama_kerja',
            'pendidikan_terakhir',
            'pelatihan',
            'sertifikasi',
            'riwayat_pelanggaran',
            'pengalaman_jabatan',
        ], $codes);
    }

    public function test_tc09_selecting_4_criteria_sets_equal_weights_25_percent_and_supports_dynamic_levels(): void
    {
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();
        $wakaSmp = Jabatan::query()
            ->where('jenjang_id', $jenjangSmp->id)
            ->where('is_kepala_sekolah', false)
            ->firstOrFail();

        $kriteriaIds = Kriteria::query()
            ->whereIn('kode', ['lama_kerja', 'pendidikan_terakhir', 'pelatihan', 'sertifikasi'])
            ->pluck('id')
            ->all();

        $this->actingAs($kepsekSmp)
            ->post("/skema/{$wakaSmp->id}/kriteria", ['kriteria_ids' => $kriteriaIds])
            ->assertRedirect();

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $wakaSmp->id)
            ->with('skemaKriteria.kriteria', 'skemaKriteria.tingkat')
            ->firstOrFail();

        $this->assertSame('ew', $skema->mode_bobot);
        $this->assertCount(4, $skema->skemaKriteria);
        foreach ($skema->skemaKriteria as $sk) {
            $this->assertEqualsWithDelta(0.25, $sk->bobot, 1e-6);
        }

        // FR-22: Simpan kriteria dengan jumlah tingkat berbeda (2, 5, dan 8 tingkat dalam satu skema)
        $skSertifikasi = $skema->skemaKriteria->firstWhere('kriteria.kode', 'sertifikasi');
        $skPelatihan = $skema->skemaKriteria->firstWhere('kriteria.kode', 'pelatihan');

        // 2 tingkat untuk Sertifikasi
        $this->put("/skema/{$wakaSmp->id}/kriteria/{$skSertifikasi->id}/tingkat", [
            'tingkat' => [
                ['label' => 'Bersertifikat', 'type' => 'category', 'values' => ['berlaku']],
                ['label' => 'Belum / Kedaluwarsa', 'type' => 'category', 'values' => ['kedaluwarsa', 'tidak_ada']],
            ],
        ])->assertRedirect();

        // 8 tingkat untuk Pelatihan
        $eightLevels = [];
        for ($i = 0; $i < 8; $i++) {
            $eightLevels[] = [
                'label' => 'Tingkat '.($i + 1),
                'type' => 'range',
                'min' => (7 - $i),
                'max' => $i === 0 ? null : (8 - $i),
            ];
        }
        $this->put("/skema/{$wakaSmp->id}/kriteria/{$skPelatihan->id}/tingkat", [
            'tingkat' => $eightLevels,
        ])->assertRedirect();

        $this->assertCount(2, $skSertifikasi->fresh()->tingkat);
        $this->assertCount(5, $skema->skemaKriteria->firstWhere('kriteria.kode', 'lama_kerja')->tingkat);
        $this->assertCount(8, $skPelatihan->fresh()->tingkat);
    }

    public function test_tc10_and_tc11_manual_weight_validation_and_history_logging(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $kepsekJabatanSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', true)
            ->firstOrFail();

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $kepsekJabatanSd->id)
            ->with('skemaKriteria')
            ->firstOrFail();

        $this->actingAs($ketuaSdm);

        // TC-10: Total 90% ditolak
        $this->put("/skema/{$kepsekJabatanSd->id}/bobot", [
            'bobot' => [
                ['skema_kriteria_id' => $skema->skemaKriteria[0]->id, 'persen' => 30],
                ['skema_kriteria_id' => $skema->skemaKriteria[1]->id, 'persen' => 20],
                ['skema_kriteria_id' => $skema->skemaKriteria[2]->id, 'persen' => 20],
                ['skema_kriteria_id' => $skema->skemaKriteria[3]->id, 'persen' => 20],
            ],
        ])->assertSessionHasErrors('bobot');

        // Bobot negatif ditolak
        $this->put("/skema/{$kepsekJabatanSd->id}/bobot", [
            'bobot' => [
                ['skema_kriteria_id' => $skema->skemaKriteria[0]->id, 'persen' => 50],
                ['skema_kriteria_id' => $skema->skemaKriteria[1]->id, 'persen' => 30],
                ['skema_kriteria_id' => $skema->skemaKriteria[2]->id, 'persen' => 30],
                ['skema_kriteria_id' => $skema->skemaKriteria[3]->id, 'persen' => -10],
            ],
        ])->assertSessionHasErrors('bobot.3.persen');

        // TC-11: Total 100% diterima dan riwayat bobot tercatat
        $this->put("/skema/{$kepsekJabatanSd->id}/bobot", [
            'bobot' => [
                ['skema_kriteria_id' => $skema->skemaKriteria[0]->id, 'persen' => 40],
                ['skema_kriteria_id' => $skema->skemaKriteria[1]->id, 'persen' => 25],
                ['skema_kriteria_id' => $skema->skemaKriteria[2]->id, 'persen' => 20],
                ['skema_kriteria_id' => $skema->skemaKriteria[3]->id, 'persen' => 15],
            ],
        ])->assertRedirect();

        // 3 kriteria berubah dari 25% (40%, 20%, 15%), sementara 1 tetap 25%
        $this->assertSame('manual', $skema->fresh()->mode_bobot);
        $this->assertSame(3, RiwayatBobot::query()->where('diubah_oleh', $ketuaSdm->id)->count());

        // FR-25: Reset ke EW
        $this->post("/skema/{$kepsekJabatanSd->id}/bobot/reset-ew")->assertRedirect();
        $this->assertSame('ew', $skema->fresh()->mode_bobot);
    }

    public function test_tc12_and_tc13_incomplete_candidate_and_single_candidate_are_blocked(): void
    {
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $wakaSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', false)
            ->firstOrFail();

        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->get();
        $this->assertGreaterThanOrEqual(2, $pegawaiSd->count());

        $this->actingAs($kepsekSd);

        // TC-13: Hanya 1 kandidat -> ditolak BR-01
        $this->post('/rekomendasi', [
            'jabatan_id' => $wakaSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id],
        ])->assertSessionHasErrors('kandidat_ids');

        // TC-12: Kandidat dengan data pendidikan kosong -> ditolak FR-28
        $pegawaiSd[1]->update(['pendidikan_terakhir' => null]);

        $this->post('/rekomendasi', [
            'jabatan_id' => $wakaSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
        ])->assertSessionHasErrors('kandidat_ids');

        $this->assertSame(0, Perhitungan::query()->count());
    }

    public function test_tc14_tc15_tc16_and_p10_snapshot_immutability_and_pimpinan_view(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();

        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $kepsekJabatanSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', true)
            ->firstOrFail();
        $wakaSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', false)
            ->firstOrFail();

        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->orderBy('id')->get();

        // Ketua SDM menjalankan SAW promosi Kepala Sekolah SD (TC-14)
        $this->actingAs($ketuaSdm);
        $response = $this->post('/rekomendasi', [
            'jabatan_id' => $kepsekJabatanSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
            'catatan' => 'Promosi Kepala Sekolah SD 2026',
        ]);

        $perhitungan = Perhitungan::query()->firstOrFail();
        $response->assertRedirect("/riwayat-saw/{$perhitungan->id}");

        $originalResults = $perhitungan->kandidat()
            ->with('detail')
            ->get()
            ->map(fn ($k) => [
                'pegawai_id' => $k->pegawai_id,
                'vi' => $k->vi,
                'peringkat' => $k->peringkat,
                'bobot' => $k->detail->pluck('bobot', 'kode_kriteria')->all(),
            ])->all();

        // TC-15: Ubah bobot skema dan ubah data pegawai setelah perhitungan tersimpan
        $skema = SkemaJabatan::query()->where('jabatan_id', $kepsekJabatanSd->id)->with('skemaKriteria')->firstOrFail();
        $this->put("/skema/{$kepsekJabatanSd->id}/bobot", [
            'bobot' => [
                ['skema_kriteria_id' => $skema->skemaKriteria[0]->id, 'persen' => 70],
                ['skema_kriteria_id' => $skema->skemaKriteria[1]->id, 'persen' => 10],
                ['skema_kriteria_id' => $skema->skemaKriteria[2]->id, 'persen' => 10],
                ['skema_kriteria_id' => $skema->skemaKriteria[3]->id, 'persen' => 10],
            ],
        ])->assertRedirect();

        $pegawaiSd[1]->update(['pendidikan_terakhir' => 'S3']);

        // Hasil lama tetap identik 100% (BR-07, S4)
        $afterResults = $perhitungan->fresh()->kandidat()
            ->with('detail')
            ->get()
            ->map(fn ($k) => [
                'pegawai_id' => $k->pegawai_id,
                'vi' => $k->vi,
                'peringkat' => $k->peringkat,
                'bobot' => $k->detail->pluck('bobot', 'kode_kriteria')->all(),
            ])->all();

        $this->assertSame($originalResults, $afterResults);

        // TC-16: Pimpinan Yayasan membuka hasil promosi Kepala Sekolah dengan keterangan rekomendasi (FR-33)
        $this->actingAs($pimpinan)
            ->get("/riwayat-saw/{$perhitungan->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('RiwayatSaw/Show')
                ->where('perhitungan.nama_jabatan', $kepsekJabatanSd->nama)
                ->where('rekomendasiDisclaimer', fn (string $text) => str_contains(strtolower($text), 'rekomendasi') && str_contains(strtolower($text), 'bukan keputusan'))
                ->has('kandidatRows', 2)
            );

        // Kepala Sekolah SMP ditolak 403 saat membuka hasil jenjang SD lewat URL langsung (FR-03)
        $this->actingAs($kepsekSmp)
            ->get("/riwayat-saw/{$perhitungan->id}")
            ->assertForbidden();

        // P-10: Kepala Sekolah SD menjalankan perhitungan terpisah pada skema Waka SD
        $this->actingAs($kepsekSd)
            ->post('/rekomendasi', [
                'jabatan_id' => $wakaSd->id,
                'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
            ])
            ->assertRedirect();

        $this->assertSame(2, Perhitungan::query()->count());
    }

    public function test_tc17_unauthorized_roles_are_forbidden_from_running_saw_or_editing_foreign_schemes(): void
    {
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();

        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $kepsekJabatanSd = Jabatan::query()->where('jenjang_id', $jenjangSd->id)->where('is_kepala_sekolah', true)->firstOrFail();
        $wakaSd = Jabatan::query()->where('jenjang_id', $jenjangSd->id)->where('is_kepala_sekolah', false)->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->get();

        // Pimpinan Yayasan tidak boleh menjalankan SAW (TC-17) dan tidak boleh ubah skema (Matriks 4.2: R saja)
        $this->actingAs($pimpinan);
        $this->get('/rekomendasi')->assertForbidden();
        $this->post('/rekomendasi', [
            'jabatan_id' => $kepsekJabatanSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
        ])->assertForbidden();
        $this->post("/skema/{$kepsekJabatanSd->id}/bobot/reset-ew")->assertForbidden();

        // Kepala Sekolah SD tidak boleh menjalankan SAW atau ubah skema untuk jabatan Kepala Sekolah
        $this->actingAs($kepsekSd);
        $this->post('/rekomendasi', [
            'jabatan_id' => $kepsekJabatanSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
        ])->assertForbidden();
        $this->post("/skema/{$kepsekJabatanSd->id}/bobot/reset-ew")->assertForbidden();

        // Ketua SDM tidak boleh menjalankan SAW untuk jabatan struktural non-Kepala Sekolah (Matriks 4.2)
        $this->actingAs($ketuaSdm);
        $this->post('/rekomendasi', [
            'jabatan_id' => $wakaSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
        ])->assertForbidden();
    }

    public function test_scheme_uniform_scale_can_be_changed_to_1_3_or_1_2_and_recalculates_levels_consistently(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $kepsekJabatanSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', true)
            ->firstOrFail();

        // Pimpinan tidak boleh mengubah skala (read-only)
        $this->actingAs($pimpinan)
            ->put("/skema/{$kepsekJabatanSd->id}/skala", ['skala_maks' => 3])
            ->assertForbidden();

        // Ketua SDM mengubah skala menjadi 1-3
        $this->actingAs($ketuaSdm)
            ->put("/skema/{$kepsekJabatanSd->id}/skala", ['skala_maks' => 3])
            ->assertRedirect();

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $kepsekJabatanSd->id)
            ->with(['skemaKriteria.kriteria', 'skemaKriteria.tingkat'])
            ->firstOrFail();

        $this->assertSame(3, $skema->skala_maks);

        foreach ($skema->skemaKriteria as $sk) {
            $first = $sk->tingkat->first();
            $last = $sk->tingkat->last();

            if ($sk->kriteria->jenis === 'benefit') {
                $this->assertEqualsWithDelta(3.0, $first->nilai, 1e-6);
                $this->assertEqualsWithDelta(1.0, $last->nilai, 1e-6);
            } else {
                $this->assertEqualsWithDelta(1.0, $first->nilai, 1e-6);
                $this->assertEqualsWithDelta(3.0, $last->nilai, 1e-6);
            }
        }

        // Ubah skala ke 1-2
        $this->put("/skema/{$kepsekJabatanSd->id}/skala", ['skala_maks' => 2])->assertRedirect();
        $this->assertSame(2, $skema->fresh()->skala_maks);
    }

    public function test_saw_candidate_rating_matches_education_with_major_to_standard_level(): void
    {
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $kepsekJabatanSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', true)
            ->firstOrFail();

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $kepsekJabatanSd->id)
            ->with(['skemaKriteria.kriteria', 'skemaKriteria.tingkat'])
            ->firstOrFail();

        $pegawai = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->firstOrFail();
        $pegawai->update(['pendidikan_terakhir' => 'S2 Pendidikan Matematika']);

        /** @var \App\Services\Saw\CandidateRatingService $ratingService */
        $ratingService = app(\App\Services\Saw\CandidateRatingService::class);
        $evaluation = $ratingService->evaluateCandidates($skema, collect([$pegawai->fresh()]));

        $cell = $evaluation['rows'][0]['cells']['pendidikan_terakhir'];
        $this->assertTrue($cell['lengkap']);
        $this->assertSame('S2 Pendidikan Matematika', $cell['nilai_mentah_label']);
        $this->assertSame('S2', $cell['tingkat_label']);
        $this->assertNotNull($cell['nilai']);
    }

    public function test_pimpinan_yayasan_approves_saw_without_mutating_snapshot_and_admin_has_full_saw_authority(): void
    {
        $admin = User::query()->where('email', 'admin@putraharapan.id')->firstOrFail();
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $sdmYayasan = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();

        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $wakaSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', false)
            ->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->take(2)->get();

        // Admin memiliki otoritas penuh menjalankan SAW untuk jabatan struktural maupun Kepala Sekolah
        $this->actingAs($admin)
            ->post('/rekomendasi', [
                'jabatan_id' => $wakaSd->id,
                'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
                'catatan' => 'Pengujian otoritas penuh Admin',
            ])
            ->assertRedirect();

        $perhitungan = Perhitungan::query()->latest('id')->firstOrFail();
        $this->assertSame('menunggu', $perhitungan->status_persetujuan);
        $snapshotViBefore = $perhitungan->kandidat()->orderBy('id')->pluck('vi')->all();

        // SDM Yayasan & SDM/Kepsek per Jenjang ditolak 403 menyetujui hasil SAW
        $this->actingAs($sdmYayasan)
            ->patch("/riwayat-saw/{$perhitungan->id}/persetujuan", ['status_persetujuan' => 'disetujui'])
            ->assertForbidden();
        $this->actingAs($kepsekSd)
            ->patch("/riwayat-saw/{$perhitungan->id}/persetujuan", ['status_persetujuan' => 'disetujui'])
            ->assertForbidden();

        // Pimpinan Yayasan menyetujui hasil SAW -> status berubah, snapshot Vi tetap tidak berubah
        $this->actingAs($pimpinan)
            ->patch("/riwayat-saw/{$perhitungan->id}/persetujuan", [
                'status_persetujuan' => 'disetujui',
                'catatan_persetujuan' => 'Disetujui untuk penerbitan SK promosi.',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $perhitungan->refresh();
        $this->assertSame('disetujui', $perhitungan->status_persetujuan);
        $this->assertSame($pimpinan->id, $perhitungan->disetujui_oleh);
        $this->assertNotNull($perhitungan->disetujui_pada);
        $this->assertSame('Disetujui untuk penerbitan SK promosi.', $perhitungan->catatan_persetujuan);
        $this->assertSame($snapshotViBefore, $perhitungan->kandidat()->orderBy('id')->pluck('vi')->all());
    }
}
