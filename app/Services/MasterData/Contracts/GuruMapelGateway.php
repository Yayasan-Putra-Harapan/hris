<?php

namespace App\Services\MasterData\Contracts;

use App\Services\MasterData\DTO\GuruMapelData;
use App\Services\MasterData\DTO\KelasReferenceData;
use App\Services\MasterData\DTO\MataPelajaranData;
use Illuminate\Support\Collection;

/**
 * Kontrak integrasi plotting Guru Pengampu Mata Pelajaran dengan MDM
 * (/v1/guru-mapel, /v1/mata-pelajaran, /v1/kelas).
 */
interface GuruMapelGateway
{
    public function driverName(): string;

    /**
     * @return Collection<int, GuruMapelData>
     */
    public function allGuruMapel(): Collection;

    /**
     * @return Collection<int, MataPelajaranData>
     */
    public function allMataPelajaran(): Collection;

    /**
     * @return Collection<int, KelasReferenceData>
     */
    public function allKelas(): Collection;

    public function createGuruMapel(
        int $kelasId,
        int $mataPelajaranId,
        int $guruId,
        bool $isAktif = true,
        ?string $keterangan = null
    ): GuruMapelData;

    public function deleteGuruMapel(int $guruMapelId): void;
}
