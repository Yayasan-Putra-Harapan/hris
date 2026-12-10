<?php

namespace Tests\Feature;

use App\Models\Pegawai;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class CycleZeroFoundationTest extends TestCase
{
    use RefreshDatabase;

    public function test_pegawai_table_stores_only_master_reference_without_duplicating_identity(): void
    {
        $columns = Schema::getColumnListing('pegawai');

        $this->assertContains('rujukan_master_id', $columns);
        $this->assertContains('jenjang_id', $columns);
        $this->assertContains('status_kepegawaian', $columns);
        $this->assertContains('tanggal_mulai_kerja', $columns);
        $this->assertContains('diarsipkan_pada', $columns);

        // Identitas dasar tidak boleh disalin ulang ke tabel pegawai HRIS
        $this->assertNotContains('nama', $columns);
        $this->assertNotContains('nik', $columns);
        $this->assertNotContains('email', $columns);
        $this->assertNotContains('telepon', $columns);
        $this->assertNotContains('alamat', $columns);
    }

    public function test_referensi_page_renders_reference_data_via_mock_driver_for_authenticated_user(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();

        $response = $this->actingAs($ketuaSdm)->get('/referensi');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Referensi/Index')
            ->where('summary.driver', 'mock')
            ->where('summary.total_jenjang', 7)
            ->where('summary.total_referensi_pegawai', 10)
            ->where('summary.total_guru', 8)
            ->where('summary.total_karyawan', 2)
            ->where('summary.total_pegawai_operasional', 8)
            ->where('abilities.can_sync_mdm', true)
            ->where('mdmError', null)
            ->has('jenjangList', 7)
            ->has('employees', 10)
        );
    }

    public function test_switching_master_data_driver_to_api_works_without_changing_controller(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();

        config([
            'mdm.driver' => 'api',
            'mdm.base_url' => 'https://mdm.putraharapan.my.id/api',
            'mdm.token' => 'sk-yayasan-ph-demo',
            'mdm.retry_times' => 0,
        ]);

        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/guru' => Http::response([
                'data' => [
                    [
                        'id' => 1001,
                        'nip' => 'MDM-001',
                        'nuptk' => null,
                        'nik' => '3302011205850001',
                        'nama' => 'Guru Dari MDM API',
                        'jenis_kelamin' => 'L',
                        'tempat_lahir' => 'Purwokerto',
                        'tanggal_lahir' => '1985-05-12',
                        'unit_id' => 3,
                        'unit' => [
                            'id' => 3,
                            'kode_unit' => 'SD',
                            'nama_unit' => 'SD Putra Harapan',
                            'jenjang' => 'SD',
                            'alamat' => 'Purwokerto',
                            'telepon' => null,
                            'email' => null,
                            'kepala_sekolah' => null,
                            'is_aktif' => true,
                        ],
                        'role' => 'guru',
                        'roles' => ['guru'],
                        'status_kepegawaian' => 'tetap',
                        'telepon' => '081234560001',
                        'email' => 'api.guru@putraharapan.id',
                        'alamat' => 'Purwokerto',
                        'pendidikan_terakhir' => 'S2 Pendidikan',
                        'tanggal_masuk' => '2015-07-01',
                        'is_aktif' => true,
                        'foto_url' => null,
                    ],
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 1],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/karyawan' => Http::response([
                'data' => [
                    [
                        'id' => 1002,
                        'nip' => 'MDM-002',
                        'nuptk' => null,
                        'nik' => '3302011205850002',
                        'nama' => 'Staf Dari MDM API',
                        'jenis_kelamin' => 'P',
                        'tempat_lahir' => 'Purwokerto',
                        'tanggal_lahir' => '1990-02-10',
                        'unit_id' => 4,
                        'unit' => [
                            'id' => 4,
                            'kode_unit' => 'SMP',
                            'nama_unit' => 'SMP Putra Harapan',
                            'jenjang' => 'SMP',
                            'alamat' => 'Purwokerto',
                            'telepon' => null,
                            'email' => null,
                            'kepala_sekolah' => null,
                            'is_aktif' => true,
                        ],
                        'role' => 'staf',
                        'roles' => ['staf'],
                        'status_kepegawaian' => 'tetap',
                        'telepon' => '081234560002',
                        'email' => 'api.staf@putraharapan.id',
                        'alamat' => 'Purwokerto',
                        'pendidikan_terakhir' => 'S1 Manajemen',
                        'tanggal_masuk' => '2018-07-01',
                        'is_aktif' => true,
                        'foto_url' => null,
                    ],
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 1],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/guru-mapel' => Http::response([
                'data' => [],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 0],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/mata-pelajaran' => Http::response([
                'data' => [],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 0],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/kelas' => Http::response([
                'data' => [],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 0],
            ], 200),
        ]);

        $response = $this->actingAs($ketuaSdm)->get('/referensi');

        $response->assertOk();
        $response->assertInertia(fn (Assert $page) => $page
            ->component('Referensi/Index')
            ->where('summary.driver', 'api')
            ->where('summary.total_referensi_pegawai', 2)
            ->where('summary.total_guru', 1)
            ->where('summary.total_karyawan', 1)
            ->where('employees.0.nama', 'Guru Dari MDM API')
            ->where('employees.0.kategori', 'guru')
            ->where('employees.1.nama', 'Staf Dari MDM API')
            ->where('employees.1.kategori', 'karyawan')
            ->where('mdmError', null)
        );
    }

    public function test_only_ketua_sdm_and_pimpinan_yayasan_can_trigger_master_data_linking(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();

        // Kepala Sekolah ditolak di backend (403)
        $this->actingAs($kepsekSd)
            ->post('/referensi/tautkan')
            ->assertForbidden();

        // Ketua SDM dapat menautkan referensi mock yang belum tertaut (#1009 & #1010)
        $this->actingAs($ketuaSdm)
            ->from('/referensi')
            ->post('/referensi/tautkan')
            ->assertRedirect('/referensi')
            ->assertSessionHas('success');

        $this->assertDatabaseHas('pegawai', ['rujukan_master_id' => 1009]);
        $this->assertDatabaseHas('pegawai', ['rujukan_master_id' => 1010]);
        $this->assertSame(10, Pegawai::query()->aktif()->count());
    }
}
