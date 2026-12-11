<?php

namespace App\Http\Controllers;

use App\Enums\StatusPendaftaran;
use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pelatihan;
use App\Models\Pendaftaran;
use App\Models\Perhitungan;
use App\Models\Sertifikasi;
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
        $today = now()->startOfDay();

        // Pegawai dalam kewenangan pengguna
        $pegawaiScope = Pegawai::query()
            ->forUser($user)
            ->aktif()
            ->with(['jenjang', 'pengakhiranKerja', 'riwayatJabatan' => fn ($q) => $q->aktif()]);

        $allPegawai = $pegawaiScope->get();
        $pegawaiAktif = $allPegawai->count();
        $pegawaiArsip = $user->canArchive() ? Pegawai::query()->forUser($user)->arsip()->count() : 0;

        $activeWorkingEmployees = $allPegawai->filter(fn (Pegawai $p): bool => $p->pengakhiranKerja === null);
        $pegawaiBekerjaAktif = $activeWorkingEmployees->count();
        $pegawaiPengakhiran = $pegawaiAktif - $pegawaiBekerjaAktif;

        // Komposisi status kepegawaian (pegawai aktif bekerja)
        $statusKepegawaian = [
            'tetap' => $activeWorkingEmployees->where('status_kepegawaian', 'tetap')->count(),
            'kontrak' => $activeWorkingEmployees->where('status_kepegawaian', 'kontrak')->count(),
            'honorer' => $activeWorkingEmployees->where('status_kepegawaian', 'honorer')->count(),
        ];

        // Sebaran pegawai per unit/jenjang
        $jenjangList = $user->hasAllJenjangAccess()
            ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
            : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']);

        $jenjangDistribution = $jenjangList->map(function (Jenjang $jenjang) use ($activeWorkingEmployees): array {
            $group = $activeWorkingEmployees->where('jenjang_id', $jenjang->id);

            return [
                'id' => $jenjang->id,
                'kode' => $jenjang->kode,
                'nama' => $jenjang->nama,
                'total' => $group->count(),
                'tetap' => $group->where('status_kepegawaian', 'tetap')->count(),
                'kontrak' => $group->where('status_kepegawaian', 'kontrak')->count(),
                'honorer' => $group->where('status_kepegawaian', 'honorer')->count(),
            ];
        })->values()->all();

        // Jabatan struktural & keterisian
        $totalJenjang = $jenjangList->count();
        $jabatanQuery = Jabatan::query()->where('aktif', true);
        if (! $user->hasAllJenjangAccess()) {
            $jabatanQuery->where('jenjang_id', $user->jenjang_id);
        }
        $totalJabatan = $jabatanQuery->count();

        $filledJabatanIds = $activeWorkingEmployees
            ->flatMap(fn (Pegawai $p) => $p->activeJabatanList($today)->pluck('jabatan_baru_id'))
            ->filter()
            ->unique()
            ->count();

        // Rekrutmen & pipeline pelamar
        $pelamarRows = Pendaftaran::query()
            ->forUser($user)
            ->aktif()
            ->with('jenjang')
            ->orderByDesc('created_at')
            ->get();

        $pelamarAktif = $pelamarRows->count();
        $pelamarSiapKonversi = $pelamarRows
            ->filter(fn (Pendaftaran $p): bool => $p->status === StatusPendaftaran::DITERIMA && $p->pegawai_id === null)
            ->count();

        $pelamarPipeline = [
            'terdaftar' => $pelamarRows->where('status', StatusPendaftaran::TERDAFTAR)->count(),
            'seleksi_administrasi' => $pelamarRows->where('status', StatusPendaftaran::SELEKSI_ADMINISTRASI)->count(),
            'wawancara' => $pelamarRows->where('status', StatusPendaftaran::WAWANCARA)->count(),
            'diterima' => $pelamarRows->where('status', StatusPendaftaran::DITERIMA)->count(),
            'ditolak' => $pelamarRows->where('status', StatusPendaftaran::DITOLAK)->count(),
        ];

        $recentApplicants = $pelamarRows
            ->take(5)
            ->map(fn (Pendaftaran $p): array => [
                'id' => $p->id,
                'nama_pelamar' => $p->nama_pelamar,
                'jenjang_kode' => $p->jenjang->kode,
                'posisi' => $p->posisi,
                'status' => $p->status->value,
                'status_label' => $p->status->label(),
                'tanggal_daftar' => $p->created_at?->format('d M Y') ?? '-',
                'sudah_jadi_pegawai' => $p->pegawai_id !== null,
            ])
            ->values()
            ->all();

        // Ringkasan kompetensi (pelatihan selesai tahun ini & sertifikasi aktif)
        $activeEmployeeIds = $activeWorkingEmployees->pluck('id')->all();

        $pelatihanTahunIni = $activeEmployeeIds === []
            ? 0
            : Pelatihan::query()
                ->aktif()
                ->whereIn('pegawai_id', $activeEmployeeIds)
                ->where('status', 'selesai')
                ->whereYear('tanggal_mulai', $today->year)
                ->count();

        $sertifikasiBerlaku = $activeEmployeeIds === []
            ? 0
            : Sertifikasi::query()
                ->aktif()
                ->whereIn('pegawai_id', $activeEmployeeIds)
                ->get()
                ->filter(fn (Sertifikasi $s): bool => $s->effectiveStatus($today) === 'berlaku')
                ->count();

        // Riwayat SAW & status persetujuan
        $sawBaseQuery = Perhitungan::query()->forUser($user);
        $sawTotal = (clone $sawBaseQuery)->count();
        $sawMenungguPersetujuan = (clone $sawBaseQuery)
            ->where('status_persetujuan', 'menunggu')
            ->count();

        $recentSaw = (clone $sawBaseQuery)
            ->with(['kandidat'])
            ->orderByDesc('waktu')
            ->orderByDesc('id')
            ->limit(4)
            ->get()
            ->map(function (Perhitungan $item): array {
                $top = $item->kandidat->first();

                return [
                    'id' => $item->id,
                    'nama_jabatan' => $item->nama_jabatan,
                    'nama_jenjang' => $item->nama_jenjang,
                    'kandidat_count' => $item->kandidat->count(),
                    'top_kandidat' => $top?->nama_kandidat,
                    'top_vi' => $top !== null ? number_format((float) $top->vi, 4, '.', '') : null,
                    'status_persetujuan' => $item->status_persetujuan ?? 'menunggu',
                    'waktu' => $item->waktu?->format('d M Y, H:i') ?? '-',
                ];
            })
            ->values()
            ->all();

        // Pengingat kontrak/SK aktif yang akan berakhir dalam <= 30 hari atau sudah melewati tanggal berakhir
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
                'pegawai_bekerja_aktif' => $pegawaiBekerjaAktif,
                'pegawai_pengakhiran' => $pegawaiPengakhiran,
                'pegawai_arsip' => $pegawaiArsip,
                'pelamar_aktif' => $pelamarAktif,
                'pelamar_siap_konversi' => $pelamarSiapKonversi,
                'total_jenjang' => $totalJenjang,
                'total_jabatan' => $totalJabatan,
                'jabatan_terisi' => $filledJabatanIds,
                'kontrak_akan_berakhir' => count($expiringContracts),
                'pelatihan_tahun_ini' => $pelatihanTahunIni,
                'sertifikasi_berlaku' => $sertifikasiBerlaku,
                'saw_total' => $sawTotal,
                'saw_menunggu_persetujuan' => $sawMenungguPersetujuan,
                'mdm_driver' => $referenceReader->driverName(),
                'status_kepegawaian' => $statusKepegawaian,
                'pelamar_pipeline' => $pelamarPipeline,
            ],
            'jenjangDistribution' => $jenjangDistribution,
            'expiringContracts' => $expiringContracts,
            'recentApplicants' => $recentApplicants,
            'recentSaw' => $recentSaw,
        ]);
    }
}
