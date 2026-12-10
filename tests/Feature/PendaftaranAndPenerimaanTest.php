<?php

namespace Tests\Feature;

use App\Enums\StatusPendaftaran;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\Pendaftaran;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class PendaftaranAndPenerimaanTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    public function test_tc05_public_applicant_submits_form_with_private_attachment(): void
    {
        Storage::fake('local');

        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();

        $response = $this->post('/pendaftaran', [
            'nama_pelamar' => 'Fauzan Hakim, S.Pd.',
            'telepon' => '081299887766',
            'email' => 'fauzan.hakim@dummy.id',
            'pendidikan_terakhir' => 'S1',
            'jenjang_id' => $jenjangSd->id,
            'posisi' => 'Guru IPA SD',
            'berkas' => [
                [
                    'jenis' => 'CV',
                    'file' => UploadedFile::fake()->create('cv-fauzan.pdf', 120, 'application/pdf'),
                ],
            ],
        ]);

        $response->assertRedirect('/pendaftaran');
        $response->assertSessionHas('success');

        $pendaftaran = Pendaftaran::query()->where('nama_pelamar', 'Fauzan Hakim, S.Pd.')->firstOrFail();
        $this->assertSame('081299887766', $pendaftaran->telepon);
        $this->assertSame('fauzan.hakim@dummy.id', $pendaftaran->email);
        $this->assertSame(StatusPendaftaran::TERDAFTAR, $pendaftaran->status);
        $this->assertCount(1, $pendaftaran->berkas);
        $this->assertCount(1, $pendaftaran->riwayatStatus);

        $berkas = $pendaftaran->berkas->first();
        Storage::disk('local')->assertExists($berkas->lokasi_berkas);

        // Berkas unggahan tidak dapat dibuka tanpa login (NFR-02)
        $this->get("/pelamar/{$pendaftaran->id}/berkas/{$berkas->id}")->assertRedirect('/login');

        // Kepala Sekolah jenjang lain ditolak mengunduh berkas (FR-03 + NFR-02)
        $kepsekSmp = User::query()->where('email', 'kepsek.smp@putraharapan.id')->firstOrFail();
        $this->actingAs($kepsekSmp)
            ->get("/pelamar/{$pendaftaran->id}/berkas/{$berkas->id}")
            ->assertForbidden();

        // Kepala Sekolah SD berwenang dapat mengunduh berkas
        $kepsekSd = User::query()->where('email', 'kepsek.sd@putraharapan.id')->firstOrFail();
        $this->actingAs($kepsekSd)
            ->get("/pelamar/{$pendaftaran->id}/berkas/{$berkas->id}")
            ->assertOk();
    }

    public function test_tc06_status_update_records_actor_and_converts_accepted_applicant_to_pegawai(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pendaftaran = Pendaftaran::query()->where('nama_pelamar', 'Aulia Rahman, S.Pd.')->firstOrFail();

        $this->actingAs($ketuaSdm);

        // Tidak boleh konversi sebelum status Diterima
        $this->post("/pelamar/{$pendaftaran->id}/terima-pegawai", [
            'rujukan_master_id' => 2001,
            'status_kepegawaian' => 'kontrak',
            'tanggal_mulai_kerja' => '2026-10-15',
        ])->assertSessionHasErrors('status');

        // Ubah status searah -> seleksi_administrasi -> wawancara -> diterima (FR-09)
        $this->patch("/pelamar/{$pendaftaran->id}/status", [
            'status' => 'seleksi_administrasi',
            'catatan' => 'Berkas lengkap.',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->patch("/pelamar/{$pendaftaran->id}/status", [
            'status' => 'wawancara',
            'catatan' => 'Jadwal wawancara Senin 09.00 WIB.',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->patch("/pelamar/{$pendaftaran->id}/status", [
            'status' => 'diterima',
            'catatan' => 'Lulus wawancara.',
        ])->assertRedirect()->assertSessionHasNoErrors();

        $pendaftaran->refresh();
        $this->assertSame(StatusPendaftaran::DITERIMA, $pendaftaran->status);

        $latestLog = $pendaftaran->riwayatStatus()->first();
        $this->assertSame('diterima', $latestLog->status_baru);
        $this->assertSame($ketuaSdm->id, $latestLog->diubah_oleh);
        $this->assertNotNull($latestLog->diubah_pada);

        // Konversi menjadi pegawai dengan pendidikan terbawa (FR-10)
        $response = $this->post("/pelamar/{$pendaftaran->id}/terima-pegawai", [
            'rujukan_master_id' => 2001,
            'status_kepegawaian' => 'kontrak',
            'tanggal_mulai_kerja' => '2026-10-15',
        ]);

        $pegawai = Pegawai::query()->where('rujukan_master_id', 2001)->firstOrFail();
        $response->assertRedirect("/pegawai/{$pegawai->id}");

        $this->assertSame($pendaftaran->jenjang_id, $pegawai->jenjang_id);
        $this->assertSame($pendaftaran->pendidikan_terakhir, $pegawai->pendidikan_terakhir);
        $this->assertSame($pegawai->id, $pendaftaran->fresh()->pegawai_id);

        // Tidak boleh dikonversi dua kali (relasi 1:1 PRD 8.3)
        $this->post("/pelamar/{$pendaftaran->id}/terima-pegawai", [
            'rujukan_master_id' => 2002,
            'status_kepegawaian' => 'kontrak',
            'tanggal_mulai_kerja' => '2026-10-15',
        ])->assertSessionHasErrors('pegawai_id');
    }

    public function test_selection_status_is_strictly_forward_only_and_final_states_cannot_change(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $this->actingAs($ketuaSdm);

        // Pelamar berstatus Terdaftar tidak boleh lompat langsung ke Wawancara atau Diterima
        $terdaftar = Pendaftaran::query()->where('nama_pelamar', 'Aulia Rahman, S.Pd.')->firstOrFail();
        $this->patch("/pelamar/{$terdaftar->id}/status", ['status' => 'wawancara'])
            ->assertSessionHasErrors('status');
        $this->patch("/pelamar/{$terdaftar->id}/status", ['status' => 'diterima'])
            ->assertSessionHasErrors('status');

        // Pelamar berstatus Wawancara tidak boleh mundur ke Terdaftar atau Seleksi Administrasi
        $wawancara = Pendaftaran::query()->where('nama_pelamar', 'Nadia Kusuma, M.Pd.')->firstOrFail();
        $this->patch("/pelamar/{$wawancara->id}/status", ['status' => 'terdaftar'])
            ->assertSessionHasErrors('status');
        $this->patch("/pelamar/{$wawancara->id}/status", ['status' => 'seleksi_administrasi'])
            ->assertSessionHasErrors('status');

        // Pelamar berstatus Ditolak bersifat final (selesai)
        $this->patch("/pelamar/{$wawancara->id}/status", ['status' => 'ditolak'])
            ->assertRedirect()
            ->assertSessionHasNoErrors();
        $this->patch("/pelamar/{$wawancara->id}/status", ['status' => 'wawancara'])
            ->assertSessionHasErrors('status');
        $this->patch("/pelamar/{$wawancara->id}/status", ['status' => 'diterima'])
            ->assertSessionHasErrors('status');

        // Pelamar berstatus Diterima bersifat final (selesai)
        $diterima = Pendaftaran::query()->where('nama_pelamar', 'Bagus Saputra, S.Pd.')->firstOrFail();
        $this->patch("/pelamar/{$diterima->id}/status", ['status' => 'ditolak'])
            ->assertSessionHasErrors('status');
        $this->patch("/pelamar/{$diterima->id}/status", ['status' => 'terdaftar'])
            ->assertSessionHasErrors('status');
    }

    public function test_ketua_sdm_archives_pendaftaran_without_hard_delete(): void
    {
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->firstOrFail();
        $pendaftaran = Pendaftaran::query()->firstOrFail();

        $this->actingAs($ketuaSdm)
            ->post("/pelamar/{$pendaftaran->id}/arsip")
            ->assertRedirect('/pelamar');

        $this->assertDatabaseHas('pendaftaran', ['id' => $pendaftaran->id]);
        $this->assertNotNull($pendaftaran->fresh()->diarsipkan_pada);
    }

    public function test_applicant_education_supports_major_and_rejects_unrecognized_level(): void
    {
        $jenjangSd = Jenjang::query()->where('kode', 'SD')->firstOrFail();

        // Pendidikan dengan jenjang + jurusan disimpan utuh
        $this->post('/pendaftaran', [
            'nama_pelamar' => 'Rina Kartika, S.Pd.',
            'telepon' => '081233445566',
            'email' => 'rina.kartika@dummy.id',
            'pendidikan_terakhir' => 'S1 Pendidikan Matematika',
            'jenjang_id' => $jenjangSd->id,
            'posisi' => 'Guru Matematika SD',
        ])->assertRedirect('/pendaftaran')->assertSessionHas('success');

        $this->assertDatabaseHas('pendaftaran', [
            'nama_pelamar' => 'Rina Kartika, S.Pd.',
            'pendidikan_terakhir' => 'S1 Pendidikan Matematika',
        ]);

        // Teks tanpa jenjang baku ditolak
        $this->post('/pendaftaran', [
            'nama_pelamar' => 'Pelamar Tanpa Jenjang',
            'telepon' => '081200000001',
            'email' => 'tanpa.jenjang@dummy.id',
            'pendidikan_terakhir' => 'Kursus Komputer',
            'jenjang_id' => $jenjangSd->id,
            'posisi' => 'Staf IT',
        ])->assertSessionHasErrors('pendidikan_terakhir');
    }
}
