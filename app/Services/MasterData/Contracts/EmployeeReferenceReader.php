<?php

namespace App\Services\MasterData\Contracts;

use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\DTO\UnitReferenceData;
use Illuminate\Support\Collection;

/**
 * Antarmuka pembaca referensi guru, karyawan, dan unit Master Data (FR-07 & NFR-09).
 *
 * Bersifat hanya baca (read-only): HRIS tidak pernah mengubah data Master Data.
 */
interface EmployeeReferenceReader
{
    public function driverName(): string;

    /**
     * Gabungan terdeduplikasi seluruh guru dan karyawan berdasarkan ID Master Data.
     *
     * @return Collection<int, EmployeeReferenceData>
     */
    public function allEmployees(): Collection;

    /**
     * Referensi khusus guru (endpoint /v1/guru).
     *
     * @return Collection<int, EmployeeReferenceData>
     */
    public function allGuru(): Collection;

    /**
     * Referensi khusus karyawan (endpoint /v1/karyawan).
     *
     * @return Collection<int, EmployeeReferenceData>
     */
    public function allKaryawan(): Collection;

    public function findEmployeeById(int $masterId): ?EmployeeReferenceData;

    /**
     * @return Collection<int, EmployeeReferenceData>
     */
    public function employeesByJenjang(string $jenjangKode): Collection;

    /**
     * @return Collection<int, UnitReferenceData>
     */
    public function allUnits(): Collection;

    public function findUnitById(int $unitId): ?UnitReferenceData;
}
