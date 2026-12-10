<?php

namespace Tests\Feature;

use App\Models\Pegawai;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Exceptions\MdmApiException;
use App\Services\MasterData\MasterDataLinkService;
use App\Services\MasterData\MdmApiEmployeeReferenceReader;
use App\Services\MasterData\MockEmployeeReferenceReader;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MasterDataAdapterTest extends TestCase
{
    use RefreshDatabase;

    public function test_mock_adapter_reads_seeded_guru_karyawan_and_units(): void
    {
        $this->seed(DatabaseSeeder::class);

        $reader = app(EmployeeReferenceReader::class);

        $this->assertInstanceOf(MockEmployeeReferenceReader::class, $reader);
        $this->assertSame('mock', $reader->driverName());

        $employees = $reader->allEmployees();
        $this->assertCount(10, $employees);

        $guru = $reader->allGuru();
        $karyawan = $reader->allKaryawan();
        $this->assertSame(8, $guru->count());
        $this->assertSame(2, $karyawan->count());

        $employee = $reader->findEmployeeById(1001);
        $this->assertNotNull($employee);
        $this->assertSame('Ahmad Fauzi, M.Pd.', $employee->nama);
        $this->assertSame('guru', $employee->kategori);
        $this->assertSame(['guru'], $employee->roles);
        $this->assertSame('SD', $employee->unit?->jenjang);

        $this->assertNull($reader->findEmployeeById(99999));

        $sdEmployees = $reader->employeesByJenjang('sd');
        $this->assertCount(3, $sdEmployees);

        $units = $reader->allUnits();
        $this->assertCount(7, $units);
        $this->assertNotNull($reader->findUnitById(3));
    }

    public function test_mdm_api_adapter_reads_separated_guru_and_karyawan_with_deduplication(): void
    {
        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/guru' => Http::response([
                'data' => [
                    $this->sampleKaryawanPayload(101, 'Rina Kartika, M.Pd.', 3, 'UNIT-SD', 'SD Putra Harapan', 'SD', 'guru', ['guru']),
                    // Peran ganda: muncul di /v1/guru sekaligus /v1/karyawan
                    $this->sampleKaryawanPayload(105, 'Walker Reynolds', 4, 'UNIT-SMP', 'SMP Putra Harapan', 'SMP', 'guru', ['guru', 'staf']),
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => [
                    'current_page' => 1,
                    'from' => 1,
                    'last_page' => 1,
                    'links' => [],
                    'path' => 'https://mdm.putraharapan.my.id/api/v1/guru',
                    'per_page' => 15,
                    'to' => 2,
                    'total' => 2,
                ],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/karyawan' => Http::response([
                'data' => [
                    $this->sampleKaryawanPayload(105, 'Walker Reynolds', 4, 'UNIT-SMP', 'SMP Putra Harapan', 'SMP', 'guru', ['guru', 'staf']),
                ],
                'links' => [
                    'first' => 'https://mdm.putraharapan.my.id/api/v1/karyawan?page=1',
                    'last' => 'https://mdm.putraharapan.my.id/api/v1/karyawan?page=2',
                    'prev' => null,
                    'next' => 'https://mdm.putraharapan.my.id/api/v1/karyawan?page=2',
                ],
                'meta' => [
                    'current_page' => 1,
                    'from' => 1,
                    'last_page' => 2,
                    'links' => [],
                    'path' => 'https://mdm.putraharapan.my.id/api/v1/karyawan',
                    'per_page' => 1,
                    'to' => 1,
                    'total' => 2,
                ],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/karyawan?page=2' => Http::response([
                'data' => [
                    $this->sampleKaryawanPayload(102, 'Dian Kusuma, S.Kom.', 4, 'UNIT-SMP', 'SMP Putra Harapan', 'SMP', 'staf', ['staf']),
                ],
                'links' => [
                    'first' => 'https://mdm.putraharapan.my.id/api/v1/karyawan?page=1',
                    'last' => 'https://mdm.putraharapan.my.id/api/v1/karyawan?page=2',
                    'prev' => 'https://mdm.putraharapan.my.id/api/v1/karyawan?page=1',
                    'next' => null,
                ],
                'meta' => [
                    'current_page' => 2,
                    'from' => 2,
                    'last_page' => 2,
                    'links' => [],
                    'path' => 'https://mdm.putraharapan.my.id/api/v1/karyawan',
                    'per_page' => 1,
                    'to' => 2,
                    'total' => 2,
                ],
            ], 200),
            // Guru murni 101 -> 404 di /v1/karyawan/101, ditemukan di /v1/guru/101
            'https://mdm.putraharapan.my.id/api/v1/karyawan/101' => Http::response(['message' => 'Not found'], 404),
            'https://mdm.putraharapan.my.id/api/v1/guru/101' => Http::response([
                'data' => $this->sampleKaryawanPayload(101, 'Rina Kartika, M.Pd.', 3, 'UNIT-SD', 'SD Putra Harapan', 'SD', 'guru', ['guru']),
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/karyawan/999' => Http::response(['message' => 'Not found'], 404),
            'https://mdm.putraharapan.my.id/api/v1/guru/999' => Http::response(['message' => 'Not found'], 404),
            'https://mdm.putraharapan.my.id/api/v1/units' => Http::response([
                'data' => [
                    $this->sampleUnitPayload(3, 'UNIT-SD', 'SD Putra Harapan', 'SD'),
                    $this->sampleUnitPayload(4, 'UNIT-SMP', 'SMP Putra Harapan', 'SMP'),
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => [
                    'current_page' => 1,
                    'from' => 1,
                    'last_page' => 1,
                    'links' => [],
                    'path' => 'https://mdm.putraharapan.my.id/api/v1/units',
                    'per_page' => 15,
                    'to' => 2,
                    'total' => 2,
                ],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/units/3' => Http::response([
                'data' => $this->sampleUnitPayload(3, 'UNIT-SD', 'SD Putra Harapan', 'SD'),
            ], 200),
        ]);

        $reader = new MdmApiEmployeeReferenceReader(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'sk-yayasan-ph-test-token',
            timeout: 5,
            retryTimes: 0,
        );

        $this->assertSame('api', $reader->driverName());

        $this->assertCount(2, $reader->allGuru());
        $this->assertCount(2, $reader->allKaryawan());

        // Gabungan terdeduplikasi: 101 (guru), 102 (karyawan), 105 (guru_dan_karyawan)
        $employees = $reader->allEmployees();
        $this->assertCount(3, $employees);
        $this->assertSame([101, 102, 105], $employees->pluck('id')->all());
        $this->assertSame('guru', $employees->firstWhere('id', 101)?->kategori);
        $this->assertSame('karyawan', $employees->firstWhere('id', 102)?->kategori);
        $this->assertSame('guru_dan_karyawan', $employees->firstWhere('id', 105)?->kategori);
        $this->assertSame(['guru', 'staf'], $employees->firstWhere('id', 105)?->roles);

        $smpEmployees = $reader->employeesByJenjang('SMP');
        $this->assertCount(2, $smpEmployees);

        // Fallback findEmployeeById ke /v1/guru/{id} saat tidak ditemukan di /v1/karyawan/{id}
        $single = $reader->findEmployeeById(101);
        $this->assertNotNull($single);
        $this->assertSame('UNIT-SD', $single->unit?->kodeUnit);
        $this->assertSame('guru', $single->kategori);
        $this->assertNull($reader->findEmployeeById(999));

        $units = $reader->allUnits();
        $this->assertCount(2, $units);
        $this->assertSame('SD', $reader->findUnitById(3)?->jenjang);

        // Pastikan seluruh permintaan hanya GET dengan Bearer Token dan Accept: application/json
        Http::assertSent(function (Request $request): bool {
            return $request->method() === 'GET'
                && $request->hasHeader('Authorization', 'Bearer sk-yayasan-ph-test-token')
                && $request->hasHeader('Accept', 'application/json');
        });
        Http::assertNotSent(fn (Request $request): bool => $request->method() !== 'GET');
    }

    public function test_master_data_link_service_links_api_employees_normalizes_education_and_archives_orphan_mock(): void
    {
        $this->seed(DatabaseSeeder::class);

        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/units' => Http::response([
                'data' => [
                    $this->sampleUnitPayload(3, 'UNIT-SD', 'SD Putra Harapan', 'SD'),
                    $this->sampleUnitPayload(4, 'UNIT-SMP', 'SMP Putra Harapan', 'SMP'),
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 2],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/guru' => Http::response([
                'data' => [
                    array_merge(
                        $this->sampleKaryawanPayload(12, 'Guru SD Matematika', 3, 'UNIT-SD', 'SD Putra Harapan', 'SD', 'guru', ['guru']),
                        ['pendidikan_terakhir' => 'S2 Pendidikan Matematika']
                    ),
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 1],
            ], 200),
            'https://mdm.putraharapan.my.id/api/v1/karyawan' => Http::response([
                'data' => [
                    array_merge(
                        $this->sampleKaryawanPayload(22, 'Staf SMP Akuntansi', 4, 'UNIT-SMP', 'SMP Putra Harapan', 'SMP', 'staf', ['staf']),
                        ['pendidikan_terakhir' => 'D3 Akuntansi', 'foto_url' => null]
                    ),
                ],
                'links' => ['first' => null, 'last' => null, 'prev' => null, 'next' => null],
                'meta' => ['current_page' => 1, 'last_page' => 1, 'total' => 1],
            ], 200),
        ]);

        $reader = new MdmApiEmployeeReferenceReader(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'sk-yayasan-ph-test-token',
            timeout: 5,
            retryTimes: 0,
        );

        $linkService = new MasterDataLinkService($reader);
        $summary = $linkService->syncLinks(actor: null, archiveOrphanMock: true);

        $this->assertSame('api', $summary['driver']);
        $this->assertSame(2, $summary['units_synced']);
        $this->assertSame(1, $summary['guru_count']);
        $this->assertSame(1, $summary['karyawan_count']);
        $this->assertSame(2, $summary['unique_employees']);
        $this->assertSame(2, $summary['linked_created']);
        $this->assertSame(8, $summary['archived_mock']);

        // Pastikan pegawai baru tertaut dengan pendidikan lengkap terjaga & dapat dinormalisasi untuk SAW
        $guruRow = Pegawai::query()->where('rujukan_master_id', 12)->first();
        $karyawanRow = Pegawai::query()->where('rujukan_master_id', 22)->first();
        $this->assertNotNull($guruRow);
        $this->assertSame('S2 Pendidikan Matematika', $guruRow->pendidikan_terakhir);
        $this->assertSame('S2', MasterDataLinkService::normalizePendidikan($guruRow->pendidikan_terakhir));
        $this->assertNotNull($karyawanRow);
        $this->assertSame('D3 Akuntansi', $karyawanRow->pendidikan_terakhir);
        $this->assertSame('D3', MasterDataLinkService::normalizePendidikan($karyawanRow->pendidikan_terakhir));

        // Simulasikan data lama lokal yang hanya menyimpan "S2" polos -> sinkronisasi ulang melengkapinya
        $guruRow->update(['pendidikan_terakhir' => 'S2']);
        $resync = $linkService->syncLinks(actor: null, archiveOrphanMock: false);
        $this->assertSame(1, $resync['pendidikan_refreshed']);
        $this->assertSame('S2 Pendidikan Matematika', $guruRow->fresh()->pendidikan_terakhir);
        Http::assertNotSent(fn (Request $request): bool => $request->method() !== 'GET');

        // Pegawai aktif sekarang hanya 2 dari live MDM; mock lama diarsipkan (tidak dihapus permanen)
        $this->assertSame(2, Pegawai::query()->aktif()->count());
        $this->assertSame(8, Pegawai::query()->arsip()->count());
    }

    public function test_mdm_api_adapter_throws_exception_when_token_missing_or_unauthorized(): void
    {
        $readerWithoutToken = new MdmApiEmployeeReferenceReader(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: '',
            timeout: 5,
            retryTimes: 0,
        );

        $this->expectException(MdmApiException::class);
        $readerWithoutToken->allEmployees();
    }

    public function test_mdm_api_adapter_throws_exception_on_401_response(): void
    {
        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/guru' => Http::response([
                'message' => 'Unauthenticated.',
            ], 401),
            'https://mdm.putraharapan.my.id/api/v1/karyawan' => Http::response([
                'message' => 'Unauthenticated.',
            ], 401),
        ]);

        $reader = new MdmApiEmployeeReferenceReader(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'invalid-token',
            timeout: 5,
            retryTimes: 0,
        );

        $this->expectException(MdmApiException::class);
        $reader->allEmployees();
    }

    /**
     * @return array<string, mixed>
     */
    private function sampleUnitPayload(int $id, string $kode, string $nama, string $jenjang): array
    {
        return [
            'id' => $id,
            'kode_unit' => $kode,
            'nama_unit' => $nama,
            'jenjang' => $jenjang,
            'alamat' => 'Purwokerto',
            'telepon' => '0281000001',
            'email' => 'unit@putraharapan.id',
            'kepala_sekolah' => 'Kepala Unit',
            'is_aktif' => true,
            'total_siswa' => 120,
            'total_karyawan' => 18,
            'created_at' => '2026-01-01T00:00:00Z',
            'updated_at' => '2026-01-01T00:00:00Z',
        ];
    }

    /**
     * @param  list<string>  $roles
     * @return array<string, mixed>
     */
    private function sampleKaryawanPayload(
        int $id,
        string $nama,
        int $unitId,
        string $unitKode,
        string $unitNama,
        string $jenjang,
        string $role = 'guru',
        array $roles = ['guru']
    ): array {
        return [
            'id' => $id,
            'nip' => 'YPH-2026-'.$id,
            'nuptk' => null,
            'nik' => '3302010101900'.$id,
            'nama' => $nama,
            'jenis_kelamin' => 'P',
            'tempat_lahir' => 'Purwokerto',
            'tanggal_lahir' => '1990-01-01',
            'unit_id' => $unitId,
            'unit' => $this->sampleUnitPayload($unitId, $unitKode, $unitNama, $jenjang),
            'role' => $role,
            'roles' => $roles,
            'status_kepegawaian' => 'tetap',
            'telepon' => '081234567890',
            'email' => 'pegawai'.$id.'@putraharapan.id',
            'alamat' => 'Purwokerto',
            'pendidikan_terakhir' => 'S2',
            'tanggal_masuk' => '2018-07-01',
            'is_aktif' => true,
            'foto_url' => '',
            'created_at' => '2026-01-01T00:00:00Z',
            'updated_at' => '2026-01-01T00:00:00Z',
        ];
    }
}
