<?php

namespace App\Services\MasterData\Contracts;

use App\Services\MasterData\DTO\EmployeeReferenceData;

/**
 * Kontrak pengiriman data pegawai baru (Guru atau Karyawan) ke Master Data Management (MDM).
 *
 * Setiap pemanggilan HANYA mengirim tepat 1 permintaan sesuai kategori:
 * - kategori = 'guru'     → POST /v1/guru
 * - kategori = 'karyawan' → POST /v1/karyawan
 *
 * Tidak pernah mengirim ganda ke kedua endpoint.
 */
interface EmployeeMasterWriter
{
    public function driverName(): string;

    /**
     * @param  array{
     *   kategori: 'guru'|'karyawan',
     *   nik: string,
     *   nama: string,
     *   jenis_kelamin: 'L'|'P',
     *   tempat_lahir?: string|null,
     *   tanggal_lahir: string,
     *   unit_id: int,
     *   role: string,
     *   status_kepegawaian: 'tetap'|'kontrak'|'honorer',
     *   telepon: string,
     *   email: string,
     *   alamat?: string|null,
     *   pendidikan_terakhir?: string|null,
     *   tanggal_masuk: string,
     *   nip?: string|null,
     *   nuptk?: string|null,
     *   password: string
     * }  $payload
     */
    public function createEmployee(array $payload): EmployeeReferenceData;

    /**
     * Memperbarui biodata pegawai yang sudah ada di Master Data (MDM).
     * Mengirim tepat 1 permintaan PUT ke /v1/guru/{id} atau /v1/karyawan/{id}.
     *
     * @param  array{
     *   kategori: 'guru'|'karyawan'|'guru_dan_karyawan',
     *   nik: string,
     *   nama: string,
     *   jenis_kelamin: 'L'|'P',
     *   tempat_lahir?: string|null,
     *   tanggal_lahir: string,
     *   unit_id: int,
     *   role: string,
     *   roles?: list<string>,
     *   status_kepegawaian: 'tetap'|'kontrak'|'honorer',
     *   telepon: string,
     *   email: string,
     *   alamat?: string|null,
     *   pendidikan_terakhir?: string|null,
     *   tanggal_masuk: string,
     *   is_aktif?: bool,
     *   nip?: string|null,
     *   nuptk?: string|null,
     *   password?: string|null
     * }  $payload
     */
    public function updateEmployee(int $masterId, array $payload): EmployeeReferenceData;
}
