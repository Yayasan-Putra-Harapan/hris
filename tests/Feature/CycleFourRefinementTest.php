<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\Perhitungan;
use App\Models\TargetPeningkatan;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

/**
 * Pengujian fitur penyempurnaan Siklus 4 (FR-04, FR-05, FR-15 Target, FR-18 Linimasa, FR-34 CSV).
 */
class CycleFourRefinementTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_fr04_and_fr05_user_management_and_audit_log_enforce_matriks_4_2(): void
    {
        $admin = User::query()->where('email', 'admin@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $sdmYayasan = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $jenjangTpa = Jenjang::query()->where('kode', 'TPA')->firstOrFail();

        // Pengguna & Audit Log khusus Admin saja; peran lain ditolak 403
        foreach ([$kepsekSd, $sdmYayasan, $pimpinan] as $nonAdmin) {
            $this->actingAs($nonAdmin)->get('/pengguna-audit')->assertForbidden();
            $this->actingAs($nonAdmin)->post('/pengguna-audit/pengguna', [
                'name' => 'Ilegal',
                'email' => 'ilegal@putraharapan.id',
                'password' => 'password123',
                'peran' => 'kepala_sekolah',
                'jenjang_id' => $jenjangTpa->id,
            ])->assertForbidden();
        }

        // Admin dapat membuka Pengguna & Audit Log serta membuat akun SDM / Kepsek TPA baru
        $this->actingAs($admin)->get('/pengguna-audit')->assertOk();
        $this->actingAs($admin)
            ->post('/pengguna-audit/pengguna', [
                'name' => 'SDM / Kepsek TPA',
                'email' => 'kepsek.tpa@putraharapan.id',
                'password' => 'rahasia123',
                'peran' => 'kepala_sekolah',
                'jenjang_id' => $jenjangTpa->id,
                'aktif' => true,
            ])
            ->assertRedirect();

        $created = User::query()->where('email', 'kepsek.tpa@putraharapan.id')->firstOrFail();
        $this->assertTrue($created->aktif);
        $this->assertTrue(AuditLog::query()->where('aksi', 'akun.dibuat')->where('pengguna_id', $admin->id)->exists());

        // Nonaktifkan akun baru -> tidak dapat masuk
        $this->patch("/pengguna-audit/pengguna/{$created->id}/status")->assertRedirect();
        $this->assertFalse($created->fresh()->aktif);
        $this->assertTrue(AuditLog::query()->where('aksi', 'akun.status_diubah')->exists());

        // Tidak boleh menonaktifkan akun sendiri
        $this->patch("/pengguna-audit/pengguna/{$admin->id}/status")
            ->assertSessionHasErrors('aktif');

        // Verifikasi akun yang dinonaktifkan gagal login
        $this->post('/logout');
        $this->from('/login')
            ->post('/login', [
                'email' => 'kepsek.tpa@putraharapan.id',
                'password' => 'rahasia123',
            ])
            ->assertRedirect('/login')
            ->assertSessionHasErrors('email');
        $this->assertGuest();
    }

    public function test_fr15_target_peningkatan_and_fr18_employee_timeline(): void
    {
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('rujukan_master_id', 1001)->firstOrFail();

        $this->actingAs($kepsekSd);

        $this->post("/pegawai/{$pegawaiSd->id}/target-peningkatan", [
            'target' => 'Menyelesaikan sertifikasi guru penggerak',
            'target_selesai' => '2026-12-20',
            'progres' => 65,
            'status' => 'berjalan',
            'catatan' => 'Tahap modul 3.',
        ])->assertRedirect();

        $target = TargetPeningkatan::query()->where('pegawai_id', $pegawaiSd->id)->firstOrFail();

        // Kepala Sekolah tidak boleh arsip target (Matriks 4.2)
        $this->post("/pegawai/{$pegawaiSd->id}/target-peningkatan/{$target->id}/arsip")
            ->assertForbidden();

        // Linimasa memuat target & riwayat lain terurut kronologis
        $this->get("/pegawai/{$pegawaiSd->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pegawai/Show')
                ->has('targetPeningkatanList', 1)
                ->where('targetPeningkatanList.0.progres', 65)
                ->has('linimasa')
            );

        // Ketua SDM dapat mengarsipkan target (tanpa hapus permanen)
        $this->actingAs($ketuaSdm)
            ->post("/pegawai/{$pegawaiSd->id}/target-peningkatan/{$target->id}/arsip")
            ->assertRedirect();

        $this->assertDatabaseHas('target_peningkatan', ['id' => $target->id]);
        $this->assertNotNull($target->fresh()->diarsipkan_pada);
    }

    public function test_fr34_and_fr33_saw_csv_export_contains_disclaimer_matrices_and_respects_jenjang_scope(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $kepsekJabatanSd = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('is_kepala_sekolah', true)
            ->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('jenjang_id', $jenjangSd->id)->get();

        $this->actingAs($ketuaSdm)->post('/rekomendasi', [
            'jabatan_id' => $kepsekJabatanSd->id,
            'kandidat_ids' => [$pegawaiSd[0]->id, $pegawaiSd[1]->id],
        ])->assertRedirect();

        $perhitungan = Perhitungan::query()->firstOrFail();

        // Audit log mencatat eksekusi SAW (FR-05)
        $this->assertTrue(AuditLog::query()->where('aksi', 'saw.perhitungan_dijalankan')->exists());

        // Ekspor CSV oleh Ketua SDM berhasil & memuat keterangan rekomendasi (FR-33, FR-34)
        $csvResponse = $this->actingAs($ketuaSdm)
            ->get("/riwayat-saw/{$perhitungan->id}/ekspor-csv");

        $csvResponse->assertOk();
        $this->assertStringContainsString('text/csv', (string) $csvResponse->headers->get('Content-Type'));

        $content = $csvResponse->streamedContent();
        $this->assertStringContainsString('rekomendasi sistem', strtolower($content));
        $this->assertStringContainsString('bukan keputusan', strtolower($content));
        $this->assertStringContainsString('MATRIKS KEPUTUSAN', $content);
        $this->assertStringContainsString('MATRIKS TERNORMALISASI', $content);
        $this->assertStringContainsString('NILAI PREFERENSI (Vi) DAN PERINGKAT', $content);

        // Kepala Sekolah jenjang lain ditolak 403 untuk ekspor CSV jenjang SD
        $this->actingAs($kepsekSmp)
            ->get("/riwayat-saw/{$perhitungan->id}/ekspor-csv")
            ->assertForbidden();
    }
}
