<?php

namespace Tests\Feature;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pelatihan;
use App\Models\RiwayatJabatan;
use App\Models\RiwayatPelanggaran;
use App\Models\Sertifikasi;
use App\Models\User;
use App\Services\EmployeeMetricsService;
use Carbon\CarbonImmutable;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class RiwayatKepegawaianTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_tc07_kontrak_sk_and_riwayat_jabatan_display_chronologically_and_compute_tenure(): void
    {
        Storage::fake('local');

        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('rujukan_master_id', 1002)->firstOrFail();
        $jabatanSd = Jabatan::query()
            ->where('jenjang_id', $pegawaiSd->jenjang_id)
            ->where('is_kepala_sekolah', false)
            ->firstOrFail();

        $this->actingAs($kepsekSd);

        // Tambah 2 SK dengan tanggal berbeda (berkas privat di SK terbaru)
        $this->post("/pegawai/{$pegawaiSd->id}/kontrak-sk", [
            'nomor_sk' => 'SK/UJI/2020/01',
            'jenis' => 'SK Pengangkatan',
            'tanggal_mulai' => '2020-01-01',
            'status' => 'berakhir',
        ])->assertRedirect();

        $this->post("/pegawai/{$pegawaiSd->id}/kontrak-sk", [
            'nomor_sk' => 'SK/UJI/2025/02',
            'jenis' => 'SK Jabatan Struktural',
            'tanggal_mulai' => '2025-01-01',
            'status' => 'aktif',
            'berkas' => UploadedFile::fake()->create('sk-struktural.pdf', 100, 'application/pdf'),
        ])->assertRedirect();

        $latestSk = KontrakSk::query()->where('nomor_sk', 'SK/UJI/2025/02')->firstOrFail();
        Storage::disk('local')->assertExists($latestSk->lokasi_berkas);

        // Tambah riwayat jabatan 24 bulan (2023-01-01 s.d. 2025-01-01)
        $this->post("/pegawai/{$pegawaiSd->id}/riwayat-jabatan", [
            'jabatan_baru_id' => $jabatanSd->id,
            'unit_baru' => 'SD Putra Harapan',
            'jenis_perubahan' => 'promosi',
            'tanggal_efektif' => '2023-01-01',
            'tanggal_selesai' => '2025-01-01',
            'sk_id' => $latestSk->id,
        ])->assertRedirect();

        // Detail pegawai menampilkan SK berurutan waktu terbaru di atas & masa menjabat terhitung
        $this->get("/pegawai/{$pegawaiSd->id}")
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Pegawai/Show')
                ->where('kontrakSkList.0.nomor_sk', 'SK/UJI/2025/02')
                ->where('metrics.masa_menjabat_bulan', 24)
            );

        // Berkas SK privat dapat diunduh Kepsek SD, ditolak 403 untuk Kepsek SMP
        $this->get("/pegawai/{$pegawaiSd->id}/kontrak-sk/{$latestSk->id}/berkas")->assertOk();
        $this->actingAs($kepsekSmp)
            ->get("/pegawai/{$pegawaiSd->id}/kontrak-sk/{$latestSk->id}/berkas")
            ->assertForbidden();
    }

    public function test_pelatihan_sertifikasi_and_pelanggaran_metrics_and_soft_archive(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pegawai = Pegawai::query()->where('rujukan_master_id', 1004)->firstOrFail();

        $this->actingAs($ketuaSdm);

        // FR-15: Pelatihan selesai & sedang berjalan (hanya selesai yg dihitung)
        $this->post("/pegawai/{$pegawai->id}/pelatihan", [
            'nama' => 'Pelatihan Evaluasi Pembelajaran',
            'penyelenggara' => 'BGP Jateng',
            'tanggal_mulai' => '2025-03-01',
            'tanggal_selesai' => '2025-03-03',
            'jam' => 24,
            'status' => 'selesai',
        ])->assertRedirect();

        $this->post("/pegawai/{$pegawai->id}/pelatihan", [
            'nama' => 'Pelatihan Sedang Berjalan',
            'penyelenggara' => 'Yayasan',
            'tanggal_mulai' => '2026-01-01',
            'tanggal_selesai' => '2026-01-05',
            'jam' => 20,
            'status' => 'sedang_berjalan',
        ])->assertRedirect();

        // FR-16: Sertifikasi berlaku & kedaluwarsa otomatis
        $this->post("/pegawai/{$pegawai->id}/sertifikasi", [
            'jenis' => 'Serdik Guru',
            'nomor' => 'SERDIK-01',
            'tanggal_terbit' => '2022-01-01',
            'masa_berlaku' => null,
            'status' => 'berlaku',
        ])->assertRedirect();

        $this->post("/pegawai/{$pegawai->id}/sertifikasi", [
            'jenis' => 'Sertifikat Lama',
            'nomor' => 'OLD-01',
            'tanggal_terbit' => '2018-01-01',
            'masa_berlaku' => '2021-01-01',
            'status' => 'berlaku',
        ])->assertRedirect();

        // FR-14: Pelanggaran
        $this->post("/pegawai/{$pegawai->id}/pelanggaran", [
            'jenis' => 'Ketidakhadiran tanpa izin',
            'tingkat' => 'sedang',
            'sanksi' => 'SP 1',
            'tanggal' => '2025-05-10',
        ])->assertRedirect();

        $metrics = app(EmployeeMetricsService::class)->summarize($pegawai, CarbonImmutable::parse('2026-06-01'));
        $this->assertSame(1, $metrics['jumlah_pelatihan_selesai']);
        $this->assertSame(24, $metrics['total_jam_pelatihan']);
        $this->assertSame(1, $metrics['sertifikasi_berlaku_count']);
        $this->assertSame(1, $metrics['sertifikasi_kedaluwarsa_count']);
        $this->assertSame(1, $metrics['jumlah_pelanggaran']);
        $this->assertSame('sedang', $metrics['pelanggaran_terberat']);

        // FR-19: Arsip riwayat pelanggaran tidak menghapus permanen dari DB
        $pelanggaran = RiwayatPelanggaran::query()->where('pegawai_id', $pegawai->id)->firstOrFail();
        $this->post("/pegawai/{$pegawai->id}/pelanggaran/{$pelanggaran->id}/arsip")->assertRedirect();

        $this->assertDatabaseHas('riwayat_pelanggaran', ['id' => $pelanggaran->id]);
        $this->assertNotNull($pelanggaran->fresh()->diarsipkan_pada);

        $metricsAfterArchive = app(EmployeeMetricsService::class)->summarize($pegawai, CarbonImmutable::parse('2026-06-01'));
        $this->assertSame(0, $metricsAfterArchive['jumlah_pelanggaran']);
    }

    public function test_tc08_pengakhiran_kerja_deactivates_pegawai_and_excludes_from_candidates(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pegawai = Pegawai::query()->where('rujukan_master_id', 1007)->firstOrFail();

        $this->assertTrue(Pegawai::query()->kandidatAktif()->where('id', $pegawai->id)->exists());

        $this->actingAs($ketuaSdm)
            ->post("/pegawai/{$pegawai->id}/pengakhiran", [
                'jenis' => 'pensiun',
                'tanggal' => '2026-08-01',
                'keterangan' => 'Memasuki usia pensiun.',
            ])
            ->assertRedirect();

        $this->assertTrue($pegawai->fresh()->isNonaktif());
        $this->assertFalse(Pegawai::query()->kandidatAktif()->where('id', $pegawai->id)->exists());

        $metrics = app(EmployeeMetricsService::class)->summarize($pegawai->fresh());
        $this->assertFalse($metrics['kandidat_aktif']);

        // Relasi 1:1 (PRD 8.3): tidak boleh mencatat pengakhiran kerja dua kali
        $this->post("/pegawai/{$pegawai->id}/pengakhiran", [
            'jenis' => 'lainnya',
            'tanggal' => '2026-09-01',
        ])->assertSessionHasErrors('pengakhiran');
    }

    public function test_kepala_sekolah_cannot_modify_other_jenjang_history_or_archive_own_history(): void
    {
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSmp = Jenjang::query()->where('kode', 'SMP')->firstOrFail();

        $pegawaiSd = Pegawai::query()->where('rujukan_master_id', 1001)->firstOrFail();
        $pegawaiSmp = Pegawai::query()->where('jenjang_id', $jenjangSmp->id)->firstOrFail();

        $skSd = KontrakSk::query()->where('pegawai_id', $pegawaiSd->id)->firstOrFail();
        $pelatihanSd = Pelatihan::query()->where('pegawai_id', $pegawaiSd->id)->firstOrFail();
        $sertifikasiSd = Sertifikasi::query()->where('pegawai_id', $pegawaiSd->id)->firstOrFail();

        $this->actingAs($kepsekSd);

        // Tidak boleh menambah riwayat pada pegawai jenjang SMP (403)
        $this->post("/pegawai/{$pegawaiSmp->id}/pelatihan", [
            'nama' => 'Tidak Berwenang',
            'penyelenggara' => 'X',
            'tanggal_mulai' => '2025-01-01',
            'tanggal_selesai' => '2025-01-02',
            'jam' => 8,
            'status' => 'selesai',
        ])->assertForbidden();

        $this->post("/pegawai/{$pegawaiSmp->id}/pengakhiran", [
            'jenis' => 'pensiun',
            'tanggal' => '2026-01-01',
        ])->assertForbidden();

        // Tidak boleh mengarsipkan riwayat meskipun di jenjang SD (Matriks 4.2: tanpa arsip)
        $this->post("/pegawai/{$pegawaiSd->id}/kontrak-sk/{$skSd->id}/arsip")->assertForbidden();
        $this->post("/pegawai/{$pegawaiSd->id}/pelatihan/{$pelatihanSd->id}/arsip")->assertForbidden();
        $this->post("/pegawai/{$pegawaiSd->id}/sertifikasi/{$sertifikasiSd->id}/arsip")->assertForbidden();
    }

    public function test_sk_pengangkatan_tetap_updates_employee_status_syncs_mdm_and_closes_previous_contract_only(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pegawai = Pegawai::query()->where('rujukan_master_id', 1001)->firstOrFail();
        $pegawai->update(['status_kepegawaian' => 'kontrak']);

        $kontrakLama = KontrakSk::create([
            'pegawai_id' => $pegawai->id,
            'nomor_sk' => 'PKWT/2025/001',
            'jenis' => 'Kontrak Kerja (PKWT)',
            'tanggal_mulai' => '2025-07-01',
            'tanggal_berakhir' => '2026-07-01',
            'status' => 'aktif',
        ]);

        $skJabatan = KontrakSk::create([
            'pegawai_id' => $pegawai->id,
            'nomor_sk' => 'SK-JAB/2025/009',
            'jenis' => 'SK Jabatan Struktural',
            'tanggal_mulai' => '2025-08-01',
            'tanggal_berakhir' => null,
            'status' => 'aktif',
        ]);

        $this->actingAs($ketuaSdm)
            ->post("/pegawai/{$pegawai->id}/kontrak-sk", [
                'nomor_sk' => 'SK-GTY/2026/010',
                'jenis' => 'SK Pengangkatan Pegawai Tetap',
                'tanggal_mulai' => '2026-07-01',
                'tanggal_berakhir' => null,
                'status' => 'aktif',
                'ubah_status_kepegawaian' => 'tetap',
                'akhiri_kontrak_lama' => true,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        // Status kepegawaian di HRIS & Master Data tiruan ikut berubah menjadi tetap
        $this->assertSame('tetap', $pegawai->fresh()->status_kepegawaian);
        $this->assertDatabaseHas('referensi_pegawai_mock', [
            'id' => $pegawai->rujukan_master_id,
            'status_kepegawaian' => 'tetap',
        ]);

        // Kontrak lama otomatis berakhir, sedangkan SK Jabatan Struktural tetap aktif
        $this->assertSame('berakhir', $kontrakLama->fresh()->status);
        $this->assertSame('aktif', $skJabatan->fresh()->status);
    }

    public function test_dashboard_shows_h30_and_expired_contract_alerts_scoped_by_jenjang(): void
    {
        // Bersihkan SK bawaan seeder agar hitungan peringatan H-30 deterministik terhadap tanggal pengujian
        KontrakSk::query()->delete();

        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();

        $pegawaiSd = Pegawai::query()->where('rujukan_master_id', 1001)->firstOrFail();

        KontrakSk::create([
            'pegawai_id' => $pegawaiSd->id,
            'nomor_sk' => 'PKWT/H10/001',
            'jenis' => 'Kontrak Kerja (PKWT)',
            'tanggal_mulai' => now()->subMonths(11)->format('Y-m-d'),
            'tanggal_berakhir' => now()->addDays(10)->format('Y-m-d'),
            'status' => 'aktif',
        ]);

        KontrakSk::create([
            'pegawai_id' => $pegawaiSd->id,
            'nomor_sk' => 'PKWT/EXP/002',
            'jenis' => 'Kontrak Kerja (PKWT)',
            'tanggal_mulai' => now()->subYear()->format('Y-m-d'),
            'tanggal_berakhir' => now()->subDays(3)->format('Y-m-d'),
            'status' => 'aktif',
        ]);

        KontrakSk::create([
            'pegawai_id' => $pegawaiSd->id,
            'nomor_sk' => 'PKWT/SAFE/003',
            'jenis' => 'Kontrak Kerja (PKWT)',
            'tanggal_mulai' => now()->format('Y-m-d'),
            'tanggal_berakhir' => now()->addDays(60)->format('Y-m-d'),
            'status' => 'aktif',
        ]);

        // Ketua SDM & Kepala Sekolah SD melihat 2 kontrak SD yang perlu ditindaklanjuti (bukan yg 60 hari)
        $this->actingAs($ketuaSdm)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('stats.kontrak_akan_berakhir', 2)
                ->where('expiringContracts.0.nomor_sk', 'PKWT/EXP/002')
                ->where('expiringContracts.0.expiry_state', 'kadaluarsa')
                ->where('expiringContracts.1.nomor_sk', 'PKWT/H10/001')
                ->where('expiringContracts.1.expiry_state', 'akan_berakhir')
            );

        $this->actingAs($kepsekSd)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('stats.kontrak_akan_berakhir', 2));

        // Kepala Sekolah SMP tidak boleh melihat pengingat kontrak pegawai SD
        $this->actingAs($kepsekSmp)
            ->get('/dashboard')
            ->assertOk()
            ->assertInertia(fn ($page) => $page->where('stats.kontrak_akan_berakhir', 0));
    }

    public function test_operasional_sdm_pages_render_and_enforce_jenjang_isolation(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();

        $routes = [
            '/kontrak-sk',
            '/mutasi-promosi',
            '/pelatihan',
            '/sertifikasi',
            '/pelanggaran',
            '/pengakhiran-kerja',
        ];

        // Seluruh 6 menu operasional wajib login (guest diarahkan ke /login)
        foreach ($routes as $route) {
            $this->get($route)->assertRedirect('/login');
        }

        // Ketua SDM dapat membuka seluruh 6 halaman
        $this->actingAs($ketuaSdm);
        foreach ($routes as $route) {
            $this->get($route)->assertOk();
        }

        // Kepala Sekolah SMP hanya melihat data dan opsi pegawai jenjang SMP (tidak bocor jenjang SD)
        $this->actingAs($kepsekSmp)
            ->get('/kontrak-sk')
            ->assertOk()
            ->assertInertia(function ($page): void {
                $items = $page->toArray()['props']['items'];
                $options = $page->toArray()['props']['pegawaiOptions'];
                foreach ($items as $row) {
                    $this->assertSame('SMP', $row['jenjang_kode']);
                }
                foreach ($options as $opt) {
                    $this->assertSame('SMP', $opt['jenjang_kode']);
                }
            });
    }

    public function test_jabatan_struktural_crud_active_holder_and_auto_close_previous_position(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();
        $pegawaiSd = Pegawai::query()->where('rujukan_master_id', 1001)->firstOrFail();

        // Kepala Sekolah boleh melihat jabatan jenjangnya, tetapi ditolak 403 menambah/mengubah master jabatan
        $this->actingAs($kepsekSd)->get('/jabatan')->assertOk();
        $this->actingAs($kepsekSd)->post('/jabatan', [
            'jenjang_id' => $jenjangSd->id,
            'nama' => 'Jabatan Tidak Sah',
        ])->assertForbidden();

        // Ketua SDM menambahkan jabatan struktural baru
        $this->actingAs($ketuaSdm)
            ->post('/jabatan', [
                'jenjang_id' => $jenjangSd->id,
                'nama' => 'Koordinator Tahfidz SD',
                'is_kepala_sekolah' => false,
                'aktif' => true,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $jabatanBaru = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('nama', 'Koordinator Tahfidz SD')
            ->firstOrFail();

        // Ketua SDM juga dapat mengubah nama/status jabatan
        $this->actingAs($ketuaSdm)
            ->put("/jabatan/{$jabatanBaru->id}", [
                'jenjang_id' => $jenjangSd->id,
                'nama' => 'Koordinator Tahfidz & Al-Quran SD',
                'is_kepala_sekolah' => false,
                'aktif' => true,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $jabatanLama = Jabatan::query()
            ->where('jenjang_id', $jenjangSd->id)
            ->where('id', '!=', $jabatanBaru->id)
            ->firstOrFail();

        // Bersihkan riwayat jabatan pegawai SD agar transisi terukur bersih
        RiwayatJabatan::query()->where('pegawai_id', $pegawaiSd->id)->delete();

        $riwayatAwal = RiwayatJabatan::create([
            'pegawai_id' => $pegawaiSd->id,
            'jabatan_baru_id' => $jabatanLama->id,
            'jenis_perubahan' => 'pengangkatan',
            'tanggal_efektif' => '2025-07-01',
            'tanggal_selesai' => null,
        ]);

        // Promosi ke jabatan baru dengan akhiri_jabatan_lama = true -> jabatan lama otomatis ditutup H-1
        $this->actingAs($ketuaSdm)
            ->post("/pegawai/{$pegawaiSd->id}/riwayat-jabatan", [
                'jabatan_lama_id' => $jabatanLama->id,
                'jabatan_baru_id' => $jabatanBaru->id,
                'jenis_perubahan' => 'promosi',
                'tanggal_efektif' => '2026-07-01',
                'akhiri_jabatan_lama' => true,
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertSame('2026-06-30', $riwayatAwal->fresh()->tanggal_selesai?->format('Y-m-d'));
        $this->assertSame($jabatanBaru->id, $pegawaiSd->fresh()->currentJabatan()?->jabatan_baru_id);

        // Filter daftar pegawai berdasarkan jabatan_id menampilkan pegawai tersebut
        $this->actingAs($ketuaSdm)
            ->get("/pegawai?jabatan_id={$jabatanBaru->id}")
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->has('pegawaiList', 1)
                ->where('pegawaiList.0.id', $pegawaiSd->id)
                ->where('pegawaiList.0.jabatan_aktif.0.nama', 'Koordinator Tahfidz & Al-Quran SD')
            );
    }

    public function test_pengakhiran_kerja_auto_closes_contracts_positions_syncs_mdm_and_supports_reactivation_by_sdm_or_admin_only(): void
    {
        Storage::fake('local');

        $admin = User::query()->where('email', 'admin@putraharapan.id')->firstOrFail();
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pimpinan = User::query()->where('email', 'pimpinan@putraharapan.id')->firstOrFail();
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();

        $pegawaiSd = Pegawai::query()->where('rujukan_master_id', 1001)->firstOrFail();
        $jabatanSd = Jabatan::query()->where('jenjang_id', $pegawaiSd->jenjang_id)->firstOrFail();

        $kontrakAktif = KontrakSk::create([
            'pegawai_id' => $pegawaiSd->id,
            'nomor_sk' => 'PKWT/SD/2026/01',
            'jenis' => 'Kontrak Kerja (PKWT)',
            'tanggal_mulai' => '2026-01-01',
            'tanggal_berakhir' => '2026-12-31',
            'status' => 'aktif',
        ]);

        $jabatanAktif = RiwayatJabatan::create([
            'pegawai_id' => $pegawaiSd->id,
            'jabatan_baru_id' => $jabatanSd->id,
            'jenis_perubahan' => 'pengangkatan',
            'tanggal_efektif' => '2026-01-01',
            'tanggal_selesai' => null,
        ]);

        // Kepala Sekolah (meski di jenjangnya sendiri) & Pimpinan Yayasan dilarang mencatat pengakhiran (403)
        $this->actingAs($kepsekSd)
            ->post("/pegawai/{$pegawaiSd->id}/pengakhiran", [
                'jenis' => 'mengundurkan_diri',
                'tanggal' => '2026-09-15',
            ])
            ->assertForbidden();

        $this->actingAs($pimpinan)
            ->post("/pegawai/{$pegawaiSd->id}/pengakhiran", [
                'jenis' => 'mengundurkan_diri',
                'tanggal' => '2026-09-15',
            ])
            ->assertForbidden();

        // SDM Yayasan mencatat pengakhiran beserta nomor SK & berkas PDF
        $this->actingAs($ketuaSdm)
            ->post("/pegawai/{$pegawaiSd->id}/pengakhiran", [
                'jenis' => 'mengundurkan_diri',
                'tanggal' => '2026-09-15',
                'nomor_sk' => '099/YPH/SK-PHK/IX/2026',
                'keterangan' => 'Mengundurkan diri atas permintaan sendiri.',
                'berkas' => UploadedFile::fake()->create('sk-pengakhiran.pdf', 120, 'application/pdf'),
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $pegawaiSd->refresh();
        $pengakhiran = $pegawaiSd->pengakhiranKerja;
        $this->assertNotNull($pengakhiran);
        $this->assertSame('099/YPH/SK-PHK/IX/2026', $pengakhiran->nomor_sk);
        $this->assertNotNull($pengakhiran->lokasi_berkas);
        Storage::disk('local')->assertExists($pengakhiran->lokasi_berkas);

        // Kontrak aktif & jabatan aktif otomatis ditutup
        $this->assertSame('berakhir', $kontrakAktif->fresh()->status);
        $this->assertSame('2026-09-15', $kontrakAktif->fresh()->tanggal_berakhir?->format('Y-m-d'));
        $this->assertSame('2026-09-15', $jabatanAktif->fresh()->tanggal_selesai?->format('Y-m-d'));

        // MDM mock tersinkron is_aktif = false tanpa menghapus data
        $masterAfterTerminate = \Illuminate\Support\Facades\DB::table('referensi_pegawai_mock')
            ->where('id', $pegawaiSd->rujukan_master_id)
            ->first();
        $this->assertNotNull($masterAfterTerminate);
        $this->assertFalse((bool) $masterAfterTerminate->is_aktif);

        // Kepala Sekolah jenjangnya tetap boleh mengunduh berkas pengakhiran, tapi dilarang membatalkan
        $this->actingAs($kepsekSd)
            ->get("/pegawai/{$pegawaiSd->id}/pengakhiran/berkas")
            ->assertOk();

        $this->actingAs($kepsekSd)
            ->delete("/pegawai/{$pegawaiSd->id}/pengakhiran", ['alasan' => 'Tidak berwenang membatalkan'])
            ->assertForbidden();

        // Admin membatalkan pengakhiran -> pegawai aktif lagi & MDM kembali is_aktif = true
        $this->actingAs($admin)
            ->delete("/pegawai/{$pegawaiSd->id}/pengakhiran", [
                'alasan' => 'Pengunduran diri dibatalkan sesuai keputusan Yayasan.',
            ])
            ->assertRedirect()
            ->assertSessionHas('success');

        $this->assertFalse($pegawaiSd->fresh()->isNonaktif());
        $masterAfterReactivate = \Illuminate\Support\Facades\DB::table('referensi_pegawai_mock')
            ->where('id', $pegawaiSd->rujukan_master_id)
            ->first();
        $this->assertTrue((bool) $masterAfterReactivate->is_aktif);
        $this->assertDatabaseHas('audit_log', [
            'aksi' => 'pegawai.pengakhiran_dibatalkan',
        ]);
    }
}
