<?php

namespace App\Http\Controllers;

use App\Enums\StatusPendaftaran;
use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pendaftaran;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();

        $pegawaiAktif = Pegawai::query()->forUser($user)->aktif()->count();
        $pegawaiArsip = $user->canArchive() ? Pegawai::query()->forUser($user)->arsip()->count() : 0;
        $pelamarAktif = Pendaftaran::query()->forUser($user)->aktif()->count();
        $pelamarSiapKonversi = Pendaftaran::query()
            ->forUser($user)
            ->aktif()
            ->where('status', StatusPendaftaran::DITERIMA)
            ->whereNull('pegawai_id')
            ->count();

        $totalJenjang = $user->hasAllJenjangAccess() ? Jenjang::query()->count() : 1;
        $totalJabatan = $user->hasAllJenjangAccess()
            ? Jabatan::query()->count()
            : Jabatan::query()->where('jenjang_id', $user->jenjang_id)->count();

        // Pengingat kontrak/SK aktif yang akan berakhir dalam <= 30 hari atau sudah melewati tanggal berakhir
        $today = now()->startOfDay();
        $batasPeringatan = $today->copy()->addDays(KontrakSk::WARNING_DAYS);

        $expiringContractsRaw = KontrakSk::query()
            ->aktif()
            ->where('status', 'aktif')
            ->whereNotNull('tanggal_berakhir')
            ->whereDate('tanggal_berakhir', '<=', $batasPeringatan)
            ->whereHas('pegawai', function ($q) use ($user): void {
                $q->forUser($user)->aktif()->whereDoesntHave('pengakhiranKerja');
            })
            ->with(['pegawai.jenjang'])
            ->orderBy('tanggal_berakhir')
            ->get();

        $masterNameMap = [];
        if ($expiringContractsRaw->isNotEmpty()) {
            try {
                $masterEmployees = $user->hasAllJenjangAccess()
                    ? $referenceReader->allEmployees()
                    : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());
                foreach ($masterEmployees as $emp) {
                    $masterNameMap[$emp->id] = $emp->nama;
                }
            } catch (MdmApiException) {
                // Abaikan bila MDM sementara tidak terjangkau; fallback ke label rujukan ID.
            }
        }

        $expiringContracts = $expiringContractsRaw
            ->map(function (KontrakSk $sk) use ($masterNameMap, $today): array {
                $pegawai = $sk->pegawai;
                $days = $sk->daysRemaining($today);
                $state = $sk->expiryState($today);

                return [
                    'id' => $sk->id,
                    'pegawai_id' => $pegawai->id,
                    'rujukan_master_id' => $pegawai->rujukan_master_id,
                    'nama_pegawai' => $masterNameMap[$pegawai->rujukan_master_id] ?? "Pegawai Rujukan #{$pegawai->rujukan_master_id}",
                    'jenjang_kode' => $pegawai->jenjang->kode,
                    'status_kepegawaian' => $pegawai->status_kepegawaian,
                    'nomor_sk' => $sk->nomor_sk,
                    'jenis' => $sk->jenis,
                    'tanggal_berakhir' => $sk->tanggal_berakhir?->format('Y-m-d'),
                    'days_remaining' => $days,
                    'expiry_state' => $state,
                ];
            })
            ->values()
            ->all();

        return Inertia::render('Dashboard/Index', [
            'stats' => [
                'pegawai_aktif' => $pegawaiAktif,
                'pegawai_arsip' => $pegawaiArsip,
                'pelamar_aktif' => $pelamarAktif,
                'pelamar_siap_konversi' => $pelamarSiapKonversi,
                'total_jenjang' => $totalJenjang,
                'total_jabatan' => $totalJabatan,
                'kontrak_akan_berakhir' => count($expiringContracts),
                'mdm_driver' => $referenceReader->driverName(),
            ],
            'expiringContracts' => $expiringContracts,
        ]);
    }
}
