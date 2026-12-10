<?php

namespace App\Services\MasterData\DTO;

/**
 * Representasi read-only dari KaryawanResource (digunakan oleh /v1/guru dan /v1/karyawan)
 * pada OpenAPI 3.1.0 MDM Yayasan Pendidikan Putra Harapan.
 */
final readonly class EmployeeReferenceData
{
    /**
     * @param  list<string>  $roles
     */
    public function __construct(
        public int $id,
        public ?string $nip,
        public ?string $nuptk,
        public string $nik,
        public string $nama,
        public string $jenisKelamin,
        public ?string $tempatLahir,
        public string $tanggalLahir,
        public int $unitId,
        public ?UnitReferenceData $unit,
        public string $role,
        public array $roles,
        public string $kategori, // guru | karyawan | guru_dan_karyawan
        public string $statusKepegawaian,
        public string $telepon,
        public string $email,
        public ?string $alamat,
        public ?string $pendidikanTerakhir,
        public string $tanggalMasuk,
        public bool $isAktif,
        public string $fotoUrl,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function fromApiArray(array $payload, ?string $sourceEndpoint = null): self
    {
        $unit = null;
        if (isset($payload['unit']) && is_array($payload['unit'])) {
            $unit = UnitReferenceData::fromApiArray($payload['unit']);
        }

        $primaryRole = (string) ($payload['role'] ?? 'staf');
        $rawRoles = $payload['roles'] ?? null;

        if (is_array($rawRoles)) {
            $roles = array_values(array_unique(array_filter(array_map('strval', $rawRoles))));
        } elseif (is_string($rawRoles) && trim($rawRoles) !== '') {
            $roles = array_values(array_unique(array_filter(array_map('trim', explode(',', $rawRoles)))));
        } else {
            $roles = [$primaryRole];
        }

        if ($roles === []) {
            $roles = [$primaryRole];
        }

        $kategori = self::resolveCategory($roles, $primaryRole, $sourceEndpoint);

        return new self(
            id: (int) $payload['id'],
            nip: isset($payload['nip']) ? (string) $payload['nip'] : null,
            nuptk: isset($payload['nuptk']) ? (string) $payload['nuptk'] : null,
            nik: (string) ($payload['nik'] ?? ''),
            nama: (string) $payload['nama'],
            jenisKelamin: (string) ($payload['jenis_kelamin'] ?? ''),
            tempatLahir: isset($payload['tempat_lahir']) ? (string) $payload['tempat_lahir'] : null,
            tanggalLahir: (string) ($payload['tanggal_lahir'] ?? ''),
            unitId: (int) $payload['unit_id'],
            unit: $unit,
            role: $primaryRole,
            roles: $roles,
            kategori: $kategori,
            statusKepegawaian: (string) ($payload['status_kepegawaian'] ?? 'tetap'),
            telepon: (string) ($payload['telepon'] ?? ''),
            email: (string) ($payload['email'] ?? ''),
            alamat: isset($payload['alamat']) ? (string) $payload['alamat'] : null,
            pendidikanTerakhir: isset($payload['pendidikan_terakhir']) ? (string) $payload['pendidikan_terakhir'] : null,
            tanggalMasuk: (string) ($payload['tanggal_masuk'] ?? ''),
            isAktif: (bool) ($payload['is_aktif'] ?? true),
            fotoUrl: (string) ($payload['foto_url'] ?? ''),
        );
    }

    public function withMergedSource(self $other): self
    {
        $mergedRoles = array_values(array_unique([...$this->roles, ...$other->roles]));
        $kategori = self::resolveCategory($mergedRoles, $this->role, 'keduanya');

        return new self(
            id: $this->id,
            nip: $this->nip ?? $other->nip,
            nuptk: $this->nuptk ?? $other->nuptk,
            nik: $this->nik !== '' ? $this->nik : $other->nik,
            nama: $this->nama,
            jenisKelamin: $this->jenisKelamin,
            tempatLahir: $this->tempatLahir ?? $other->tempatLahir,
            tanggalLahir: $this->tanggalLahir,
            unitId: $this->unitId,
            unit: $this->unit ?? $other->unit,
            role: $this->role,
            roles: $mergedRoles,
            kategori: $kategori,
            statusKepegawaian: $this->statusKepegawaian,
            telepon: $this->telepon,
            email: $this->email,
            alamat: $this->alamat ?? $other->alamat,
            pendidikanTerakhir: $this->pendidikanTerakhir ?? $other->pendidikanTerakhir,
            tanggalMasuk: $this->tanggalMasuk,
            isAktif: $this->isAktif,
            fotoUrl: $this->fotoUrl !== '' ? $this->fotoUrl : $other->fotoUrl,
        );
    }

    /**
     * @param  list<string>  $roles
     */
    private static function resolveCategory(array $roles, string $primaryRole, ?string $sourceEndpoint): string
    {
        $lowerRoles = array_map('strtolower', $roles);
        $hasGuru = in_array('guru', $lowerRoles, true) || strtolower($primaryRole) === 'guru';
        $hasNonGuru = count(array_filter($lowerRoles, fn (string $r) => $r !== 'guru')) > 0;

        if ($sourceEndpoint === 'keduanya' || ($hasGuru && $hasNonGuru)) {
            return 'guru_dan_karyawan';
        }

        if ($sourceEndpoint === 'guru' || $hasGuru) {
            return 'guru';
        }

        return 'karyawan';
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'nip' => $this->nip,
            'nuptk' => $this->nuptk,
            'nik' => $this->nik,
            'nama' => $this->nama,
            'jenis_kelamin' => $this->jenisKelamin,
            'tempat_lahir' => $this->tempatLahir,
            'tanggal_lahir' => $this->tanggalLahir,
            'unit_id' => $this->unitId,
            'unit' => $this->unit?->toArray(),
            'role' => $this->role,
            'roles' => $this->roles,
            'kategori' => $this->kategori,
            'status_kepegawaian' => $this->statusKepegawaian,
            'telepon' => $this->telepon,
            'email' => $this->email,
            'alamat' => $this->alamat,
            'pendidikan_terakhir' => $this->pendidikanTerakhir,
            'tanggal_masuk' => $this->tanggalMasuk,
            'is_aktif' => $this->isAktif,
            'foto_url' => $this->fotoUrl,
        ];
    }
}
