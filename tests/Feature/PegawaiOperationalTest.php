<?php

namespace Tests\Feature;

use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class PegawaiOperationalTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_kepala_sekolah_can_create_and_update_pegawai_only_in_own_jenjang(): void
    {
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();

        $this->actingAs($kepsekSd);

        // Menambah pegawai di jenjang SD berhasil
        $createResponse = $this->post('/pegawai', [
            'rujukan_master_id' => 1009,
            'jenjang_id' => $jenjangSd->id,
            'status_kepegawaian' => 'kontrak',
            'tanggal_mulai_kerja' => '2026-10-01',
            'pendidikan_terakhir' => 'S1',
        ]);

        $pegawai = Pegawai::query()->where('rujukan_master_id', 1009)->firstOrFail();
        $createResponse->assertRedirect("/pegawai/{$pegawai->id}");

        // Mencoba menambah pegawai untuk jenjang SMP ditolak 403
        $this->post('/pegawai', [
            'rujukan_master_id' => 1010,
            'jenjang_id' => $jenjangSmp->id,
            'status_kepegawaian' => 'kontrak',
            'tanggal_mulai_kerja' => '2026-10-05',
            'pendidikan_terakhir' => 'S2',
        ])->assertForbidden();

        // Mengubah data operasional pegawai SD berhasil
        $this->put("/pegawai/{$pegawai->id}", [
            'jenjang_id' => $jenjangSd->id,
            'status_kepegawaian' => 'tetap',
            'tanggal_mulai_kerja' => '2026-10-01',
            'pendidikan_terakhir' => 'S2',
        ])->assertRedirect("/pegawai/{$pegawai->id}");

        $this->assertSame('tetap', $pegawai->fresh()->status_kepegawaian);
        $this->assertSame('S2', $pegawai->fresh()->pendidikan_terakhir);

        // Mencoba memindahkan pegawai SD ke SMP ditolak 403
        $this->put("/pegawai/{$pegawai->id}", [
            'jenjang_id' => $jenjangSmp->id,
            'status_kepegawaian' => 'tetap',
            'tanggal_mulai_kerja' => '2026-10-01',
            'pendidikan_terakhir' => 'S2',
        ])->assertForbidden();
    }

    public function test_sdm_yayasan_and_admin_can_archive_while_pimpinan_is_read_only(): void
    {
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $sdmYayasan = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pegawai = Pegawai::query()->firstOrFail();

        // Pimpinan Yayasan hanya monitoring (ditolak 403 untuk arsip pegawai)
        $this->actingAs($pimpinan)
            ->post("/pegawai/{$pegawai->id}/arsip")
            ->assertForbidden();

        $this->actingAs($sdmYayasan);

        $beforeCount = Pegawai::query()->aktif()->count();

        $this->post("/pegawai/{$pegawai->id}/arsip")->assertRedirect('/pegawai');

        $this->assertDatabaseHas('pegawai', ['id' => $pegawai->id]);
        $this->assertNotNull($pegawai->fresh()->diarsipkan_pada);
        $this->assertSame($beforeCount - 1, Pegawai::query()->aktif()->count());

        // Tidak tampil di daftar aktif, tampil di daftar arsip
        $this->get('/pegawai')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pegawai/Index')
                ->has('pegawaiList', $beforeCount - 1)
            );

        $this->get('/pegawai?arsip=1')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pegawai/Index')
                ->has('pegawaiList', 1)
            );
    }
}
