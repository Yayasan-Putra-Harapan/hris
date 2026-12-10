<?php

namespace App\Services\MasterData;

use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\User;
use App\Services\AuditLogService;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Menautkan referensi Unit dan Pegawai (Guru & Karyawan) dari sumber Master Data
 * ke tabel operasional HRIS (jenjang & pegawai) secara baca-saja terhadap MDM.
 *
 * Prinsip PRD v1.0 & Koreksi Master Prompt:
 * - Tidak pernah mengirim mutasi (POST/PUT/PATCH/DELETE) ke MDM.
 * - Tidak menyalin kolom identitas dasar (nama, NIK, email, telepon, alamat) ke DB HRIS.
 * - Hanya menyimpan rujukan_master_id dan atribut operasional HRIS.
 */
class MasterDataLinkService
{
    public function __construct(
        private readonly EmployeeReferenceReader $reader,
    ) {}

    /**
     * @return array{
     *   driver: string,
     *   units_synced: int,
     *   guru_count: int,
     *   karyawan_count: int,
     *   unique_employees: int,
     *   linked_created: int,
     *   already_linked: int,
     *   skipped_no_unit: int,
     *   archived_mock: int
     * }
     */
    public function syncLinks(?User $actor = null, bool $archiveOrphanMock = false): array
    {
        if ($this->reader instanceof MdmApiEmployeeReferenceReader) {
            $this->reader->flushCache();
        }

        $units = $this->reader->allUnits();
        $guruList = $this->reader->allGuru();
        $karyawanList = $this->reader->allKaryawan();
        $employees = $this->reader->allEmployees();

        $unitsSynced = 0;
        $jenjangByUnitId = [];
        $jenjangByKode = [];

        foreach ($units as $unit) {
            $kode = strtoupper(trim($unit->jenjang !== '' ? $unit->jenjang : $unit->kodeUnit));
            if ($kode === '') {
                continue;
            }

            $jenjang = Jenjang::query()
                ->where('mdm_unit_id', $unit->id)
                ->orWhere('kode', $kode)
                ->first();

            if ($jenjang) {
                $jenjang->update([
                    'kode' => $kode,
                    'nama' => $unit->namaUnit,
                    'mdm_unit_id' => $unit->id,
                    'aktif' => $unit->isAktif,
                ]);
            } else {
                $jenjang = Jenjang::create([
                    'kode' => $kode,
                    'nama' => $unit->namaUnit,
                    'mdm_unit_id' => $unit->id,
                    'aktif' => $unit->isAktif,
                ]);
            }

            $jenjangByUnitId[$unit->id] = $jenjang;
            $jenjangByKode[$kode] = $jenjang;
            $unitsSynced++;
        }

        // Pastikan jenjang lokal lain tetap terindeks untuk fallback
        foreach (Jenjang::query()->get() as $existingJenjang) {
            if ($existingJenjang->mdm_unit_id !== null) {
                $jenjangByUnitId[$existingJenjang->mdm_unit_id] ??= $existingJenjang;
            }
            $jenjangByKode[strtoupper($existingJenjang->kode)] ??= $existingJenjang;
        }

        $linkedCreated = 0;
        $alreadyLinked = 0;
        $pendidikanRefreshed = 0;
        $skippedNoUnit = 0;
        $activeMasterIds = [];

        foreach ($employees as $employee) {
            $activeMasterIds[] = $employee->id;

            $existing = Pegawai::query()
                ->where('rujukan_master_id', $employee->id)
                ->first();

            if ($existing) {
                // Lengkapi pendidikan_terakhir lokal bila masih kosong atau hanya jenjang polos (mis. "S1"),
                // sedangkan MDM memiliki teks lengkap dengan jurusan (mis. "S1 Pendidikan Matematika").
                if ($existing->diarsipkan_pada === null) {
                    $mdmPendidikan = self::sanitizePendidikan($employee->pendidikanTerakhir);
                    $currentLocal = trim((string) ($existing->pendidikan_terakhir ?? ''));
                    $isBareLevel = $currentLocal === ''
                        || in_array(strtoupper($currentLocal), ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'], true);

                    if ($mdmPendidikan !== null && $isBareLevel && $mdmPendidikan !== $currentLocal) {
                        $existing->update(['pendidikan_terakhir' => $mdmPendidikan]);
                        $pendidikanRefreshed++;
                    }
                }

                // Jika sebelumnya diarsipkan karena perpindahan driver, jangan otomatis membuka arsip.
                $alreadyLinked++;

                continue;
            }

            $jenjang = $this->resolveJenjang($employee, $jenjangByUnitId, $jenjangByKode);
            if (! $jenjang) {
                $skippedNoUnit++;

                continue;
            }

            Pegawai::create([
                'rujukan_master_id' => $employee->id,
                'jenjang_id' => $jenjang->id,
                'status_kepegawaian' => self::normalizeStatusKepegawaian($employee->statusKepegawaian),
                'tanggal_mulai_kerja' => self::normalizeTanggalMulai($employee->tanggalMasuk),
                'pendidikan_terakhir' => self::sanitizePendidikan($employee->pendidikanTerakhir),
            ]);

            $linkedCreated++;
        }

        $archivedMock = 0;
        if ($archiveOrphanMock && $this->reader->driverName() === 'api' && Schema::hasTable('referensi_pegawai_mock')) {
            $mockIds = DB::table('referensi_pegawai_mock')
                ->pluck('id')
                ->map(fn ($id) => (int) $id)
                ->all();

            $orphanMockIds = array_values(array_diff($mockIds, $activeMasterIds));

            if ($orphanMockIds !== []) {
                $archivedMock = Pegawai::query()
                    ->aktif()
                    ->whereIn('rujukan_master_id', $orphanMockIds)
                    ->update(['diarsipkan_pada' => now()]);
            }
        }

        $result = [
            'driver' => $this->reader->driverName(),
            'units_synced' => $unitsSynced,
            'guru_count' => $guruList->count(),
            'karyawan_count' => $karyawanList->count(),
            'unique_employees' => $employees->count(),
            'linked_created' => $linkedCreated,
            'already_linked' => $alreadyLinked,
            'pendidikan_refreshed' => $pendidikanRefreshed,
            'skipped_no_unit' => $skippedNoUnit,
            'archived_mock' => $archivedMock,
        ];

        AuditLogService::record(
            $actor,
            'mdm.tautan_disinkronkan',
            "Sumber Master Data ({$result['driver']})",
            sprintf(
                'Unit: %d, Guru: %d, Karyawan: %d, Unik: %d, Tautan baru: %d, Sudah tertaut: %d, Pendidikan dilengkapi: %d, Arsip mock: %d',
                $result['units_synced'],
                $result['guru_count'],
                $result['karyawan_count'],
                $result['unique_employees'],
                $result['linked_created'],
                $result['already_linked'],
                $result['pendidikan_refreshed'],
                $result['archived_mock']
            )
        );

        return $result;
    }

    /**
     * Menormalkan teks pendidikan bebas dari MDM (mis. "S2 Pendidikan Matematika", "S1 Teknik Informatika")
     * ke daftar baku pendidikan HRIS agar konsisten dengan validasi form dan kriteria SAW.
     */
    public static function normalizePendidikan(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        $text = strtoupper(trim($raw));
        if ($text === '') {
            return null;
        }

        if (preg_match('/\b(S3|DOKTOR|DR\.)\b/', $text) === 1 || str_starts_with($text, 'S3')) {
            return 'S3';
        }

        if (preg_match('/\b(S2|MAGISTER|M\.PD|M\.SI|M\.KOM|M\.M|M\.AG)\b/', $text) === 1 || str_starts_with($text, 'S2')) {
            return 'S2';
        }

        if (preg_match('/\b(S1|D4|SARJANA|S\.PD|S\.KOM|S\.AG|S\.E|S\.SI|S\.H)\b/', $text) === 1 || str_starts_with($text, 'S1')) {
            return 'S1';
        }

        if (preg_match('/\b(D3|A\.MD|DIPLOMA)\b/', $text) === 1 || str_starts_with($text, 'D3')) {
            return 'D3';
        }

        if (preg_match('/\b(SMA|SMK|MA|MAK|SLTA)\b/', $text) === 1) {
            return 'SMA/MA/SMK/MAK';
        }

        return null;
    }

    /**
     * Memastikan teks pendidikan terakhir (mis. "S1", "S1 Manajemen", "S2 Pendidikan Matematika")
     * memuat jenjang pendidikan baku yang dikenali HRIS dan SAW.
     */
    public static function isValidPendidikan(?string $raw): bool
    {
        return self::normalizePendidikan($raw) !== null;
    }

    /**
     * Menyimpan teks pendidikan lengkap (jenjang + jurusan/prodi, maks. 50 karakter) bila valid,
     * sambil tetap memastikan jenjang bakunya dikenali untuk perhitungan SAW.
     */
    public static function sanitizePendidikan(?string $raw): ?string
    {
        if ($raw === null) {
            return null;
        }

        $clean = trim(preg_replace('/\s+/', ' ', $raw) ?? '');
        if ($clean === '' || self::normalizePendidikan($clean) === null) {
            return null;
        }

        return mb_substr($clean, 0, 50);
    }

    public static function normalizeStatusKepegawaian(?string $raw): string
    {
        $status = strtolower(trim((string) $raw));

        return in_array($status, ['tetap', 'kontrak', 'honorer'], true) ? $status : 'tetap';
    }

    public static function normalizeTanggalMulai(?string $raw): string
    {
        $value = trim((string) $raw);
        if ($value === '') {
            return now()->format('Y-m-d');
        }

        try {
            return Carbon::parse($value)->format('Y-m-d');
        } catch (\Throwable) {
            return now()->format('Y-m-d');
        }
    }

    /**
     * @param  array<int, Jenjang>  $jenjangByUnitId
     * @param  array<string, Jenjang>  $jenjangByKode
     */
    private function resolveJenjang(EmployeeReferenceData $employee, array $jenjangByUnitId, array $jenjangByKode): ?Jenjang
    {
        if (isset($jenjangByUnitId[$employee->unitId])) {
            return $jenjangByUnitId[$employee->unitId];
        }

        $unitKode = strtoupper(trim((string) ($employee->unit?->jenjang ?: $employee->unit?->kodeUnit ?: '')));
        if ($unitKode !== '' && isset($jenjangByKode[$unitKode])) {
            return $jenjangByKode[$unitKode];
        }

        return null;
    }
}
