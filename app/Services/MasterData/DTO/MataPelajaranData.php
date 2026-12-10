<?php

namespace App\Services\MasterData\DTO;

/**
 * Representasi MataPelajaranResource dari OpenAPI MDM.
 */
final readonly class MataPelajaranData
{
    public function __construct(
        public int $id,
        public string $kodeMapel,
        public string $namaMapel,
        public int $unitId,
        public ?UnitReferenceData $unit,
        public string $kelompok,
        public int $bebanJam,
        public ?string $keterangan = null,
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

        return new self(
            id: (int) $payload['id'],
            kodeMapel: (string) ($payload['kode_mapel'] ?? ''),
            namaMapel: (string) ($payload['nama_mapel'] ?? ''),
            unitId: (int) ($payload['unit_id'] ?? 0),
            unit: $unit,
            kelompok: (string) ($payload['kelompok'] ?? 'wajib'),
            bebanJam: (int) ($payload['beban_jam'] ?? 0),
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
            'kode_mapel' => $this->kodeMapel,
            'nama_mapel' => $this->namaMapel,
            'unit_id' => $this->unitId,
            'unit' => $this->unit?->toArray(),
            'kelompok' => $this->kelompok,
            'beban_jam' => $this->bebanJam,
            'keterangan' => $this->keterangan,
        ];
    }
}
