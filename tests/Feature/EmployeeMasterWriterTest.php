<?php

namespace Tests\Feature;

use App\Enums\StatusPendaftaran;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\Pendaftaran;
use App\Models\User;
use App\Services\MasterData\MdmApiEmployeeMasterWriter;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * Seluruh pengujian di sini memakai driver mock & Http::fake() lokal
 * sehingga tidak pernah mengirim permintaan tulis ke server MDM asli.
 */
class EmployeeMasterWriterTest extends TestCase
{
    use RefreshDatabase;

    public function test_mdm_api_writer_posts_only_once_to_guru_endpoint_for_guru_category(): void
    {
        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/guru' => Http::response([
                'data' => [
                    'id' => 901,
                    'nik' => '3302010101909001',
                    'nama' => 'Guru Baru Uji',
                    'jenis_kelamin' => 'L',
                    'tanggal_lahir' => '1990-01-01',
                    'unit_id' => 3,
                    'role' => 'guru',
                    'roles' => ['guru'],
                    'status_kepegawaian' => 'tetap',
                    'telepon' => '081234567890',
                    'email' => 'guru.uji@putraharapan.my.id',
                    'pendidikan_terakhir' => 'S1',
                    'tanggal_masuk' => '2026-07-01',
                    'is_aktif' => true,
                    'foto_url' => null,
                ],
            ], 201),
        ]);

        $writer = new MdmApiEmployeeMasterWriter(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'sk-yayasan-ph-fake-token',
            timeout: 5,
        );

        $created = $writer->createEmployee([
            'kategori' => 'guru',
            'nik' => '3302010101909001',
            'nama' => 'Guru Baru Uji',
            'jenis_kelamin' => 'L',
            'tanggal_lahir' => '1990-01-01',
            'unit_id' => 3,
            'role' => 'guru',
            'status_kepegawaian' => 'tetap',
            'telepon' => '081234567890',
            'email' => 'guru.uji@putraharapan.my.id',
            'pendidikan_terakhir' => 'S1',
            'tanggal_masuk' => '2026-07-01',
            'password' => 'PutraHarapan#1234',
        ]);

        $this->assertSame(901, $created->id);
        $this->assertSame('guru', $created->kategori);

        // Pastikan tepat 1 kali POST ke /v1/guru dan TIDAK pernah ke /v1/karyawan
        Http::assertSentCount(1);
        Http::assertSent(fn (Request $r): bool => $r->method() === 'POST'
            && $r->url() === 'https://mdm.putraharapan.my.id/api/v1/guru'
            && $r['role'] === 'guru'
            && $r['roles'] === ['guru']
        );
        Http::assertNotSent(fn (Request $r): bool => str_contains($r->url(), '/v1/karyawan'));
    }

    public function test_mdm_api_writer_posts_only_once_to_karyawan_endpoint_for_karyawan_category(): void
    {
        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/karyawan' => Http::response([
                'data' => [
                    'id' => 902,
                    'nik' => '3302010101909002',
                    'nama' => 'Staf Baru Uji',
                    'jenis_kelamin' => 'P',
                    'tanggal_lahir' => '1992-05-10',
                    'unit_id' => 4,
                    'role' => 'pustakawan',
                    'roles' => ['pustakawan'],
                    'status_kepegawaian' => 'kontrak',
                    'telepon' => '081234567899',
                    'email' => 'staf.uji@putraharapan.my.id',
                    'pendidikan_terakhir' => 'D3',
                    'tanggal_masuk' => '2026-07-01',
                    'is_aktif' => true,
                    'foto_url' => null,
                ],
            ], 201),
        ]);

        $writer = new MdmApiEmployeeMasterWriter(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'sk-yayasan-ph-fake-token',
            timeout: 5,
        );

        $created = $writer->createEmployee([
            'kategori' => 'karyawan',
            'nik' => '3302010101909002',
            'nama' => 'Staf Baru Uji',
            'jenis_kelamin' => 'P',
            'tanggal_lahir' => '1992-05-10',
            'unit_id' => 4,
            'role' => 'pustakawan',
            'status_kepegawaian' => 'kontrak',
            'telepon' => '081234567899',
            'email' => 'staf.uji@putraharapan.my.id',
            'pendidikan_terakhir' => 'D3',
            'tanggal_masuk' => '2026-07-01',
            'password' => 'PutraHarapan#5678',
        ]);

        $this->assertSame(902, $created->id);
        $this->assertSame('karyawan', $created->kategori);

        // Pastikan tepat 1 kali POST ke /v1/karyawan dan TIDAK pernah ke /v1/guru
        Http::assertSentCount(1);
        Http::assertSent(fn (Request $r): bool => $r->method() === 'POST'
            && $r->url() === 'https://mdm.putraharapan.my.id/api/v1/karyawan'
            && $r['role'] === 'pustakawan'
            && $r['roles'] === ['pustakawan']
        );
        Http::assertNotSent(fn (Request $r): bool => str_contains($r->url(), '/v1/guru'));
    }

    public function test_pegawai_popup_buat_mdm_creates_master_links_hris_and_enforces_jenjang_scope(): void
    {
        $this->seed(DatabaseSeeder::class);
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();

        // Kepala Sekolah SD membuat Guru baru untuk jenjang SD dengan jenjang + jurusan -> berhasil
        $this->actingAs($kepsekSd)
            ->post('/pegawai/buat-mdm', [
                'kategori' => 'guru',
                'role' => 'guru',
                'jenjang_id' => $jenjangSd->id,
                'nik' => '3302011122334455',
                'nama' => 'Ustadzah Rahma, S.Pd.',
                'jenis_kelamin' => 'P',
                'tanggal_lahir' => '1993-04-12',
                'status_kepegawaian' => 'kontrak',
                'telepon' => '081234560123',
                'email' => 'rahma.sd@dummy.putraharapan.id',
                'pendidikan_terakhir' => 'S1 Manajemen',
                'tanggal_mulai_kerja' => '2026-08-01',
                'password' => 'PutraHarapan#2026',
            ])
            ->assertRedirect('/pegawai')
            ->assertSessionHas('success');

        $this->assertDatabaseHas('referensi_pegawai_mock', [
            'nik' => '3302011122334455',
            'role' => 'guru',
            'pendidikan_terakhir' => 'S1 Manajemen',
        ]);

        $masterId = (int) \Illuminate\Support\Facades\DB::table('referensi_pegawai_mock')
            ->where('nik', '3302011122334455')
            ->value('id');

        $this->assertDatabaseHas('pegawai', [
            'rujukan_master_id' => $masterId,
            'jenjang_id' => $jenjangSd->id,
            'status_kepegawaian' => 'kontrak',
            'pendidikan_terakhir' => 'S1 Manajemen',
        ]);

        // Kepala Sekolah SD mencoba membuat pegawai untuk jenjang SMP -> ditolak 403
        $this->actingAs($kepsekSd)
            ->post('/pegawai/buat-mdm', [
                'kategori' => 'karyawan',
                'role' => 'staf',
                'jenjang_id' => $jenjangSmp->id,
                'nik' => '3302019988776655',
                'nama' => 'Staf Lintas Jenjang',
                'jenis_kelamin' => 'L',
                'tanggal_lahir' => '1991-02-02',
                'status_kepegawaian' => 'tetap',
                'telepon' => '081234560999',
                'email' => 'lintas@dummy.putraharapan.id',
                'pendidikan_terakhir' => 'S1',
                'tanggal_mulai_kerja' => '2026-08-01',
                'password' => 'PutraHarapan#2026',
            ])
            ->assertForbidden();
    }

    public function test_accepted_applicant_conversion_creates_mdm_record_and_links_pegawai(): void
    {
        $this->seed(DatabaseSeeder::class);
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();

        $pelamar = Pendaftaran::create([
            'nama_pelamar' => 'Dimas Prakoso, M.Pd.',
            'kontak' => '081355667788',
            'pendidikan_terakhir' => 'S2',
            'jenjang_id' => $jenjangSmp->id,
            'posisi' => 'Guru Matematika SMP',
            'status' => StatusPendaftaran::DITERIMA,
            'tanggal_daftar' => '2026-10-01',
        ]);

        $response = $this->actingAs($ketuaSdm)
            ->post("/pelamar/{$pelamar->id}/terima-pegawai", [
                'mode' => 'buat_mdm',
                'kategori' => 'guru',
                'role' => 'guru',
                'nama' => 'Dimas Prakoso, M.Pd.',
                'nik' => '3302017766554433',
                'jenis_kelamin' => 'L',
                'tanggal_lahir' => '1991-09-15',
                'telepon' => '081355667788',
                'email' => 'dimas.prakoso@dummy.putraharapan.id',
                'status_kepegawaian' => 'kontrak',
                'tanggal_mulai_kerja' => '2026-11-01',
                'password' => 'PutraHarapan#4321',
            ]);

        $pelamar->refresh();
        $this->assertNotNull($pelamar->pegawai_id);

        $pegawai = Pegawai::query()->findOrFail($pelamar->pegawai_id);
        $response->assertRedirect("/pegawai/{$pegawai->id}");

        $this->assertSame($jenjangSmp->id, $pegawai->jenjang_id);
        $this->assertSame('S2', $pegawai->pendidikan_terakhir);

        $this->assertDatabaseHas('referensi_pegawai_mock', [
            'id' => $pegawai->rujukan_master_id,
            'nik' => '3302017766554433',
            'role' => 'guru',
        ]);
    }

    public function test_mdm_api_writer_updates_only_once_to_matching_endpoint_and_omits_empty_password(): void
    {
        Http::fake([
            'https://mdm.putraharapan.my.id/api/v1/guru/901' => Http::response([
                'data' => [
                    'id' => 901,
                    'nik' => '3302010101909001',
                    'nama' => 'Guru Diperbarui, M.Pd.',
                    'jenis_kelamin' => 'L',
                    'tanggal_lahir' => '1990-01-01',
                    'unit_id' => 3,
                    'role' => 'guru',
                    'roles' => ['guru'],
                    'status_kepegawaian' => 'tetap',
                    'telepon' => '081234567890',
                    'email' => 'guru.uji@putraharapan.my.id',
                    'pendidikan_terakhir' => 'S2 Pendidikan Matematika',
                    'tanggal_masuk' => '2026-07-01',
                    'is_aktif' => true,
                    'foto_url' => null,
                ],
            ], 200),
        ]);

        $writer = new MdmApiEmployeeMasterWriter(
            baseUrl: 'https://mdm.putraharapan.my.id/api',
            token: 'sk-yayasan-ph-fake-token',
            timeout: 5,
        );

        $updated = $writer->updateEmployee(901, [
            'kategori' => 'guru',
            'nik' => '3302010101909001',
            'nama' => 'Guru Diperbarui, M.Pd.',
            'jenis_kelamin' => 'L',
            'tanggal_lahir' => '1990-01-01',
            'unit_id' => 3,
            'role' => 'guru',
            'status_kepegawaian' => 'tetap',
            'telepon' => '081234567890',
            'email' => 'guru.uji@putraharapan.my.id',
            'pendidikan_terakhir' => 'S2 Pendidikan Matematika',
            'tanggal_masuk' => '2026-07-01',
            'is_aktif' => true,
            'password' => null,
        ]);

        $this->assertSame('Guru Diperbarui, M.Pd.', $updated->nama);
        $this->assertSame('S2 Pendidikan Matematika', $updated->pendidikanTerakhir);

        Http::assertSentCount(1);
        Http::assertSent(fn (Request $r): bool => $r->method() === 'PUT'
            && $r->url() === 'https://mdm.putraharapan.my.id/api/v1/guru/901'
            && ! array_key_exists('password', $r->data())
        );
        Http::assertNotSent(fn (Request $r): bool => str_contains($r->url(), '/v1/karyawan'));
    }

    public function test_biodata_print_and_edit_allows_ketua_sdm_pimpinan_and_kepala_sekolah_within_own_jenjang(): void
    {
        $this->seed(DatabaseSeeder::class);

        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();

        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->firstOrFail();

        // Halaman cetak biodata dapat dibuka sesuai hak akses jenjang
        $this->actingAs($ketuaSdm)->get("/pegawai/{$pegawaiSd->id}/biodata")->assertOk();
        $this->actingAs($pimpinan)->get("/pegawai/{$pegawaiSd->id}/biodata")->assertOk();
        $this->actingAs($kepsekSd)->get("/pegawai/{$pegawaiSd->id}/biodata")->assertOk();
        $this->actingAs($kepsekSmp)->get("/pegawai/{$pegawaiSd->id}/biodata")->assertForbidden();

        $payload = [
            'nama' => 'Nama Biodata Baru, M.Pd.',
            'nik' => '3302018899001122',
            'nip' => '198801012015011009',
            'nuptk' => '9988776655443322',
            'jenis_kelamin' => 'L',
            'tempat_lahir' => 'Purwokerto',
            'tanggal_lahir' => '1988-01-01',
            'jenjang_id' => $jenjangSd->id,
            'role' => 'guru',
            'status_kepegawaian' => 'tetap',
            'telepon' => '081234567891',
            'email' => 'biodata.baru@dummy.putraharapan.id',
            'alamat' => 'Jl. Pendidikan No. 12 Purwokerto',
            'pendidikan_terakhir' => 'S2 Pendidikan Fisika',
            'tanggal_masuk' => '2019-07-01',
            'is_aktif' => true,
        ];

        // Kepala Sekolah jenjang lain ditolak 403; Kepala Sekolah SD ditolak memindahkan ke SMP
        $this->actingAs($kepsekSmp)->put("/pegawai/{$pegawaiSd->id}/biodata", $payload)->assertForbidden();
        $this->actingAs($kepsekSd)
            ->put("/pegawai/{$pegawaiSd->id}/biodata", array_merge($payload, ['jenjang_id' => $jenjangSmp->id]))
            ->assertForbidden();

        // Kepala Sekolah SD boleh mengedit pegawai di jenjang SD
        $this->actingAs($kepsekSd)
            ->put("/pegawai/{$pegawaiSd->id}/biodata", $payload)
            ->assertRedirect()
            ->assertSessionHas('success');

        // Pimpinan Yayasan bersifat monitoring (hanya lihat & cetak biodata, ditolak 403 saat edit)
        $this->actingAs($pimpinan)
            ->put("/pegawai/{$pegawaiSd->id}/biodata", array_merge($payload, ['alamat' => 'Jl. Yayasan No. 1 Purwokerto']))
            ->assertForbidden();

        // Admin memiliki otoritas penuh mengedit biodata pegawai di jenjang mana pun
        $admin = User::query()->where('email', 'admin@putraharapan.id')->firstOrFail();
        $this->actingAs($admin)
            ->put("/pegawai/{$pegawaiSd->id}/biodata", array_merge($payload, ['alamat' => 'Jl. Admin No. 1 Purwokerto']))
            ->assertRedirect()
            ->assertSessionHas('success');

        // SDM Yayasan boleh mengedit biodata pegawai
        $this->actingAs($ketuaSdm)
            ->put("/pegawai/{$pegawaiSd->id}/biodata", $payload)
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertDatabaseHas('referensi_pegawai_mock', [
            'id' => $pegawaiSd->rujukan_master_id,
            'nama' => 'Nama Biodata Baru, M.Pd.',
            'alamat' => 'Jl. Pendidikan No. 12 Purwokerto',
            'pendidikan_terakhir' => 'S2 Pendidikan Fisika',
        ]);

        $this->assertDatabaseHas('pegawai', [
            'id' => $pegawaiSd->id,
            'pendidikan_terakhir' => 'S2 Pendidikan Fisika',
            'status_kepegawaian' => 'tetap',
        ]);
    }
}
