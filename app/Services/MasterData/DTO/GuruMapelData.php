<?php

namespace App\Services\MasterData\DTO;

/**
 * Representasi GuruMapelResource dari OpenAPI MDM (/v1/guru-mapel).
 */
final readonly class GuruMapelData
{
    public function __construct(
        public int $id,
        public int $kelasId,
        public ?KelasReferenceData $kelas,
        public int $mataPelajaranId,
        public ?MataPelajaranData $mataPelajaran,
        public int $guruId,
        public ?EmployeeReferenceData $guru,
        public int $tahunAjaranId,
        public ?string $tahunAjaranNama,
        public bool $isAktif,
        public ?string $keterangan = null,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function fromApiArray(array $payload): self
    {
        $kelas = isset($payload['kelas']) && is_array($payload['kelas'])
            ? KelasReferenceData::fromApiArray($payload['kelas'])
            : null;

        $mapel = isset($payload['mata_pelajaran']) && is_array($payload['mata_pelajaran'])
            ? MataPelajaranData::fromApiArray($payload['mata_pelajaran'])
            : null;

        $guru = isset($payload['guru']) && is_array($payload['guru'])
            ? EmployeeReferenceData::fromApiArray($payload['guru'], 'guru')
            : null;

        $tahunAjaranNama = null;
        if (isset($payload['tahun_ajaran']) && is_array($payload['tahun_ajaran']) && isset($payload['tahun_ajaran']['nama'])) {
            $tahunAjaranNama = (string) $payload['tahun_ajaran']['nama'];
        } elseif ($kelas?->tahunAjaranNama !== null) {
            $tahunAjaranNama = $kelas->tahunAjaranNama;
        }

        return new self(
            id: (int) $payload['id'],
            kelasId: (int) ($payload['kelas_id'] ?? 0),
            kelas: $kelas,
            mataPelajaranId: (int) ($payload['mata_pelajaran_id'] ?? 0),
            mataPelajaran: $mapel,
            guruId: (int) ($payload['guru_id'] ?? 0),
            guru: $guru,
            tahunAjaranId: (int) ($payload['tahun_ajaran_id'] ?? 0),
            tahunAjaranNama: $tahunAjaranNama,
            isAktif: (bool) ($payload['is_aktif'] ?? true),
            keterangan: isset($payload['keterangan']) ? (string) $payload['keterangan'] : null,
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'kelas_id' => $this->kelasId,
            'kelas' => $this->kelas?->toArray(),
            'mata_pelajaran_id' => $this->mataPelajaranId,
            'mata_pelajaran' => $this->mataPelajaran?->toArray(),
            'guru_id' => $this->guruId,
            'guru' => $this->guru?->toArray(),
            'tahun_ajaran_id' => $this->tahunAjaranId,
            'tahun_ajaran_nama' => $this->tahunAjaranNama,
            'is_aktif' => $this->isAktif,
            'keterangan' => $this->keterangan,
        ];
    }
}
