<?php

namespace App\Services\MasterData\DTO;

/**
 * Representasi KelasResource dari OpenAPI MDM.
 */
final readonly class KelasReferenceData
{
    public function __construct(
        public int $id,
        public string $kodeKelas,
        public string $namaKelas,
        public int $tingkat,
        public int $unitId,
        public ?UnitReferenceData $unit,
        public int $tahunAjaranId,
        public ?string $tahunAjaranNama,
        public bool $tahunAjaranAktif,
        public int $kapasitas,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public static function fromApiArray(array $payload): self
    {
        $unit = null;
        if (isset($payload['unit']) && is_array($payload['unit'])) {
            $unit = UnitReferenceData::fromApiArray($payload['unit']);
        }

        $tahunAjaran = isset($payload['tahun_ajaran']) && is_array($payload['tahun_ajaran'])
            ? $payload['tahun_ajaran']
            : null;

        return new self(
            id: (int) $payload['id'],
            kodeKelas: (string) ($payload['kode_kelas'] ?? ''),
            namaKelas: (string) ($payload['nama_kelas'] ?? ''),
            tingkat: (int) ($payload['tingkat'] ?? 0),
            unitId: (int) ($payload['unit_id'] ?? 0),
            unit: $unit,
            tahunAjaranId: (int) ($payload['tahun_ajaran_id'] ?? 0),
            tahunAjaranNama: isset($tahunAjaran['nama']) ? (string) $tahunAjaran['nama'] : null,
            tahunAjaranAktif: (bool) ($tahunAjaran['is_aktif'] ?? false),
            kapasitas: (int) ($payload['kapasitas'] ?? 0),
        );
    }

    /**
     * @return array<string, mixed>
     */
    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'kode_kelas' => $this->kodeKelas,
            'nama_kelas' => $this->namaKelas,
            'tingkat' => $this->tingkat,
            'unit_id' => $this->unitId,
            'unit' => $this->unit?->toArray(),
            'tahun_ajaran_id' => $this->tahunAjaranId,
            'tahun_ajaran_nama' => $this->tahunAjaranNama,
            'tahun_ajaran_aktif' => $this->tahunAjaranAktif,
            'kapasitas' => $this->kapasitas,
        ];
    }
}
