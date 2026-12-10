<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Inertia\Inertia;
use Inertia\Response;

class CycleZeroController extends Controller
{
    public function index(EmployeeReferenceReader $referenceReader): Response
    {
        $jenjangList = Jenjang::query()
            ->with(['jabatan' => fn ($query) => $query->orderByDesc('is_kepala_sekolah')->orderBy('nama')])
            ->orderBy('id')
            ->get()
            ->map(fn (Jenjang $jenjang) => [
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

        try {
            $employees = $referenceReader->allEmployees()
                ->map(fn (EmployeeReferenceData $employee) => $employee->toArray())
                ->values()
                ->all();
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        $linkedMasterIds = Pegawai::query()
            ->aktif()
            ->pluck('rujukan_master_id')
            ->map(fn ($id) => (int) $id)
            ->all();

        return Inertia::render('CycleZero/Index', [
            'summary' => [
                'driver' => $referenceReader->driverName(),
                'mdm_base_url' => config('mdm.base_url'),
                'total_jenjang' => $jenjangList->count(),
                'total_jabatan' => Jabatan::query()->count(),
                'total_referensi_pegawai' => count($employees),
                'total_pegawai_operasional' => count($linkedMasterIds),
            ],
            'jenjangList' => $jenjangList,
            'employees' => $employees,
            'linkedMasterIds' => $linkedMasterIds,
            'mdmError' => $mdmError,
        ]);
    }
}
