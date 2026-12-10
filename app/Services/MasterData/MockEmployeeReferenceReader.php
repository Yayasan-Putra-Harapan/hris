<?php

namespace App\Services\MasterData;

use App\Models\Jenjang;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\DTO\UnitReferenceData;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Implementasi tiruan (mock) pembaca data referensi Master Data untuk pengembangan lokal.
 */
class MockEmployeeReferenceReader implements EmployeeReferenceReader
{
    public function driverName(): string
    {
        return 'mock';
    }

    public function allEmployees(): Collection
    {
        return DB::table('referensi_pegawai_mock')
            ->orderBy('id')
            ->get()
            ->map(fn (object $row): EmployeeReferenceData => $this->mapEmployeeRow($row));
    }

    public function allGuru(): Collection
    {
        return $this->allEmployees()
            ->filter(fn (EmployeeReferenceData $emp): bool => in_array('guru', $emp->roles, true))
            ->values();
    }

    public function allKaryawan(): Collection
    {
        return $this->allEmployees()
            ->filter(fn (EmployeeReferenceData $emp): bool => $emp->kategori !== 'guru')
            ->values();
    }

    public function findEmployeeById(int $masterId): ?EmployeeReferenceData
    {
        $row = DB::table('referensi_pegawai_mock')
            ->where('id', $masterId)
            ->first();

        return $row ? $this->mapEmployeeRow($row) : null;
    }

    public function employeesByJenjang(string $jenjangKode): Collection
    {
        $normalized = strtoupper(trim($jenjangKode));

        return DB::table('referensi_pegawai_mock')
            ->whereRaw('UPPER(unit_jenjang) = ?', [$normalized])
            ->orderBy('id')
            ->get()
            ->map(fn (object $row): EmployeeReferenceData => $this->mapEmployeeRow($row));
    }

    public function allUnits(): Collection
    {
        $countsByUnit = DB::table('referensi_pegawai_mock')
            ->select('unit_id', DB::raw('COUNT(*) as total'))
            ->groupBy('unit_id')
            ->pluck('total', 'unit_id');

        return Jenjang::query()
            ->orderBy('id')
            ->get()
            ->map(function (Jenjang $jenjang) use ($countsByUnit): UnitReferenceData {
                $unitId = $jenjang->mdm_unit_id ?? $jenjang->id;

                return new UnitReferenceData(
                    id: (int) $unitId,
                    kodeUnit: $jenjang->kode,
                    namaUnit: $jenjang->nama,
                    jenjang: $jenjang->kode,
                    alamat: 'Purwokerto (Data Tiruan)',
                    telepon: null,
                    email: null,
                    kepalaSekolah: null,
                    isAktif: (bool) $jenjang->aktif,
                    totalSiswa: null,
                    totalKaryawan: (int) ($countsByUnit[$unitId] ?? 0),
                );
            });
    }

    public function findUnitById(int $unitId): ?UnitReferenceData
    {
        return $this->allUnits()->first(fn (UnitReferenceData $unit): bool => $unit->id === $unitId);
    }

    private function mapEmployeeRow(object $row): EmployeeReferenceData
    {
        $unit = new UnitReferenceData(
            id: (int) $row->unit_id,
            kodeUnit: (string) $row->unit_kode,
            namaUnit: (string) $row->unit_nama,
            jenjang: (string) $row->unit_jenjang,
            alamat: null,
            telepon: null,
            email: null,
            kepalaSekolah: null,
            isAktif: true,
        );

        $role = (string) $row->role;
        $kategori = strtolower($role) === 'guru' ? 'guru' : 'karyawan';

        return new EmployeeReferenceData(
            id: (int) $row->id,
            nip: $row->nip !== null ? (string) $row->nip : null,
            nuptk: $row->nuptk !== null ? (string) $row->nuptk : null,
            nik: (string) $row->nik,
            nama: (string) $row->nama,
            jenisKelamin: (string) $row->jenis_kelamin,
            tempatLahir: $row->tempat_lahir !== null ? (string) $row->tempat_lahir : null,
            tanggalLahir: (string) $row->tanggal_lahir,
            unitId: (int) $row->unit_id,
            unit: $unit,
            role: $role,
            roles: [$role],
            kategori: $kategori,
            statusKepegawaian: (string) $row->status_kepegawaian,
            telepon: (string) $row->telepon,
            email: (string) $row->email,
            alamat: $row->alamat !== null ? (string) $row->alamat : null,
            pendidikanTerakhir: $row->pendidikan_terakhir !== null ? (string) $row->pendidikan_terakhir : null,
            tanggalMasuk: (string) $row->tanggal_masuk,
            isAktif: (bool) $row->is_aktif,
            fotoUrl: (string) ($row->foto_url ?? ''),
        );
    }
}
