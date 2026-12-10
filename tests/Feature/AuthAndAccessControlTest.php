<?php

namespace Tests\Feature;

use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\Pendaftaran;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class AuthAndAccessControlTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_public_landing_page_is_accessible_without_login(): void
    {
        $this->get('/')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Landing')
                ->has('jenjangList')
            );
    }

    public function test_internal_pages_require_authentication(): void
    {
        $this->get('/dashboard')->assertRedirect('/login');
        $this->get('/pelamar')->assertRedirect('/login');
        $this->get('/pegawai')->assertRedirect('/login');
        $this->get('/referensi')->assertRedirect('/login');
    }

    public function test_tc01_valid_user_can_login_and_logout(): void
    {
        $response = $this->post('/login', [
            'email' => 'sdm@putraharapan.id',
            'password' => 'password123',
        ]);

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticated();

        $this->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Dashboard/Index')
                ->where('auth.user.peran', 'ketua_sdm')
            );

        $this->post('/logout')->assertRedirect('/login');
        $this->assertGuest();
        $this->get('/dashboard')->assertRedirect('/login');
    }

    public function test_tc02_invalid_password_is_rejected(): void
    {
        $response = $this->from('/login')->post('/login', [
            'email' => 'sdm@putraharapan.id',
            'password' => 'salah-password',
        ]);

        $response->assertRedirect('/login');
        $response->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_inactive_user_cannot_login(): void
    {
        $jenjangTk = Jenjang::query()->where('kode', 'TK')->firstOrFail();
        User::create([
            'name' => 'Akun Nonaktif Uji',
            'email' => 'nonaktif.uji@putraharapan.id',
            'password' => bcrypt('password123'),
            'peran' => 'kepala_sekolah',
            'jenjang_id' => $jenjangTk->id,
            'aktif' => false,
        ]);

        $response = $this->from('/login')->post('/login', [
            'email' => 'nonaktif.uji@putraharapan.id',
            'password' => 'password123',
        ]);

        $response->assertRedirect('/login');
        $response->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_tc03_kepala_sekolah_cannot_access_other_jenjang_data_via_direct_url(): void
    {
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();

        $pegawaiSmp = Pegawai::query()->where('jenjang_id', $jenjangSmp->id)->firstOrFail();
        $pelamarSmp = Pendaftaran::query()->where('jenjang_id', $jenjangSmp->id)->firstOrFail();

        $this->actingAs($kepsekSd);

        // Akses langsung ke pegawai & pelamar jenjang SMP wajib ditolak 403
        $this->get("/pegawai/{$pegawaiSmp->id}")->assertForbidden();
        $this->get("/pegawai/{$pegawaiSmp->id}/ubah")->assertForbidden();
        $this->put("/pegawai/{$pegawaiSmp->id}", [
            'jenjang_id' => $jenjangSmp->id,
            'status_kepegawaian' => 'tetap',
            'tanggal_mulai_kerja' => '2020-01-01',
            'pendidikan_terakhir' => 'S1',
        ])->assertForbidden();

        $this->get("/pelamar/{$pelamarSmp->id}")->assertForbidden();
        $this->patch("/pelamar/{$pelamarSmp->id}/status", [
            'status' => 'wawancara',
        ])->assertForbidden();

        // Daftar referensi pegawai hanya menampilkan pegawai SD
        $this->get('/referensi')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Referensi/Index')
                ->where('summary.total_jenjang', 1)
                ->where('jenjangList.0.kode', 'SD')
            );
    }

    public function test_tc04_kepala_sekolah_cannot_archive_or_create_internal_applicant(): void
    {
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();

        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->firstOrFail();
        $pelamarSd = Pendaftaran::query()->where('jenjang_id', $jenjangSd->id)->firstOrFail();

        $this->actingAs($kepsekSd);

        // Kepala Sekolah tidak memiliki hak arsip (D) sesuai Matriks 4.2
        $this->post("/pegawai/{$pegawaiSd->id}/arsip")->assertForbidden();
        $this->post("/pelamar/{$pelamarSd->id}/arsip")->assertForbidden();

        // Kepala Sekolah hanya R, U (tanpa C) pada data pelamar internal
        $this->post('/pelamar', [
            'nama_pelamar' => 'Pelamar Ditolak',
            'kontak' => '0812000000',
            'pendidikan_terakhir' => 'S1',
            'jenjang_id' => $jenjangSd->id,
            'posisi' => 'Guru Kelas',
        ])->assertForbidden();

        $this->assertNull($pegawaiSd->fresh()->diarsipkan_pada);
        $this->assertNull($pelamarSd->fresh()->diarsipkan_pada);
    }
}
