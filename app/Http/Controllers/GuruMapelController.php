<?php

namespace App\Http\Controllers;

use App\Services\AuditLogService;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Contracts\GuruMapelGateway;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\DTO\GuruMapelData;
use App\Services\MasterData\DTO\KelasReferenceData;
use App\Services\MasterData\DTO\MataPelajaranData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Pengelolaan plotting Guru Pengampu Mata Pelajaran terintegrasi langsung ke REST API MDM
 * (GET/POST /v1/guru-mapel & DELETE /v1/guru-mapel/{id}).
 *
 * Pembatasan jenjang diterapkan di backend sesuai Matriks 4.2:
 * - Ketua SDM & Pimpinan Yayasan: semua jenjang.
 * - Kepala Sekolah: hanya guru, kelas, dan mapel pada jenjangnya sendiri.
 */
class GuruMapelController extends Controller
{
    public function index(
        Request $request,
        EmployeeReferenceReader $employeeReader,
        GuruMapelGateway $guruMapelGateway
    ): Response {
        $user = $request->user();
        $userJenjangKode = $user->hasAllJenjangAccess()
            ? null
            : strtoupper((string) ($user->jenjang?->kode ?? ''));

        $guruOptions = [];
        $guruMapelList = [];
        $mataPelajaranOptions = [];
        $kelasOptions = [];
        $mdmError = null;

        try {
            $employees = $user->hasAllJenjangAccess()
                ? $employeeReader->allEmployees()
                : ($user->jenjang ? $employeeReader->employeesByJenjang($user->jenjang->kode) : collect());

            $guruOptions = $employees
                ->filter(fn (EmployeeReferenceData $emp): bool => in_array($emp->kategori, ['guru', 'guru_dan_karyawan'], true))
                ->map(fn (EmployeeReferenceData $emp) => [
                    'id' => $emp->id,
                    'nip' => $emp->nip,
                    'nama' => $emp->nama,
                    'unit_id' => $emp->unitId,
                    'unit' => $emp->unit?->toArray(),
                    'kategori' => $emp->kategori,
                ])
                ->values()
                ->all();
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        try {
            $allPlotting = $guruMapelGateway->allGuruMapel();
            $allMapel = $guruMapelGateway->allMataPelajaran();
            $allKelas = $guruMapelGateway->allKelas();

            if ($userJenjangKode !== null) {
                $allPlotting = $allPlotting->filter(function (GuruMapelData $item) use ($userJenjangKode): bool {
                    $jenjang = strtoupper((string) (
                        $item->kelas?->unit?->jenjang
                        ?? $item->guru?->unit?->jenjang
                        ?? $item->mataPelajaran?->unit?->jenjang
                        ?? ''
                    ));

                    return $jenjang === $userJenjangKode;
                })->values();

                $allMapel = $allMapel
                    ->filter(fn (MataPelajaranData $m): bool => strtoupper((string) ($m->unit?->jenjang ?? '')) === $userJenjangKode)
                    ->values();

                $allKelas = $allKelas
                    ->filter(fn (KelasReferenceData $k): bool => strtoupper((string) ($k->unit?->jenjang ?? '')) === $userJenjangKode)
                    ->values();
            }

            $guruMapelList = $allPlotting->map(fn (GuruMapelData $item) => $item->toArray())->values()->all();
            $mataPelajaranOptions = $allMapel->map(fn (MataPelajaranData $item) => $item->toArray())->values()->all();
            $kelasOptions = $allKelas->map(fn (KelasReferenceData $item) => $item->toArray())->values()->all();
        } catch (MdmApiException $exception) {
            $mdmError = $mdmError ? "{$mdmError} {$exception->getMessage()}" : $exception->getMessage();
        }

        $mapelFilterOptions = collect($mataPelajaranOptions)
            ->pluck('nama_mapel')
            ->filter(fn ($v) => is_string($v) && trim($v) !== '')
            ->unique()
            ->sort()
            ->values()
            ->all();

        $guruTerplotCount = collect($guruMapelList)
            ->pluck('guru_id')
            ->unique()
            ->count();

        return Inertia::render('GuruMapel/Index', [
            'summary' => [
                'driver' => $guruMapelGateway->driverName(),
                'total_guru' => count($guruOptions),
                'guru_terplot' => $guruTerplotCount,
                'total_plotting' => count($guruMapelList),
                'total_mapel' => count($mataPelajaranOptions),
            ],
            'guruOptions' => $guruOptions,
            'guruMapelList' => $guruMapelList,
            'mataPelajaranOptions' => $mataPelajaranOptions,
            'kelasOptions' => $kelasOptions,
            'mapelFilterOptions' => $mapelFilterOptions,
            'mdmError' => $mdmError,
            'abilities' => [
                'can_manage' => $user->aktif && $user->canManageOperational(),
            ],
        ]);
    }

    public function store(
        Request $request,
        EmployeeReferenceReader $employeeReader,
        GuruMapelGateway $guruMapelGateway
    ): RedirectResponse {
        $user = $request->user();
        if (! $user->canManageOperational()) {
            abort(403, 'Peran Anda hanya memiliki akses melihat pada Plotting Guru.');
        }

        $validated = $request->validate([
            'guru_id' => ['required', 'integer', 'min:1'],
            'kelas_id' => ['required', 'integer', 'min:1'],
            'mata_pelajaran_id' => ['required', 'integer', 'min:1'],
            'keterangan' => ['nullable', 'string', 'max:255'],
        ], [
            'guru_id.required' => 'Guru pengampu wajib dipilih.',
            'kelas_id.required' => 'Kelas wajib dipilih.',
            'mata_pelajaran_id.required' => 'Mata pelajaran wajib dipilih.',
        ]);

        $guruId = (int) $validated['guru_id'];
        $kelasId = (int) $validated['kelas_id'];
        $mapelId = (int) $validated['mata_pelajaran_id'];
        $keterangan = isset($validated['keterangan']) ? trim((string) $validated['keterangan']) : null;

        try {
            $guru = $employeeReader->findEmployeeById($guruId);
            if (! $guru) {
                return back()->with('error', "Guru dengan ID Master #{$guruId} tidak ditemukan di MDM.");
            }

            if (! in_array($guru->kategori, ['guru', 'guru_dan_karyawan'], true)) {
                return back()->with('error', "{$guru->nama} bukan berstatus guru pada Master Data sehingga tidak dapat di-plot sebagai guru pengampu.");
            }

            $isTerminatedInHris = \App\Models\Pegawai::query()
                ->where('rujukan_master_id', $guruId)
                ->whereHas('pengakhiranKerja')
                ->exists();

            if (! $guru->isAktif || $isTerminatedInHris) {
                return back()->with('error', "{$guru->nama} berstatus nonaktif / telah mengakhiri hubungan kerja sehingga tidak dapat ditambahkan plotting mengajar baru (riwayat sebelumnya tetap tersimpan).");
            }

            $kelas = $guruMapelGateway->allKelas()->firstWhere('id', $kelasId);
            $mapel = $guruMapelGateway->allMataPelajaran()->firstWhere('id', $mapelId);

            if (! $user->hasAllJenjangAccess()) {
                $userJenjang = strtoupper((string) ($user->jenjang?->kode ?? ''));
                $guruJenjang = strtoupper((string) ($guru->unit?->jenjang ?? ''));
                $kelasJenjang = strtoupper((string) ($kelas?->unit?->jenjang ?? ''));
                $mapelJenjang = strtoupper((string) ($mapel?->unit?->jenjang ?? ''));

                if ($userJenjang === '' || $guruJenjang !== $userJenjang || ($kelas && $kelasJenjang !== $userJenjang) || ($mapel && $mapelJenjang !== $userJenjang)) {
                    abort(403, 'Kepala Sekolah hanya dapat mengatur plotting guru mapel pada jenjangnya sendiri.');
                }
            }

            $created = $guruMapelGateway->createGuruMapel(
                kelasId: $kelasId,
                mataPelajaranId: $mapelId,
                guruId: $guruId,
                isAktif: true,
                keterangan: $keterangan,
            );

            $mapelNama = $created->mataPelajaran?->namaMapel ?? $mapel?->namaMapel ?? "Mapel #{$mapelId}";
            $kelasNama = $created->kelas?->namaKelas ?? $kelas?->namaKelas ?? "Kelas #{$kelasId}";

            AuditLogService::record(
                $user,
                'mdm.guru_mapel_ditambah',
                "Plotting #{$created->id} · {$guru->nama}",
                "{$mapelNama} — {$kelasNama}"
            );

            return back()->with('success', "Plotting {$guru->nama} sebagai pengampu {$mapelNama} ({$kelasNama}) berhasil disimpan ke Master Data.");
        } catch (MdmApiException $exception) {
            return back()->with('error', 'Gagal menyimpan plotting guru mapel ke MDM: '.$exception->getMessage());
        }
    }

    public function destroy(
        Request $request,
        int $guruMapelId,
        GuruMapelGateway $guruMapelGateway
    ): RedirectResponse {
        $user = $request->user();
        if (! $user->canManageOperational()) {
            abort(403, 'Peran Anda hanya memiliki akses melihat pada Plotting Guru.');
        }

        try {
            $existing = $guruMapelGateway->allGuruMapel()->firstWhere('id', $guruMapelId);

            if (! $user->hasAllJenjangAccess()) {
                $userJenjang = strtoupper((string) ($user->jenjang?->kode ?? ''));
                $itemJenjang = strtoupper((string) (
                    $existing?->kelas?->unit?->jenjang
                    ?? $existing?->guru?->unit?->jenjang
                    ?? $existing?->mataPelajaran?->unit?->jenjang
                    ?? ''
                ));

                if ($existing === null || $userJenjang === '' || $itemJenjang !== $userJenjang) {
                    abort(403, 'Kepala Sekolah hanya dapat menghapus plotting guru mapel pada jenjangnya sendiri.');
                }
            }

            $guruMapelGateway->deleteGuruMapel($guruMapelId);

            AuditLogService::record(
                $user,
                'mdm.guru_mapel_dihapus',
                "Plotting #{$guruMapelId}",
                $existing
                    ? (($existing->guru?->nama ?? "Guru #{$existing->guruId}").' — '.($existing->mataPelajaran?->namaMapel ?? "Mapel #{$existing->mataPelajaranId}"))
                    : null
            );

            return back()->with('success', 'Plotting guru mata pelajaran berhasil dihapus dari Master Data.');
        } catch (MdmApiException $exception) {
            return back()->with('error', 'Gagal menghapus plotting guru mapel di MDM: '.$exception->getMessage());
        }
    }
}
