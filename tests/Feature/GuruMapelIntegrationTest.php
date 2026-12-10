<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\MasterData\MdmApiGuruMapelGateway;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class GuruMapelIntegrationTest extends TestCase
{
    use RefreshDatabase;

    public function test_plotting_guru_page_renders_and_respects_jenjang_isolation(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();

        $this->actingAs($ketuaSdm)
            ->get('/plotting-guru')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('GuruMapel/Index')
                ->where('summary.total_guru', 8)
                ->where('abilities.can_manage', true)
            );

        // Kepala Sekolah SD hanya melihat guru SD (3 guru di mock: #1001, #1002, #1009)
        $this->actingAs($kepsekSd)
            ->get('/plotting-guru')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('GuruMapel/Index')
                ->where('summary.total_guru', 3)
            );
    }

    public function test_ketua_sdm_can_plot_multiple_subjects_search_pegawai_by_mapel_and_delete(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();

        // Guru #1001 (Ahmad Fauzi, SD) di-plot ke 2 mapel (Matematika & IPA) di Kelas 5A SD (#21)
        $this->actingAs($ketuaSdm)
            ->post('/guru-mapel', [
                'guru_id' => 1001,
                'kelas_id' => 21,
                'mata_pelajaran_id' => 101, // Matematika SD
                'keterangan' => 'Pengampu utama',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->actingAs($ketuaSdm)
            ->post('/guru-mapel', [
                'guru_id' => 1001,
                'kelas_id' => 21,
                'mata_pelajaran_id' => 102, // IPA SD
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseCount('referensi_guru_mapel_mock', 2);

        // Filter daftar pegawai berdasarkan mata pelajaran "Matematika" hanya menampilkan #1001
        $this->actingAs($ketuaSdm)
            ->get('/pegawai?mapel=Matematika')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pegawai/Index')
                ->has('pegawaiList', 1)
                ->where('pegawaiList.0.rujukan_master_id', 1001)
                ->where('pegawaiList.0.master.mapel_diampu', ['Ilmu Pengetahuan Alam', 'Matematika'])
            );

        // Hapus salah satu plotting
        $plottingId = (int) \Illuminate\Support\Facades\DB::table('referensi_guru_mapel_mock')
            ->where('mata_pelajaran_id', 102)
            ->value('id');

        $this->actingAs($ketuaSdm)
            ->delete("/guru-mapel/{$plottingId}")
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseCount('referensi_guru_mapel_mock', 1);
    }

    public function test_kepala_sekolah_is_restricted_to_own_jenjang_for_guru_mapel_plotting(): void
    {
        $this->seed(DatabaseSeeder::class);
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();

        // Kepala Sekolah SD boleh plot guru SD (#1001) ke kelas SD (#21) dan mapel SD (#101)
        $this->actingAs($kepsekSd)
            ->post('/guru-mapel', [
                'guru_id' => 1001,
                'kelas_id' => 21,
                'mata_pelajaran_id' => 101,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        // Kepala Sekolah SD ditolak (403) saat mencoba plot guru SMP (#1003)
        $this->actingAs($kepsekSd)
            ->post('/guru-mapel', [
                'guru_id' => 1003,
                'kelas_id' => 31,
                'mata_pelajaran_id' => 201,
            ])
            ->assertForbidden();

        // Buat plotting SMP lewat Ketua SDM lalu pastikan Kepala Sekolah SD ditolak (403) saat mencoba menghapusnya
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $this->actingAs($ketuaSdm)
            ->post('/guru-mapel', [
                'guru_id' => 1003,
                'kelas_id' => 31,
                'mata_pelajaran_id' => 201,
            ])
            ->assertRedirect();

        $smpPlottingId = (int) \Illuminate\Support\Facades\DB::table('referensi_guru_mapel_mock')
            ->where('guru_id', 1003)
            ->value('id');

        $this->actingAs($kepsekSd)
            ->delete("/guru-mapel/{$smpPlottingId}")
            ->assertForbidden();
    }

    public function test_non_guru_employee_cannot_be_plotted_as_subject_teacher(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();

        // #1008 Fajar Nugroho adalah staf Boarding (bukan guru)
        $this->actingAs($ketuaSdm)
            ->post('/guru-mapel', [
                'guru_id' => 1008,
                'kelas_id' => 51,
                'mata_pelajaran_id' => 401,
            ])
            ->assertRedirect()
            ->assertSessionHas('error');

        $this->assertDatabaseCount('referensi_guru_mapel_mock', 0);
    }

    public function test_mdm_api_guru_mapel_gateway_calls_openapi_endpoints_correctly(): void
    {
        $sampleGuruMapel = [
            'id' => 77,
            'kelas_id' => 130,
            'kelas' => [
                'id' => 130,
                'kode_kelas' => 'KLS-SMP-8B-2027',
                'nama_kelas' => 'Kelas 8B - SMP Putra Harapan (2027)',
                'tingkat' => 8,
                'unit_id' => 4,
                'unit' => [
                    'id' => 4,
                    'kode_unit' => 'SMP',
                    'nama_unit' => 'SMP Putra Harapan',
                    'jenjang' => 'SMP',
                    'is_aktif' => true,
                ],
                'tahun_ajaran_id' => 6,
                'tahun_ajaran' => [
                    'id' => 6,
                    'nama' => 'Tahun Ajaran 2026/2027 Semester Genap',
                    'is_aktif' => true,
                ],
                'kapasitas' => 30,
            ],
            'mata_pelajaran_id' => 25,
            'mata_pelajaran' => [
                'id' => 25,
                'kode_mapel' => 'MAT-SMP',
                'nama_mapel' => 'Matematika',
                'unit_id' => 4,
                'kelompok' => 'wajib',
                'beban_jam' => 4,
            ],
            'guru_id' => 23,
            'guru' => [
                'id' => 23,
                'nama' => 'Andhika Guru',
                'unit_id' => 4,
                'role' => 'guru',
                'roles' => ['guru'],
                'status_kepegawaian' => 'tetap',
                'telepon' => '081931919139',
                'email' => 'andhika@putraharapan.my.id',
                'tanggal_masuk' => '2026-06-03',
                'is_aktif' => true,
                'foto_url' => null,
            ],
            'tahun_ajaran_id' => 6,
            'is_aktif' => true,
            'keterangan' => 'Plotting dari HRIS',
        ];

        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/guru-mapel' => Http::sequence()
                ->push([
                    'data' => [$sampleGuruMapel],
                    'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                    'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 1],
                ], 200)
                ->push(['data' => $sampleGuruMapel], 201),
            'https://mdm.putraharapan.my.id/api/v1/guru-mapel/77' => Http::response([
                'message' => 'Plotting guru mapel deleted successfully',
            ], 200),
        ]);

        $gateway = new MdmApiGuruMapelGateway(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'sk-yayasan-ph-test-token',
            timeout: 5,
            retryTimes: 0,
        );

        $list = $gateway->allGuruMapel();
        $this->assertCount(1, $list);
        $this->assertSame('Matematika', $list[0]->mataPelajaran?->namaMapel);
        $this->assertSame('Andhika Guru', $list[0]->guru?->nama);

        $created = $gateway->createGuruMapel(130, 25, 23, true, 'Plotting dari HRIS');
        $this->assertSame(77, $created->id);

        $gateway->deleteGuruMapel(77);

        Http::assertSent(function (Request $request): bool {
            return $request->method() === 'POST'
                && $request->url() === 'https://mdm.putraharapan.my.id/api/v1/guru-mapel'
                && $request->hasHeader('Authorization', 'Bearer sk-yayasan-ph-test-token')
                && $request['kelas_id'] === 130
                && $request['mata_pelajaran_id'] === 25
                && $request['guru_id'] === 23;
        });

        Http::assertSent(function (Request $request): bool {
            return $request->method() === 'DELETE'
                && $request->url() === 'https://mdm.putraharapan.my.id/api/v1/guru-mapel/77';
        });
    }
}
