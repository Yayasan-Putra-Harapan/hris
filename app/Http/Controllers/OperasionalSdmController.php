<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pelatihan;
use App\Models\PengakhiranKerja;
use App\Models\RiwayatJabatan;
use App\Models\RiwayatPelanggaran;
use App\Models\Sertifikasi;
use App\Models\TargetPeningkatan;
use App\Models\User;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Halaman rekap & input operasional SDM lintas pegawai (Kategori sidebar: Operasional SDM).
 * Seluruh data terisolasi otomatis sesuai kewenangan jenjang pengguna (FR-03, Matriks 4.2).
 */
class OperasionalSdmController extends Controller
{
    /**
     * @return array{0: array<int, string>, 1: string|null}
     */
    private function loadMasterNameMap(User $user, EmployeeReferenceReader $referenceReader): array
    {
        $map = [];
        $error = null;

        try {
            $employees = $user->hasAllJenjangAccess()
                ? $referenceReader->allEmployees()
                : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());

            foreach ($employees as $emp) {
                $map[$emp->id] = $emp->nama;
            }
        } catch (MdmApiException $exception) {
            $error = $exception->getMessage();
        }

        return [$map, $error];
    }

    /**
     * @param  array<int, string>  $masterNameMap
     * @return list<array{id: int, rujukan_master_id: int, nama: string, jenjang_id: int, jenjang_kode: string, status_kepegawaian: string, is_nonaktif: bool, jabatan_aktif_id: int|null, jabatan_aktif_nama: string|null}>
     */
    private function buildPegawaiOptions(User $user, array $masterNameMap, bool $onlyWithoutPengakhiran = false): array
    {
        $query = Pegawai::query()
            ->with([
                'jenjang',
                'pengakhiranKerja',
                'riwayatJabatan' => fn ($q) => $q->aktif()->with('jabatanBaru.jenjang')->orderByDesc('tanggal_efektif')->orderByDesc('id'),
            ])
            ->forUser($user)
            ->aktif()
            ->orderBy('jenjang_id')
            ->orderBy('id');

        if ($onlyWithoutPengakhiran) {
            $query->whereDoesntHave('pengakhiranKerja');
        }

        return $query->get()
            ->map(function (Pegawai $p) use ($masterNameMap): array {
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";
                $currentJab = $p->pengakhiranKerja === null ? $p->currentJabatan() : null;

                return [
                    'id' => $p->id,
                    'rujukan_master_id' => $p->rujukan_master_id,
                    'nama' => $nama,
                    'jenjang_id' => $p->jenjang_id,
                    'jenjang_kode' => $p->jenjang->kode,
                    'status_kepegawaian' => $p->status_kepegawaian,
                    'is_nonaktif' => $p->pengakhiranKerja !== null,
                    'jabatan_aktif_id' => $currentJab?->jabatan_baru_id,
                    'jabatan_aktif_nama' => $currentJab?->jabatanBaru?->nama,
                ];
            })
            ->sortBy('nama', SORT_NATURAL | SORT_FLAG_CASE)
            ->values()
            ->all();
    }

    /**
     * @return \Illuminate\Database\Eloquent\Collection<int, Jenjang>
     */
    private function jenjangOptions(User $user)
    {
        return $user->hasAllJenjangAccess()
            ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
            : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']);
    }

    public function kontrakSk(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangId = $request->integer('jenjang_id') ?: null;
        $status = trim((string) $request->string('status'));
        $peringatan = trim((string) $request->string('peringatan'));

        [$masterNameMap, $mdmError] = $this->loadMasterNameMap($user, $referenceReader);

        $query = KontrakSk::query()
            ->aktif()
            ->with(['pegawai.jenjang', 'pegawai.pengakhiranKerja'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id');

        if ($status !== '') {
            $query->where('status', $status);
        }

        $today = now()->startOfDay();

        $items = $query->get()
            ->map(function (KontrakSk $sk) use ($masterNameMap, $today): array {
                $p = $sk->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";
                $isNonaktif = $p->pengakhiranKerja !== null;

                return [
                    'id' => $sk->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'pegawai_status' => $p->status_kepegawaian,
                    'jenjang_kode' => $p->jenjang->kode,
                    'nomor_sk' => $sk->nomor_sk,
                    'jenis' => $sk->jenis,
                    'tanggal_mulai' => $sk->tanggal_mulai?->format('Y-m-d'),
                    'tanggal_berakhir' => $sk->tanggal_berakhir?->format('Y-m-d'),
                    'status' => $sk->status,
                    'expiry_state' => $isNonaktif ? null : $sk->expiryState($today),
                    'days_remaining' => $isNonaktif ? null : $sk->daysRemaining($today),
                    'has_berkas' => $sk->lokasi_berkas !== null,
                ];
            })
            ->filter(function (array $row) use ($search, $peringatan): bool {
                if ($peringatan === 'h30' && $row['expiry_state'] === null) {
                    return false;
                }
                if ($peringatan === 'kadaluarsa' && $row['expiry_state'] !== 'kadaluarsa') {
                    return false;
                }
                if ($search !== '') {
                    $haystack = strtolower(implode(' ', [$row['pegawai_nama'], $row['nomor_sk'], $row['jenis']]));

                    return str_contains($haystack, strtolower($search));
                }

                return true;
            })
            ->values()
            ->all();

        return Inertia::render('Operasional/KontrakSk', [
            'items' => $items,
            'pegawaiOptions' => $this->buildPegawaiOptions($user, $masterNameMap),
            'jenjangList' => $this->jenjangOptions($user),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangId,
                'status' => $status,
                'peringatan' => $peringatan,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->can('create', Pegawai::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function mutasiPromosi(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangId = $request->integer('jenjang_id') ?: null;
        $jenis = trim((string) $request->string('jenis'));

        [$masterNameMap, $mdmError] = $this->loadMasterNameMap($user, $referenceReader);

        $query = RiwayatJabatan::query()
            ->aktif()
            ->with(['pegawai.jenjang', 'jabatanLama.jenjang', 'jabatanBaru.jenjang', 'kontrakSk'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->orderByDesc('tanggal_efektif')
            ->orderByDesc('id');

        if ($jenis !== '') {
            $query->where('jenis_perubahan', $jenis);
        }

        $items = $query->get()
            ->map(function (RiwayatJabatan $rj) use ($masterNameMap): array {
                $p = $rj->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";

                return [
                    'id' => $rj->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'jenjang_kode' => $p->jenjang->kode,
                    'jenis_perubahan' => $rj->jenis_perubahan,
                    'jabatan_lama_nama' => $rj->jabatanLama ? "[{$rj->jabatanLama->jenjang->kode}] {$rj->jabatanLama->nama}" : ($rj->unit_lama ?: '—'),
                    'jabatan_baru_nama' => $rj->jabatanBaru ? "[{$rj->jabatanBaru->jenjang->kode}] {$rj->jabatanBaru->nama}" : ($rj->unit_baru ?: '—'),
                    'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                    'tanggal_selesai' => $rj->tanggal_selesai?->format('Y-m-d'),
                    'nomor_sk' => $rj->kontrakSk?->nomor_sk,
                    'keterangan' => $rj->keterangan,
                ];
            })
            ->filter(function (array $row) use ($search): bool {
                if ($search === '') {
                    return true;
                }
                $haystack = strtolower(implode(' ', [
                    $row['pegawai_nama'],
                    $row['jabatan_lama_nama'],
                    $row['jabatan_baru_nama'],
                    (string) $row['nomor_sk'],
                ]));

                return str_contains($haystack, strtolower($search));
            })
            ->values()
            ->all();

        $jabatanOptions = Jabatan::query()
            ->with('jenjang')
            ->where('aktif', true)
            ->when(! $user->hasAllJenjangAccess(), fn ($q) => $q->where('jenjang_id', $user->jenjang_id))
            ->orderBy('jenjang_id')
            ->orderBy('nama')
            ->get()
            ->map(fn (Jabatan $j) => [
                'id' => $j->id,
                'label' => "[{$j->jenjang->kode}] {$j->nama}",
            ])
            ->values()
            ->all();

        // Daftar SK aktif per pegawai agar pilihan SK terkait di form tambah langsung tersaring
        $skByPegawai = KontrakSk::query()
            ->aktif()
            ->whereHas('pegawai', fn ($q) => $q->forUser($user)->aktif())
            ->orderByDesc('tanggal_mulai')
            ->get(['id', 'pegawai_id', 'nomor_sk', 'jenis'])
            ->groupBy('pegawai_id')
            ->map(fn ($group) => $group->map(fn (KontrakSk $sk) => [
                'id' => $sk->id,
                'nomor_sk' => $sk->nomor_sk,
                'jenis' => $sk->jenis,
            ])->values()->all())
            ->all();

        return Inertia::render('Operasional/MutasiPromosi', [
            'items' => $items,
            'pegawaiOptions' => $this->buildPegawaiOptions($user, $masterNameMap),
            'jabatanOptions' => $jabatanOptions,
            'skByPegawai' => $skByPegawai,
            'jenjangList' => $this->jenjangOptions($user),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangId,
                'jenis' => $jenis,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->can('create', Pegawai::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function pelatihan(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangId = $request->integer('jenjang_id') ?: null;
        $status = trim((string) $request->string('status'));

        [$masterNameMap, $mdmError] = $this->loadMasterNameMap($user, $referenceReader);

        $pelatihanItems = Pelatihan::query()
            ->aktif()
            ->with(['pegawai.jenjang'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->when($status !== '', fn ($q) => $q->where('status', $status))
            ->orderByDesc('tanggal_mulai')
            ->orderByDesc('id')
            ->get()
            ->map(function (Pelatihan $item) use ($masterNameMap): array {
                $p = $item->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";

                return [
                    'id' => $item->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'jenjang_kode' => $p->jenjang->kode,
                    'nama' => $item->nama,
                    'penyelenggara' => $item->penyelenggara,
                    'tanggal_mulai' => $item->tanggal_mulai?->format('Y-m-d'),
                    'tanggal_selesai' => $item->tanggal_selesai?->format('Y-m-d'),
                    'jam' => $item->jam,
                    'status' => $item->status,
                ];
            })
            ->filter(function (array $row) use ($search): bool {
                if ($search === '') {
                    return true;
                }
                $haystack = strtolower(implode(' ', [$row['pegawai_nama'], $row['nama'], $row['penyelenggara']]));

                return str_contains($haystack, strtolower($search));
            })
            ->values()
            ->all();

        $targetItems = TargetPeningkatan::query()
            ->aktif()
            ->with(['pegawai.jenjang'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->orderByDesc('target_selesai')
            ->orderByDesc('id')
            ->get()
            ->map(function (TargetPeningkatan $item) use ($masterNameMap): array {
                $p = $item->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";

                return [
                    'id' => $item->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'jenjang_kode' => $p->jenjang->kode,
                    'target' => $item->target,
                    'target_selesai' => $item->target_selesai?->format('Y-m-d'),
                    'progres' => $item->progres,
                    'status' => $item->status,
                    'catatan' => $item->catatan,
                ];
            })
            ->filter(function (array $row) use ($search): bool {
                if ($search === '') {
                    return true;
                }
                $haystack = strtolower(implode(' ', [$row['pegawai_nama'], $row['target'], (string) $row['catatan']]));

                return str_contains($haystack, strtolower($search));
            })
            ->values()
            ->all();

        return Inertia::render('Operasional/Pelatihan', [
            'pelatihanItems' => $pelatihanItems,
            'targetItems' => $targetItems,
            'pegawaiOptions' => $this->buildPegawaiOptions($user, $masterNameMap),
            'jenjangList' => $this->jenjangOptions($user),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangId,
                'status' => $status,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->can('create', Pegawai::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function sertifikasi(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangId = $request->integer('jenjang_id') ?: null;
        $status = trim((string) $request->string('status'));

        [$masterNameMap, $mdmError] = $this->loadMasterNameMap($user, $referenceReader);

        $items = Sertifikasi::query()
            ->aktif()
            ->with(['pegawai.jenjang'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->orderByDesc('tanggal_terbit')
            ->orderByDesc('id')
            ->get()
            ->map(function (Sertifikasi $item) use ($masterNameMap): array {
                $p = $item->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";

                return [
                    'id' => $item->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'jenjang_kode' => $p->jenjang->kode,
                    'jenis' => $item->jenis,
                    'nomor' => $item->nomor,
                    'tanggal_terbit' => $item->tanggal_terbit?->format('Y-m-d'),
                    'masa_berlaku' => $item->masa_berlaku?->format('Y-m-d'),
                    'status' => $item->status,
                    'status_efektif' => $item->effectiveStatus(),
                ];
            })
            ->filter(function (array $row) use ($search, $status): bool {
                if ($status !== '' && $row['status_efektif'] !== $status) {
                    return false;
                }
                if ($search !== '') {
                    $haystack = strtolower(implode(' ', [$row['pegawai_nama'], $row['jenis'], $row['nomor']]));

                    return str_contains($haystack, strtolower($search));
                }

                return true;
            })
            ->values()
            ->all();

        return Inertia::render('Operasional/Sertifikasi', [
            'items' => $items,
            'pegawaiOptions' => $this->buildPegawaiOptions($user, $masterNameMap),
            'jenjangList' => $this->jenjangOptions($user),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangId,
                'status' => $status,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->can('create', Pegawai::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function pelanggaran(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangId = $request->integer('jenjang_id') ?: null;
        $tingkat = trim((string) $request->string('tingkat'));

        [$masterNameMap, $mdmError] = $this->loadMasterNameMap($user, $referenceReader);

        $items = RiwayatPelanggaran::query()
            ->aktif()
            ->with(['pegawai.jenjang'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->when($tingkat !== '', fn ($q) => $q->where('tingkat', $tingkat))
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get()
            ->map(function (RiwayatPelanggaran $item) use ($masterNameMap): array {
                $p = $item->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";

                return [
                    'id' => $item->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'jenjang_kode' => $p->jenjang->kode,
                    'jenis' => $item->jenis,
                    'tingkat' => $item->tingkat,
                    'sanksi' => $item->sanksi,
                    'tanggal' => $item->tanggal?->format('Y-m-d'),
                    'keterangan' => $item->keterangan,
                ];
            })
            ->filter(function (array $row) use ($search): bool {
                if ($search === '') {
                    return true;
                }
                $haystack = strtolower(implode(' ', [$row['pegawai_nama'], $row['jenis'], $row['sanksi'], (string) $row['keterangan']]));

                return str_contains($haystack, strtolower($search));
            })
            ->values()
            ->all();

        return Inertia::render('Operasional/Pelanggaran', [
            'items' => $items,
            'pegawaiOptions' => $this->buildPegawaiOptions($user, $masterNameMap),
            'jenjangList' => $this->jenjangOptions($user),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangId,
                'tingkat' => $tingkat,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->can('create', Pegawai::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function pengakhiranKerja(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangId = $request->integer('jenjang_id') ?: null;
        $jenis = trim((string) $request->string('jenis'));

        [$masterNameMap, $mdmError] = $this->loadMasterNameMap($user, $referenceReader);

        $items = PengakhiranKerja::query()
            ->with(['pegawai.jenjang', 'pencatat'])
            ->whereHas('pegawai', function ($q) use ($user, $jenjangId): void {
                $q->forUser($user)->aktif();
                if ($user->hasAllJenjangAccess() && $jenjangId) {
                    $q->where('jenjang_id', $jenjangId);
                }
            })
            ->when($jenis !== '', fn ($q) => $q->where('jenis', $jenis))
            ->orderByDesc('tanggal')
            ->orderByDesc('id')
            ->get()
            ->map(function (PengakhiranKerja $item) use ($masterNameMap): array {
                $p = $item->pegawai;
                $nama = $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}";

                return [
                    'id' => $item->id,
                    'pegawai_id' => $p->id,
                    'pegawai_nama' => $nama,
                    'jenjang_kode' => $p->jenjang->kode,
                    'jenis' => $item->jenis,
                    'tanggal' => $item->tanggal?->format('Y-m-d'),
                    'nomor_sk' => $item->nomor_sk,
                    'keterangan' => $item->keterangan,
                    'nama_berkas_asli' => $item->nama_berkas_asli,
                    'has_berkas' => $item->lokasi_berkas !== null,
                    'pencatat' => $item->pencatat?->name ?? 'Sistem',
                ];
            })
            ->filter(function (array $row) use ($search): bool {
                if ($search === '') {
                    return true;
                }
                $haystack = strtolower(implode(' ', [$row['pegawai_nama'], $row['jenis'], (string) $row['nomor_sk'], (string) $row['keterangan']]));

                return str_contains($haystack, strtolower($search));
            })
            ->values()
            ->all();

        return Inertia::render('Operasional/PengakhiranKerja', [
            'items' => $items,
            // Hanya pegawai aktif yang belum pernah dicatat pengakhiran kerja (relasi 1:1)
            'pegawaiOptions' => $this->buildPegawaiOptions($user, $masterNameMap, onlyWithoutPengakhiran: true),
            'jenjangList' => $this->jenjangOptions($user),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangId,
                'jenis' => $jenis,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->canArchive(),
                'can_cancel' => $user->canArchive(),
            ],
        ]);
    }
}
