<?php

namespace App\Services\MasterData;

use App\Services\MasterData\Contracts\GuruMapelGateway;
use App\Services\MasterData\DTO\GuruMapelData;
use App\Services\MasterData\DTO\KelasReferenceData;
use App\Services\MasterData\DTO\MataPelajaranData;
use App\Services\MasterData\DTO\UnitReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Implementasi tiruan (mock) untuk plotting Guru Pengampu Mata Pelajaran
 * saat MDM_DRIVER=mock (pengembangan lokal & pengujian otomatis).
 */
class MockGuruMapelGateway implements GuruMapelGateway
{
    public function __construct(
        private readonly MockEmployeeReferenceReader $employeeReader,
    ) {}

    public function driverName(): string
    {
        return 'mock';
    }

    public function allGuruMapel(): Collection
    {
        $kelasMap = $this->allKelas()->keyBy('id');
        $mapelMap = $this->allMataPelajaran()->keyBy('id');
        $guruMap = $this->employeeReader->allEmployees()->keyBy('id');

        return DB::table('referensi_guru_mapel_mock')
            ->orderByDesc('id')
            ->get()
            ->map(function (object $row) use ($kelasMap, $mapelMap, $guruMap): GuruMapelData {
                /** @var KelasReferenceData|null $kelas */
                $kelas = $kelasMap->get((int) $row->kelas_id);
                /** @var MataPelajaranData|null $mapel */
                $mapel = $mapelMap->get((int) $row->mata_pelajaran_id);
                $guru = $guruMap->get((int) $row->guru_id);

                return new GuruMapelData(
                    id: (int) $row->id,
                    kelasId: (int) $row->kelas_id,
                    kelas: $kelas,
                    mataPelajaranId: (int) $row->mata_pelajaran_id,
                    mataPelajaran: $mapel,
                    guruId: (int) $row->guru_id,
                    guru: $guru,
                    tahunAjaranId: $kelas?->tahunAjaranId ?? 1,
                    tahunAjaranNama: $kelas?->tahunAjaranNama ?? 'Tahun Ajaran 2026/2027 Semester Ganjil',
                    isAktif: (bool) $row->is_aktif,
                    keterangan: $row->keterangan !== null ? (string) $row->keterangan : null,
                );
            })
            ->values();
    }

    public function allMataPelajaran(): Collection
    {
        $units = $this->employeeReader->allUnits()->keyBy('id');

        $catalog = [
            ['id' => 101, 'kode' => 'MAT-SD', 'nama' => 'Matematika', 'unit_id' => 3, 'kelompok' => 'wajib', 'jam' => 4],
            ['id' => 102, 'kode' => 'IPA-SD', 'nama' => 'Ilmu Pengetahuan Alam', 'unit_id' => 3, 'kelompok' => 'wajib', 'jam' => 4],
            ['id' => 103, 'kode' => 'BIN-SD', 'nama' => 'Bahasa Indonesia', 'unit_id' => 3, 'kelompok' => 'wajib', 'jam' => 4],
            ['id' => 201, 'kode' => 'MAT-SMP', 'nama' => 'Matematika', 'unit_id' => 4, 'kelompok' => 'wajib', 'jam' => 4],
            ['id' => 202, 'kode' => 'BIG-SMP', 'nama' => 'Bahasa Inggris', 'unit_id' => 4, 'kelompok' => 'wajib', 'jam' => 3],
            ['id' => 203, 'kode' => 'INF-SMP', 'nama' => 'Informatika', 'unit_id' => 4, 'kelompok' => 'wajib', 'jam' => 2],
            ['id' => 301, 'kode' => 'MAT-SMA', 'nama' => 'Matematika', 'unit_id' => 5, 'kelompok' => 'wajib', 'jam' => 4],
            ['id' => 302, 'kode' => 'INF-SMA', 'nama' => 'Informatika', 'unit_id' => 5, 'kelompok' => 'peminatan', 'jam' => 3],
            ['id' => 401, 'kode' => 'THZ-BOARDING', 'nama' => "Tahfidz Al-Qur'an", 'unit_id' => 6, 'kelompok' => 'muatan_lokal', 'jam' => 3],
            ['id' => 501, 'kode' => 'TEM-TK', 'nama' => 'Tematik PAUD', 'unit_id' => 2, 'kelompok' => 'wajib', 'jam' => 4],
        ];

        return collect($catalog)->map(function (array $item) use ($units): MataPelajaranData {
            /** @var UnitReferenceData|null $unit */
            $unit = $units->get($item['unit_id']);

            return new MataPelajaranData(
                id: $item['id'],
                kodeMapel: $item['kode'],
                namaMapel: $item['nama'],
                unitId: $item['unit_id'],
                unit: $unit,
                kelompok: $item['kelompok'],
                bebanJam: $item['jam'],
                keterangan: 'Data tiruan pengembangan lokal',
            );
        })->values();
    }

