<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Contracts\GuruMapelGateway;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\DTO\MataPelajaranData;
use App\Services\MasterData\Exceptions\MdmApiException;
use App\Services\MasterData\MasterDataLinkService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Halaman Sinkronisasi MDM & Referensi Jenjang/Jabatan (FR-06, FR-07).
 * Dibatasi sesuai Matriks 4.2: Kepala Sekolah hanya melihat referensi jenjangnya sendiri.
 */
class ReferensiController extends Controller
{
    public function index(
        Request $request,
        EmployeeReferenceReader $referenceReader,
        GuruMapelGateway $guruMapelGateway
    ): Response {
        $user = $request->user();
        $userJenjangKode = $user->hasAllJenjangAccess()
            ? null
            : strtoupper((string) ($user->jenjang?->kode ?? ''));

        $jenjangQuery = Jenjang::query()
            ->with(['jabatan' => fn ($query) => $query->orderByDesc('is_kepala_sekolah')->orderBy('nama')])
            ->orderBy('id');

        if (! $user->hasAllJenjangAccess()) {
            $jenjangQuery->where('id', $user->jenjang_id);
        }

        $jenjangList = $jenjangQuery->get()->map(fn (Jenjang $jenjang) => [
            'id' => $jenjang->id,
            'kode' => $jenjang->kode,
            'nama' => $jenjang->nama,
            'mdm_unit_id' => $jenjang->mdm_unit_id,
            'aktif' => $jenjang->aktif,
            'jabatan' => $jenjang->jabatan->map(fn (Jabatan $jabatan) => [
                'id' => $jabatan->id,
                'nama' => $jabatan->nama,
                'is_kepala_sekolah' => $jabatan->is_kepala_sekolah,
                'aktif' => $jabatan->aktif,
            ])->values(),
        ]);

        $employees = [];
        $mdmError = null;
        $totalGuru = 0;
        $totalKaryawan = 0;
        $totalPeranGanda = 0;

        try {
            $collection = $user->hasAllJenjangAccess()
                ? $referenceReader->allEmployees()
                : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());

            $totalGuru = $collection
                ->filter(fn (EmployeeReferenceData $emp) => in_array($emp->kategori, ['guru', 'guru_dan_karyawan'], true))
                ->count();
            $totalKaryawan = $collection
                ->filter(fn (EmployeeReferenceData $emp) => in_array($emp->kategori, ['karyawan', 'guru_dan_karyawan'], true))
                ->count();
            $totalPeranGanda = $collection
                ->filter(fn (EmployeeReferenceData $emp) => $emp->kategori === 'guru_dan_karyawan')
                ->count();

            $employees = $collection
                ->map(fn (EmployeeReferenceData $employee) => $employee->toArray())
                ->values()
                ->all();
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        /** @var array<int, list<string>> $mapelByGuruId */
        $mapelByGuruId = [];
        $mapelFilterOptions = [];

        try {
            foreach ($guruMapelGateway->allGuruMapel() as $plotting) {
                if (! $plotting->isAktif) {
                    continue;
                }
                $namaMapel = $plotting->mataPelajaran?->namaMapel;
                if ($namaMapel !== null && $namaMapel !== '') {
                    $mapelByGuruId[$plotting->guruId] ??= [];
                    if (! in_array($namaMapel, $mapelByGuruId[$plotting->guruId], true)) {
                        $mapelByGuruId[$plotting->guruId][] = $namaMapel;
                    }
                }
            }

            $allMapel = $guruMapelGateway->allMataPelajaran();
            if ($userJenjangKode !== null) {
                $allMapel = $allMapel->filter(
                    fn (MataPelajaranData $m): bool => strtoupper((string) ($m->unit?->jenjang ?? '')) === $userJenjangKode
                );
            }

            $mapelFilterOptions = $allMapel
                ->pluck('namaMapel')
                ->filter(fn ($v) => is_string($v) && trim($v) !== '')
                ->unique()
                ->sort()
                ->values()
                ->all();
        } catch (MdmApiException) {
            // Jangan gagalkan halaman sinkronisasi bila endpoint mapel MDM sementara tidak merespons.
        }

        $employees = array_map(function (array $emp) use ($mapelByGuruId): array {
            $emp['mapel_diampu'] = $mapelByGuruId[(int) $emp['id']] ?? [];

            return $emp;
        }, $employees);

        $linkedMasterIds = Pegawai::query()
            ->forUser($user)
            ->aktif()
            ->pluck('rujukan_master_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $linkedSet = array_flip($linkedMasterIds);
        $belumTertaut = count(array_filter($employees, fn (array $emp) => ! isset($linkedSet[(int) $emp['id']])));

        return Inertia::render('Referensi/Index', [
            'summary' => [
                'driver' => $referenceReader->driverName(),
                'mdm_base_url' => config('mdm.base_url'),
                'total_jenjang' => $jenjangList->count(),
                'total_jabatan' => $jenjangList->sum(fn ($item) => count($item['jabatan'])),
                'total_referensi_pegawai' => count($employees),
                'total_guru' => $totalGuru,
                'total_karyawan' => $totalKaryawan,
                'total_peran_ganda' => $totalPeranGanda,
                'total_pegawai_operasional' => count($linkedMasterIds),
                'belum_tertaut' => $belumTertaut,
            ],
            'jenjangList' => $jenjangList,
            'employees' => $employees,
            'linkedMasterIds' => $linkedMasterIds,
            'mapelFilterOptions' => $mapelFilterOptions,
            'mdmError' => $mdmError,
            'abilities' => [
                'can_sync_mdm' => $user->canManageMasterResources(),
            ],
        ]);
    }

    /**
     * Menautkan unit, guru, dan karyawan dari Master Data ke tabel operasional HRIS
     * (khusus Ketua SDM & Pimpinan Yayasan). Tetap baca-saja terhadap Master Data.
     */
    public function syncMasterData(Request $request, MasterDataLinkService $linkService): RedirectResponse
    {
        $archiveMock = $request->boolean('arsipkan_mock', true);

        try {
            $result = $linkService->syncLinks($request->user(), archiveOrphanMock: $archiveMock);

            $pesan = sprintf(
                'Tautan Master Data selesai (%d unit, %d guru, %d karyawan → %d unik). Tautan operasional baru: %d, sudah tertaut: %d.',
                $result['units_synced'],
                $result['guru_count'],
                $result['karyawan_count'],
                $result['unique_employees'],
                $result['linked_created'],
                $result['already_linked']
            );

            if ($result['archived_mock'] > 0) {
                $pesan .= " {$result['archived_mock']} data dummy mock lama diarsipkan.";
            }

            return back()->with('success', $pesan);
        } catch (MdmApiException $exception) {
            return back()->with('error', 'Gagal menautkan Master Data: '.$exception->getMessage());
        }
    }
}
