<?php

namespace App\Services\MasterData\DTO;

/**
 * Representasi read-only dari UnitResource pada OpenAPI MDM Yayasan Pendidikan Putra Harapan.
 */
final readonly class UnitReferenceData
{
    public function __construct(
        public int $id,
        public string $kodeUnit,
        public string $namaUnit,
        public string $jenjang,
        public ?string $alamat,
        public ?string $telepon,
        public ?string $email,
        public ?string $kepalaSekolah,
        public bool $isAktif,
        public ?int $totalSiswa = null,
        public ?int $totalKaryawan = null,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function fromApiArray(array $payload): self
    {
        return new self(
            id: (int) $payload['id'],
            kodeUnit: (string) $payload['kode_unit'],
            namaUnit: (string) $payload['nama_unit'],
            jenjang: (string) $payload['jenjang'],
            alamat: isset($payload['alamat']) ? (string) $payload['alamat'] : null,
            telepon: isset($payload['telepon']) ? (string) $payload['telepon'] : null,
            email: isset($payload['email']) ? (string) $payload['email'] : null,
            kepalaSekolah: isset($payload['kepala_sekolah']) ? (string) $payload['kepala_sekolah'] : null,
            isAktif: (bool) ($payload['is_aktif'] ?? true),
            totalSiswa: isset($payload['total_siswa']) ? (int) $payload['total_siswa'] : null,
            totalKaryawan: isset($payload['total_karyawan']) ? (int) $payload['total_karyawan'] : null,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'kode_unit' => $this->kodeUnit,
            'nama_unit' => $this->namaUnit,
            'jenjang' => $this->jenjang,
            'alamat' => $this->alamat,
            'telepon' => $this->telepon,
            'email' => $this->email,
            'kepala_sekolah' => $this->kepalaSekolah,
            'is_aktif' => $this->isAktif,
            'total_siswa' => $this->totalSiswa,
            'total_karyawan' => $this->totalKaryawan,
        ];
    }
}
