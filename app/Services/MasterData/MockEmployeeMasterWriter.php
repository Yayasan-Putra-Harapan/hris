<?php

namespace App\Services\MasterData;

use App\Models\Jenjang;
use App\Services\MasterData\Contracts\EmployeeMasterWriter;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Support\Facades\DB;

/**
 * Implementasi tiruan (mock) untuk membuat data Guru/Karyawan ke tabel referensi_pegawai_mock
 * saat MDM_DRIVER=mock (pengembangan lokal & pengujian otomatis, tanpa menyentuh server MDM asli).
 */
class MockEmployeeMasterWriter implements EmployeeMasterWriter
{
    public function __construct(
        private readonly MockEmployeeReferenceReader $reader,
    ) {}

    public function driverName(): string
    {
        return 'mock';
    }

    public function createEmployee(array $payload): EmployeeReferenceData
    {
        $email = trim((string) $payload['email']);
        $nik = trim((string) $payload['nik']);

        $duplicateNik = DB::table('referensi_pegawai_mock')->where('nik', $nik)->exists();
        if ($duplicateNik) {
            throw new MdmApiException('NIK sudah terdaftar pada Master Data tiruan.', 422);
        }

        $duplicateEmail = DB::table('referensi_pegawai_mock')->where('email', $email)->exists();
        if ($duplicateEmail) {
            throw new MdmApiException('Email sudah terdaftar pada Master Data tiruan.', 422);
        }

        $unitId = (int) $payload['unit_id'];
        $jenjang = Jenjang::query()
            ->where('mdm_unit_id', $unitId)
            ->orWhere('id', $unitId)
            ->first();

        $isGuru = $payload['kategori'] === 'guru';
        $role = $isGuru ? 'guru' : (string) $payload['role'];

        $nextId = max(2000, ((int) DB::table('referensi_pegawai_mock')->max('id')) + 1);
        $now = now();

        DB::table('referensi_pegawai_mock')->insert([
            'id' => $nextId,
            'nip' => isset($payload['nip']) && trim((string) $payload['nip']) !== '' ? trim((string) $payload['nip']) : null,
            'nuptk' => isset($payload['nuptk']) && trim((string) $payload['nuptk']) !== '' ? trim((string) $payload['nuptk']) : null,
            'nik' => $nik,
            'nama' => trim((string) $payload['nama']),
            'jenis_kelamin' => (string) $payload['jenis_kelamin'],
            'tempat_lahir' => isset($payload['tempat_lahir']) && trim((string) $payload['tempat_lahir']) !== '' ? trim((string) $payload['tempat_lahir']) : null,
            'tanggal_lahir' => (string) $payload['tanggal_lahir'],
            'unit_id' => $unitId,
            'unit_kode' => $jenjang?->kode ?? 'UNIT',
            'unit_nama' => $jenjang?->nama ?? "Unit #{$unitId}",
            'unit_jenjang' => $jenjang?->kode ?? 'SD',
            'role' => $role,
            'status_kepegawaian' => (string) $payload['status_kepegawaian'],
            'telepon' => trim((string) $payload['telepon']),
            'email' => $email,
            'alamat' => isset($payload['alamat']) && trim((string) $payload['alamat']) !== '' ? trim((string) $payload['alamat']) : null,
            'pendidikan_terakhir' => isset($payload['pendidikan_terakhir']) && trim((string) $payload['pendidikan_terakhir']) !== '' ? trim((string) $payload['pendidikan_terakhir']) : null,
            'tanggal_masuk' => (string) $payload['tanggal_masuk'],
            'is_aktif' => true,
            'foto_url' => '',
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $created = $this->reader->findEmployeeById($nextId);
        if (! $created) {
            throw new MdmApiException('Gagal membaca kembali data pegawai tiruan yang baru dibuat.', 500);
        }

        return $created;
    }

    public function updateEmployee(int $masterId, array $payload): EmployeeReferenceData
    {
        $exists = DB::table('referensi_pegawai_mock')->where('id', $masterId)->exists();
        if (! $exists) {
            throw new MdmApiException("Pegawai Master Data tiruan #{$masterId} tidak ditemukan.", 404);
        }

        $email = trim((string) $payload['email']);
        $nik = trim((string) $payload['nik']);

        $duplicateNik = DB::table('referensi_pegawai_mock')
            ->where('nik', $nik)
            ->where('id', '!=', $masterId)
            ->exists();
        if ($duplicateNik) {
            throw new MdmApiException('NIK sudah terdaftar pada Master Data tiruan.', 422);
        }

        $duplicateEmail = DB::table('referensi_pegawai_mock')
            ->where('email', $email)
            ->where('id', '!=', $masterId)
            ->exists();
        if ($duplicateEmail) {
            throw new MdmApiException('Email sudah terdaftar pada Master Data tiruan.', 422);
        }

        $unitId = (int) $payload['unit_id'];
        $jenjang = Jenjang::query()
            ->where('mdm_unit_id', $unitId)
            ->orWhere('id', $unitId)
            ->first();

        $kategori = (string) ($payload['kategori'] ?? 'karyawan');
        $role = $kategori === 'guru' ? 'guru' : (string) $payload['role'];

        DB::table('referensi_pegawai_mock')
            ->where('id', $masterId)
            ->update([
                'nip' => isset($payload['nip']) && trim((string) $payload['nip']) !== '' ? trim((string) $payload['nip']) : null,
                'nuptk' => isset($payload['nuptk']) && trim((string) $payload['nuptk']) !== '' ? trim((string) $payload['nuptk']) : null,
                'nik' => $nik,
                'nama' => trim((string) $payload['nama']),
                'jenis_kelamin' => (string) $payload['jenis_kelamin'],
                'tempat_lahir' => isset($payload['tempat_lahir']) && trim((string) $payload['tempat_lahir']) !== '' ? trim((string) $payload['tempat_lahir']) : null,
                'tanggal_lahir' => (string) $payload['tanggal_lahir'],
                'unit_id' => $unitId,
                'unit_kode' => $jenjang?->kode ?? 'UNIT',
                'unit_nama' => $jenjang?->nama ?? "Unit #{$unitId}",
                'unit_jenjang' => $jenjang?->kode ?? 'SD',
                'role' => $role,
                'status_kepegawaian' => (string) $payload['status_kepegawaian'],
                'telepon' => trim((string) $payload['telepon']),
                'email' => $email,
                'alamat' => isset($payload['alamat']) && trim((string) $payload['alamat']) !== '' ? trim((string) $payload['alamat']) : null,
                'pendidikan_terakhir' => isset($payload['pendidikan_terakhir']) && trim((string) $payload['pendidikan_terakhir']) !== '' ? trim((string) $payload['pendidikan_terakhir']) : null,
                'tanggal_masuk' => (string) $payload['tanggal_masuk'],
                'is_aktif' => array_key_exists('is_aktif', $payload) ? (bool) $payload['is_aktif'] : true,
                'updated_at' => now(),
            ]);

        $updated = $this->reader->findEmployeeById($masterId);
        if (! $updated) {
            throw new MdmApiException('Gagal membaca kembali data pegawai tiruan setelah diperbarui.', 500);
        }

        return $updated;
    }
}