    public function allKelas(): Collection
    {
        $units = $this->employeeReader->allUnits()->keyBy('id');

        $catalog = [
            ['id' => 11, 'kode' => 'KLS-TK-A', 'nama' => 'Kelas TK A', 'tingkat' => 1, 'unit_id' => 2],
            ['id' => 21, 'kode' => 'KLS-SD-5A', 'nama' => 'Kelas 5A - SD Putra Harapan', 'tingkat' => 5, 'unit_id' => 3],
            ['id' => 22, 'kode' => 'KLS-SD-6A', 'nama' => 'Kelas 6A - SD Putra Harapan', 'tingkat' => 6, 'unit_id' => 3],
            ['id' => 31, 'kode' => 'KLS-SMP-7A', 'nama' => 'Kelas 7A - SMP Putra Harapan', 'tingkat' => 7, 'unit_id' => 4],
            ['id' => 32, 'kode' => 'KLS-SMP-8A', 'nama' => 'Kelas 8A - SMP Putra Harapan', 'tingkat' => 8, 'unit_id' => 4],
            ['id' => 41, 'kode' => 'KLS-SMA-10A', 'nama' => 'Kelas 10A - SMA Putra Harapan', 'tingkat' => 10, 'unit_id' => 5],
            ['id' => 51, 'kode' => 'KLS-BOARDING-10A', 'nama' => 'Kelas 10A - Boarding School', 'tingkat' => 10, 'unit_id' => 6],
        ];

        return collect($catalog)->map(function (array $item) use ($units): KelasReferenceData {
            /** @var UnitReferenceData|null $unit */
            $unit = $units->get($item['unit_id']);

            return new KelasReferenceData(
                id: $item['id'],
                kodeKelas: $item['kode'],
                namaKelas: $item['nama'],
                tingkat: $item['tingkat'],
                unitId: $item['unit_id'],
                unit: $unit,
                tahunAjaranId: 1,
                tahunAjaranNama: 'Tahun Ajaran 2026/2027 Semester Ganjil',
                tahunAjaranAktif: true,
                kapasitas: 30,
            );
        })->values();
    }

    public function createGuruMapel(
        int $kelasId,
        int $mataPelajaranId,
        int $guruId,
        bool $isAktif = true,
        ?string $keterangan = null
    ): GuruMapelData {
        $exists = DB::table('referensi_guru_mapel_mock')
            ->where('guru_id', $guruId)
            ->where('kelas_id', $kelasId)
            ->where('mata_pelajaran_id', $mataPelajaranId)
            ->exists();

        if ($exists) {
            throw new MdmApiException('Plotting guru untuk kelas dan mata pelajaran tersebut sudah terdaftar.', 422);
        }

        $now = now();
        $id = DB::table('referensi_guru_mapel_mock')->insertGetId([
            'guru_id' => $guruId,
            'kelas_id' => $kelasId,
            'mata_pelajaran_id' => $mataPelajaranId,
            'is_aktif' => $isAktif,
            'keterangan' => $keterangan !== null && trim($keterangan) !== '' ? trim($keterangan) : null,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        $created = $this->allGuruMapel()->firstWhere('id', $id);
        if (! $created) {
            throw new MdmApiException('Gagal membaca kembali data plotting tiruan.', 500);
        }

        return $created;
    }

    public function deleteGuruMapel(int $guruMapelId): void
    {
        $deleted = DB::table('referensi_guru_mapel_mock')
            ->where('id', $guruMapelId)
            ->delete();

        if ($deleted === 0) {
            throw new MdmApiException('Data plotting guru mapel tidak ditemukan.', 404);
        }
    }
}
