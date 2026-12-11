<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pelatihan;
use App\Models\RiwayatJabatan;
use App\Models\RiwayatPelanggaran;
use App\Models\Sertifikasi;
use App\Models\TargetPeningkatan;
use App\Services\AuditLogService;
use App\Services\EmployeeMetricsService;
use App\Services\MasterData\Contracts\EmployeeMasterWriter;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Contracts\GuruMapelGateway;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\DTO\GuruMapelData;
use App\Services\MasterData\DTO\KelasReferenceData;
use App\Services\MasterData\DTO\MataPelajaranData;
use App\Services\MasterData\Exceptions\MdmApiException;
use App\Services\MasterData\MasterDataLinkService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PegawaiController extends Controller
{
    public function index(
        Request $request,
        EmployeeReferenceReader $referenceReader,
        GuruMapelGateway $guruMapelGateway
    ): Response {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangFilter = $request->integer('jenjang_id') ?: null;
        $statusFilter = trim((string) $request->string('status'));
        $kategoriFilter = trim((string) $request->string('kategori'));
        $mapelFilter = trim((string) $request->string('mapel'));
        $jabatanFilter = trim((string) $request->string('jabatan_id'));
        $statusAktifFilter = trim((string) $request->string('keaktifan'));
        $tampilkanArsip = $user->canArchive() && $request->boolean('arsip');

        $query = Pegawai::query()
            ->with([
                'jenjang',
                'pengakhiranKerja',
                'kontrakSk' => fn ($q) => $q->aktif()->where('status', 'aktif')->whereNotNull('tanggal_berakhir')->orderBy('tanggal_berakhir'),
                'riwayatJabatan' => fn ($q) => $q->aktif()->with('jabatanBaru.jenjang')->orderByDesc('tanggal_efektif')->orderByDesc('id'),
            ])
            ->forUser($user);

        if ($tampilkanArsip) {
            $query->arsip();
        } else {
            $query->aktif();
        }

        if ($user->hasAllJenjangAccess() && $jenjangFilter) {
            $query->where('jenjang_id', $jenjangFilter);
        }

        if ($statusFilter !== '') {
            $query->where('status_kepegawaian', $statusFilter);
        }

        if ($statusAktifFilter === 'aktif') {
            $query->whereDoesntHave('pengakhiranKerja');
        } elseif ($statusAktifFilter === 'nonaktif') {
            $query->whereHas('pengakhiranKerja');
        }

        $pegawaiRecords = $query->orderByDesc('id')->get();

        $masterMap = [];
        $availableMasterEmployees = [];
        $mdmError = null;
        /** @var array<int, list<string>> $mapelByGuruId */
        $mapelByGuruId = [];
        $mapelOptions = [];

        try {
            $masterEmployees = $user->hasAllJenjangAccess()
                ? $referenceReader->allEmployees()
                : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());

            foreach ($masterEmployees as $emp) {
                $masterMap[$emp->id] = $emp;
            }

            $allLinkedMap = array_flip(
                Pegawai::query()->pluck('rujukan_master_id')->map(fn ($id) => (int) $id)->all()
            );

            $availableMasterEmployees = $masterEmployees
                ->filter(fn (EmployeeReferenceData $emp) => ! isset($allLinkedMap[$emp->id]))
                ->map(fn (EmployeeReferenceData $emp) => [
                    'id' => $emp->id,
                    'nip' => $emp->nip,
                    'nama' => $emp->nama,
                    'kategori' => $emp->kategori,
                    'roles' => $emp->roles,
                    'jenjang' => $emp->unit?->jenjang,
                    'unit_nama' => $emp->unit?->namaUnit,
                    'status_kepegawaian' => MasterDataLinkService::normalizeStatusKepegawaian($emp->statusKepegawaian),
                    'pendidikan_terakhir' => MasterDataLinkService::sanitizePendidikan($emp->pendidikanTerakhir),
                    'tanggal_masuk' => MasterDataLinkService::normalizeTanggalMulai($emp->tanggalMasuk),
                ])
                ->values()
                ->all();
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        try {
            $allPlotting = $guruMapelGateway->allGuruMapel();
            foreach ($allPlotting as $plotting) {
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
            if (! $user->hasAllJenjangAccess() && $user->jenjang) {
                $userJenjangKode = strtoupper($user->jenjang->kode);
                $allMapel = $allMapel->filter(
                    fn (MataPelajaranData $m): bool => strtoupper((string) ($m->unit?->jenjang ?? '')) === $userJenjangKode
                );
            }

            $mapelOptions = $allMapel
                ->pluck('namaMapel')
                ->filter(fn ($v) => is_string($v) && trim($v) !== '')
                ->unique()
                ->sort()
                ->values()
                ->all();
        } catch (MdmApiException) {
            // Jangan gagalkan daftar pegawai operasional bila endpoint guru-mapel MDM sementara tidak dapat diakses.
        }

        $pegawaiList = $pegawaiRecords
            ->map(function (Pegawai $pegawai) use ($masterMap, $mapelByGuruId) {
                /** @var EmployeeReferenceData|null $master */
                $master = $masterMap[$pegawai->rujukan_master_id] ?? null;

                $kontrakAlert = null;
                if ($pegawai->pengakhiranKerja === null && $pegawai->diarsipkan_pada === null) {
                    foreach ($pegawai->kontrakSk as $sk) {
                        $state = $sk->expiryState();
                        if ($state !== null) {
                            $kontrakAlert = [
                                'state' => $state,
                                'days_remaining' => $sk->daysRemaining(),
                                'tanggal_berakhir' => $sk->tanggal_berakhir?->format('Y-m-d'),
                            ];
                            break;
                        }
                    }
                }

                $jabatanAktifList = $pegawai->pengakhiranKerja === null && $pegawai->diarsipkan_pada === null
                    ? $pegawai->activeJabatanList()
                        ->map(fn (RiwayatJabatan $rj) => [
                            'id' => (int) $rj->jabatan_baru_id,
                            'nama' => $rj->jabatanBaru?->nama ?? '-',
                            'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                        ])
                        ->unique('id')
                        ->values()
                        ->all()
                    : [];

                return [
                    'id' => $pegawai->id,
                    'rujukan_master_id' => $pegawai->rujukan_master_id,
                    'status_kepegawaian' => $pegawai->status_kepegawaian,
                    'tanggal_mulai_kerja' => $pegawai->tanggal_mulai_kerja?->format('Y-m-d'),
                    'pendidikan_terakhir' => $pegawai->pendidikan_terakhir,
                    'diarsipkan_pada' => $pegawai->diarsipkan_pada?->toDateTimeString(),
                    'is_nonaktif' => $pegawai->pengakhiranKerja !== null,
                    'pengakhiran_jenis' => $pegawai->pengakhiranKerja?->jenis,
                    'kontrak_alert' => $kontrakAlert,
                    'jabatan_aktif' => $jabatanAktifList,
                    'jenjang' => [
                        'id' => $pegawai->jenjang->id,
                        'kode' => $pegawai->jenjang->kode,
                        'nama' => $pegawai->jenjang->nama,
                    ],
                    'master' => $master ? [
                        'nama' => $master->nama,
                        'nip' => $master->nip,
                        'email' => $master->email,
                        'role' => $master->role,
                        'roles' => $master->roles,
                        'kategori' => $master->kategori,
                        'unit_nama' => $master->unit?->namaUnit,
                        'is_aktif' => $master->isAktif,
                        'mapel_diampu' => $mapelByGuruId[$master->id] ?? [],
                    ] : null,
                ];
            })
            ->filter(function (array $row) use ($search, $kategoriFilter, $mapelFilter, $jabatanFilter): bool {
                if ($jabatanFilter === 'ada') {
                    if ($row['jabatan_aktif'] === []) {
                        return false;
                    }
                } elseif ($jabatanFilter === 'tanpa') {
                    if ($row['jabatan_aktif'] !== []) {
                        return false;
                    }
                } elseif ($jabatanFilter !== '' && ctype_digit($jabatanFilter)) {
                    $targetJabatanId = (int) $jabatanFilter;
                    $hasJabatan = collect($row['jabatan_aktif'])->contains('id', $targetJabatanId);
                    if (! $hasJabatan) {
                        return false;
                    }
                }

                if ($kategoriFilter !== '') {
                    $kategori = $row['master']['kategori'] ?? null;
                    if ($kategoriFilter === 'guru' && ! in_array($kategori, ['guru', 'guru_dan_karyawan'], true)) {
                        return false;
                    }
                    if ($kategoriFilter === 'karyawan' && ! in_array($kategori, ['karyawan', 'guru_dan_karyawan'], true)) {
                        return false;
                    }
                    if ($kategoriFilter === 'guru_dan_karyawan' && $kategori !== 'guru_dan_karyawan') {
                        return false;
                    }
                }

                if ($mapelFilter !== '') {
                    $mapelList = $row['master']['mapel_diampu'] ?? [];
                    $needleMapel = mb_strtolower($mapelFilter);
                    $matched = false;
                    foreach ($mapelList as $m) {
                        if (mb_strtolower((string) $m) === $needleMapel) {
                            $matched = true;
                            break;
                        }
                    }
                    if (! $matched) {
                        return false;
                    }
                }

                if ($search === '') {
                    return true;
                }

                $needle = mb_strtolower($search);
                $rolesText = mb_strtolower(implode(' ', $row['master']['roles'] ?? []));
                $mapelText = mb_strtolower(implode(' ', $row['master']['mapel_diampu'] ?? []));
                $jabatanText = mb_strtolower(implode(' ', array_column($row['jabatan_aktif'], 'nama')));

                return str_contains((string) $row['rujukan_master_id'], $needle)
                    || str_contains(mb_strtolower((string) ($row['master']['nama'] ?? '')), $needle)
                    || str_contains(mb_strtolower((string) ($row['master']['nip'] ?? '')), $needle)
                    || str_contains($rolesText, $needle)
                    || str_contains($mapelText, $needle)
                    || str_contains($jabatanText, $needle)
                    || str_contains(mb_strtolower($row['jenjang']['kode']), $needle);
            })
            ->values();

        $jabatanOptions = Jabatan::query()
            ->with('jenjang')
            ->where('aktif', true)
            ->when(! $user->hasAllJenjangAccess(), fn ($q) => $q->where('jenjang_id', $user->jenjang_id))
            ->orderBy('jenjang_id')
            ->orderByDesc('is_kepala_sekolah')
            ->orderBy('nama')
            ->get()
            ->map(fn (Jabatan $j) => [
                'id' => $j->id,
                'label' => "[{$j->jenjang->kode}] {$j->nama}",
            ])
            ->values()
            ->all();

        return Inertia::render('Pegawai/Index', [
            'pegawaiList' => $pegawaiList,
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'mapelOptions' => $mapelOptions,
            'jabatanOptions' => $jabatanOptions,
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
            'availableMasterEmployees' => $availableMasterEmployees,
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangFilter,
                'status' => $statusFilter,
                'kategori' => $kategoriFilter,
                'mapel' => $mapelFilter,
                'jabatan_id' => $jabatanFilter,
                'keaktifan' => $statusAktifFilter,
                'arsip' => $tampilkanArsip,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_create' => $user->can('create', Pegawai::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function create(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('create', Pegawai::class);

        $availableMasterEmployees = [];
        $mdmError = null;

        try {
            $linkedIds = Pegawai::query()->pluck('rujukan_master_id')->map(fn ($id) => (int) $id)->all();
            $linkedMap = array_flip($linkedIds);

            $employees = $user->hasAllJenjangAccess()
                ? $referenceReader->allEmployees()
                : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());

            $availableMasterEmployees = $employees
                ->filter(fn (EmployeeReferenceData $emp) => ! isset($linkedMap[$emp->id]))
                ->map(fn (EmployeeReferenceData $emp) => [
                    'id' => $emp->id,
                    'nip' => $emp->nip,
                    'nama' => $emp->nama,
                    'kategori' => $emp->kategori,
                    'roles' => $emp->roles,
                    'jenjang' => $emp->unit?->jenjang,
                    'unit_nama' => $emp->unit?->namaUnit,
                    'status_kepegawaian' => MasterDataLinkService::normalizeStatusKepegawaian($emp->statusKepegawaian),
                    'pendidikan_terakhir' => MasterDataLinkService::sanitizePendidikan($emp->pendidikanTerakhir),
                    'tanggal_masuk' => MasterDataLinkService::normalizeTanggalMulai($emp->tanggalMasuk),
                ])
                ->values()
                ->all();
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        return Inertia::render('Pegawai/Form', [
            'mode' => 'create',
            'pegawai' => null,
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
            'availableMasterEmployees' => $availableMasterEmployees,
            'mdmError' => $mdmError,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('create', Pegawai::class);

        $validated = $request->validate([
            'rujukan_master_id' => ['required', 'integer', 'min:1', 'unique:pegawai,rujukan_master_id'],
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'status_kepegawaian' => ['required', 'string', 'in:tetap,kontrak,honorer'],
            'tanggal_mulai_kerja' => ['required', 'date'],
            'pendidikan_terakhir' => [
                'nullable',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if ($value !== null && trim((string) $value) !== '' && ! MasterDataLinkService::isValidPendidikan((string) $value)) {
                        $fail('Pendidikan terakhir harus memuat jenjang baku (S3, S2, S1, D3, atau SMA/MA/SMK/MAK).');
                    }
                },
            ],
        ], [
            'rujukan_master_id.required' => 'ID referensi Master Data pegawai wajib diisi.',
            'rujukan_master_id.unique' => 'ID referensi Master Data tersebut sudah terdaftar pada HRIS.',
            'jenjang_id.required' => 'Jenjang wajib dipilih.',
            'status_kepegawaian.required' => 'Status kepegawaian wajib dipilih.',
            'tanggal_mulai_kerja.required' => 'Tanggal mulai kerja wajib diisi.',
        ]);

        // Otorisasi jenjang di server: Kepala Sekolah tidak dapat menambah pegawai ke jenjang lain.
        $this->authorize('createForJenjang', [Pegawai::class, (int) $validated['jenjang_id']]);

        $pegawai = Pegawai::create($validated);

        AuditLogService::record(
            $request->user(),
            'pegawai.dibuat',
            "Pegawai #{$pegawai->id} (MDM #{$pegawai->rujukan_master_id})",
            "Status: {$pegawai->status_kepegawaian}"
        );

        $message = "Data operasional pegawai (rujukan Master Data #{$pegawai->rujukan_master_id}) berhasil ditambahkan.";

        if ($request->boolean('stay_on_index')) {
            return redirect()
                ->route('pegawai.index')
                ->with('success', $message);
        }

        return redirect()
            ->route('pegawai.show', $pegawai)
            ->with('success', $message);
    }

    /**
     * Membuat Guru (POST /v1/guru) atau Karyawan (POST /v1/karyawan) baru di Master Data,
     * lalu otomatis menautkan ID rujukannya ke tabel operasional pegawai HRIS tanpa menduplikasi identitas.
     */
    public function storeToMasterData(Request $request, EmployeeMasterWriter $masterWriter): RedirectResponse
    {
        $this->authorize('create', Pegawai::class);

        $validated = $request->validate([
            'kategori' => ['required', 'string', 'in:guru,karyawan'],
            'role' => ['nullable', 'string', 'in:guru,staf,pustakawan,musyrif,kepala_sekolah,ketua_yayasan'],
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'nik' => ['required', 'string', 'max:32'],
            'nama' => ['required', 'string', 'max:100'],
            'jenis_kelamin' => ['required', 'string', 'in:L,P'],
            'tempat_lahir' => ['nullable', 'string', 'max:100'],
            'tanggal_lahir' => ['required', 'date'],
            'status_kepegawaian' => ['required', 'string', 'in:tetap,kontrak,honorer'],
            'telepon' => ['required', 'string', 'regex:/^(\+62|62|0)[0-9]{8,15}$/'],
            'email' => ['required', 'email', 'max:100'],
            'alamat' => ['nullable', 'string', 'max:500'],
            'pendidikan_terakhir' => [
                'nullable',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if ($value !== null && trim((string) $value) !== '' && ! MasterDataLinkService::isValidPendidikan((string) $value)) {
                        $fail('Pendidikan terakhir harus memuat jenjang baku (S3, S2, S1, D3, atau SMA/MA/SMK/MAK).');
                    }
                },
            ],
            'tanggal_mulai_kerja' => ['required', 'date'],
            'nip' => ['nullable', 'string', 'max:30'],
            'nuptk' => ['nullable', 'string', 'max:30'],
            'password' => ['required', 'string', 'min:6', 'max:100'],
        ], [
            'kategori.required' => 'Kategori Guru atau Karyawan wajib dipilih.',
            'nik.required' => 'NIK wajib diisi.',
            'nama.required' => 'Nama lengkap wajib diisi.',
            'jenis_kelamin.required' => 'Jenis kelamin wajib dipilih.',
            'tanggal_lahir.required' => 'Tanggal lahir wajib diisi.',
            'telepon.required' => 'Nomor telepon wajib diisi.',
            'telepon.regex' => 'Format telepon harus diawali 0, 62, atau +62 diikuti 8–15 angka.',
            'email.required' => 'Alamat surel wajib diisi.',
            'email.email' => 'Format alamat surel tidak valid.',
            'tanggal_mulai_kerja.required' => 'Tanggal mulai kerja wajib diisi.',
            'password.required' => 'Kata sandi awal akun MDM wajib diisi.',
            'password.min' => 'Kata sandi awal MDM minimal 6 karakter.',
        ]);

        // Otorisasi jenjang di server: Kepala Sekolah tidak dapat menambah pegawai ke jenjang lain.
        $this->authorize('createForJenjang', [Pegawai::class, (int) $validated['jenjang_id']]);

        $jenjang = Jenjang::query()->findOrFail((int) $validated['jenjang_id']);
        $unitId = $jenjang->mdm_unit_id ?? $jenjang->id;

        $kategori = $validated['kategori'];
        $role = $kategori === 'guru'
            ? 'guru'
            : (isset($validated['role']) && $validated['role'] !== '' && $validated['role'] !== 'guru'
                ? $validated['role']
                : 'staf');

        try {
            $createdMaster = $masterWriter->createEmployee([
                'kategori' => $kategori,
                'nik' => $validated['nik'],
                'nama' => $validated['nama'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'tempat_lahir' => $validated['tempat_lahir'] ?? null,
                'tanggal_lahir' => $validated['tanggal_lahir'],
                'unit_id' => $unitId,
                'role' => $role,
                'status_kepegawaian' => $validated['status_kepegawaian'],
                'telepon' => $validated['telepon'],
                'email' => $validated['email'],
                'alamat' => $validated['alamat'] ?? null,
                'pendidikan_terakhir' => $validated['pendidikan_terakhir'] ?? null,
                'tanggal_masuk' => $validated['tanggal_mulai_kerja'],
                'nip' => $validated['nip'] ?? null,
                'nuptk' => $validated['nuptk'] ?? null,
                'password' => $validated['password'],
            ]);
        } catch (MdmApiException $exception) {
            return back()
                ->withInput($request->except('password'))
                ->withErrors(['mdm' => 'Gagal menyimpan ke Master Data (MDM): '.$exception->getMessage()]);
        }

        $pegawai = Pegawai::create([
            'rujukan_master_id' => $createdMaster->id,
            'jenjang_id' => $jenjang->id,
            'status_kepegawaian' => $validated['status_kepegawaian'],
            'tanggal_mulai_kerja' => $validated['tanggal_mulai_kerja'],
            'pendidikan_terakhir' => $validated['pendidikan_terakhir'] ?? null,
        ]);

        $labelKategori = $kategori === 'guru' ? 'Guru (/v1/guru)' : 'Karyawan (/v1/karyawan)';

        AuditLogService::record(
            $request->user(),
            'pegawai.dibuat_ke_mdm',
            "Pegawai #{$pegawai->id} · {$createdMaster->nama} (MDM #{$createdMaster->id})",
            "Kategori: {$labelKategori}, Peran: {$role}, Jenjang: {$jenjang->kode}"
        );

        return redirect()
            ->route('pegawai.index')
            ->with('success', "{$createdMaster->nama} berhasil ditambahkan ke Master Data ({$labelKategori}, ID #{$createdMaster->id}) dan otomatis tertaut ke HRIS.");
    }

    public function show(
        Request $request,
        Pegawai $pegawai,
        EmployeeReferenceReader $referenceReader,
        EmployeeMetricsService $metricsService,
        GuruMapelGateway $guruMapelGateway
    ): Response {
        $user = $request->user();
        $this->authorize('view', $pegawai);

        $pegawai->load([
            'jenjang',
            'pendaftaran',
            'pengakhiranKerja.pencatat',
            'kontrakSk' => fn ($query) => $query->aktif()->orderByDesc('tanggal_mulai')->orderByDesc('id'),
            'riwayatJabatan' => fn ($query) => $query->aktif()->with(['jabatanLama.jenjang', 'jabatanBaru.jenjang', 'kontrakSk'])->orderByDesc('tanggal_efektif')->orderByDesc('id'),
            'riwayatPelanggaran' => fn ($query) => $query->aktif()->orderByDesc('tanggal')->orderByDesc('id'),
            'pelatihan' => fn ($query) => $query->aktif()->orderByDesc('tanggal_mulai')->orderByDesc('id'),
            'targetPeningkatan' => fn ($query) => $query->aktif()->orderByDesc('target_selesai')->orderByDesc('id'),
            'sertifikasi' => fn ($query) => $query->aktif()->orderByDesc('tanggal_terbit')->orderByDesc('id'),
        ]);

        $master = null;
        $mdmError = null;

        try {
            $master = $referenceReader->findEmployeeById($pegawai->rujukan_master_id)?->toArray();
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        $guruMapelList = [];
        $kelasOptions = [];
        $mataPelajaranOptions = [];
        $guruMapelError = null;
        $isGuru = $master !== null && in_array($master['kategori'] ?? '', ['guru', 'guru_dan_karyawan'], true);

        if ($isGuru) {
            try {
                $unitId = (int) ($master['unit_id'] ?? 0);

                $guruMapelList = $guruMapelGateway->allGuruMapel()
                    ->filter(fn (GuruMapelData $item): bool => $item->guruId === $pegawai->rujukan_master_id)
                    ->map(fn (GuruMapelData $item) => $item->toArray())
                    ->values()
                    ->all();

                $kelasOptions = $guruMapelGateway->allKelas()
                    ->filter(fn (KelasReferenceData $k): bool => $unitId === 0 || $k->unitId === $unitId)
                    ->map(fn (KelasReferenceData $k) => $k->toArray())
                    ->values()
                    ->all();

                $mataPelajaranOptions = $guruMapelGateway->allMataPelajaran()
                    ->filter(fn (MataPelajaranData $m): bool => $unitId === 0 || $m->unitId === $unitId)
                    ->map(fn (MataPelajaranData $m) => $m->toArray())
                    ->values()
                    ->all();
            } catch (MdmApiException $exception) {
                $guruMapelError = $exception->getMessage();
            }
        }

        $jabatanOptions = Jabatan::query()
            ->with('jenjang')
            ->where('aktif', true)
            ->orderBy('jenjang_id')
            ->orderBy('nama')
            ->get()
            ->map(fn (Jabatan $j) => [
                'id' => $j->id,
                'nama' => $j->nama,
                'jenjang_kode' => $j->jenjang->kode,
                'label' => "[{$j->jenjang->kode}] {$j->nama}",
            ])
            ->values();

        return Inertia::render('Pegawai/Show', [
            'pegawai' => [
                'id' => $pegawai->id,
                'rujukan_master_id' => $pegawai->rujukan_master_id,
                'status_kepegawaian' => $pegawai->status_kepegawaian,
                'tanggal_mulai_kerja' => $pegawai->tanggal_mulai_kerja?->format('Y-m-d'),
                'pendidikan_terakhir' => $pegawai->pendidikan_terakhir,
                'diarsipkan_pada' => $pegawai->diarsipkan_pada?->toDateTimeString(),
                'jenjang' => [
                    'id' => $pegawai->jenjang->id,
                    'kode' => $pegawai->jenjang->kode,
                    'nama' => $pegawai->jenjang->nama,
                ],
                'pendaftaran_id' => $pegawai->pendaftaran?->id,
            ],
            'master' => $master,
            'metrics' => $metricsService->summarize($pegawai),
            'jabatanAktif' => $pegawai->pengakhiranKerja === null && $pegawai->diarsipkan_pada === null
                ? $pegawai->activeJabatanList()
                    ->map(fn (RiwayatJabatan $rj) => [
                        'id' => (int) $rj->jabatan_baru_id,
                        'nama' => $rj->jabatanBaru?->nama ?? '-',
                        'jenjang_kode' => $rj->jabatanBaru?->jenjang?->kode ?? $pegawai->jenjang->kode,
                        'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                    ])
                    ->unique('id')
                    ->values()
                    ->all()
                : [],
            'kontrakSkList' => $pegawai->kontrakSk->map(fn (KontrakSk $sk) => [
                'id' => $sk->id,
                'nomor_sk' => $sk->nomor_sk,
                'jenis' => $sk->jenis,
                'tanggal_mulai' => $sk->tanggal_mulai?->format('Y-m-d'),
                'tanggal_berakhir' => $sk->tanggal_berakhir?->format('Y-m-d'),
                'status' => $sk->status,
                'expiry_state' => $sk->expiryState(),
                'days_remaining' => $sk->daysRemaining(),
                'nama_berkas_asli' => $sk->nama_berkas_asli,
                'has_berkas' => $sk->lokasi_berkas !== null,
            ])->values(),
            'riwayatJabatanList' => $pegawai->riwayatJabatan->map(fn (RiwayatJabatan $rj) => [
                'id' => $rj->id,
                'jabatan_lama_id' => $rj->jabatan_lama_id,
                'jabatan_lama_nama' => $rj->jabatanLama ? "[{$rj->jabatanLama->jenjang->kode}] {$rj->jabatanLama->nama}" : null,
                'jabatan_baru_id' => $rj->jabatan_baru_id,
                'jabatan_baru_nama' => $rj->jabatanBaru ? "[{$rj->jabatanBaru->jenjang->kode}] {$rj->jabatanBaru->nama}" : null,
                'unit_lama' => $rj->unit_lama,
                'unit_baru' => $rj->unit_baru,
                'jenis_perubahan' => $rj->jenis_perubahan,
                'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                'tanggal_selesai' => $rj->tanggal_selesai?->format('Y-m-d'),
                'sk_id' => $rj->sk_id,
                'nomor_sk' => $rj->kontrakSk?->nomor_sk,
                'keterangan' => $rj->keterangan,
            ])->values(),
            'pelanggaranList' => $pegawai->riwayatPelanggaran->map(fn (RiwayatPelanggaran $item) => [
                'id' => $item->id,
                'jenis' => $item->jenis,
                'tingkat' => $item->tingkat,
                'sanksi' => $item->sanksi,
                'tanggal' => $item->tanggal?->format('Y-m-d'),
                'keterangan' => $item->keterangan,
            ])->values(),
            'pelatihanList' => $pegawai->pelatihan->map(fn (Pelatihan $item) => [
                'id' => $item->id,
                'nama' => $item->nama,
                'penyelenggara' => $item->penyelenggara,
                'tanggal_mulai' => $item->tanggal_mulai?->format('Y-m-d'),
                'tanggal_selesai' => $item->tanggal_selesai?->format('Y-m-d'),
                'jam' => $item->jam,
                'status' => $item->status,
            ])->values(),
            'targetPeningkatanList' => $pegawai->targetPeningkatan->map(fn (TargetPeningkatan $item) => [
                'id' => $item->id,
                'target' => $item->target,
                'target_selesai' => $item->target_selesai?->format('Y-m-d'),
                'progres' => $item->progres,
                'status' => $item->status,
                'catatan' => $item->catatan,
            ])->values(),
            'linimasa' => $this->buildTimeline($pegawai),
            'sertifikasiList' => $pegawai->sertifikasi->map(fn (Sertifikasi $item) => [
                'id' => $item->id,
                'jenis' => $item->jenis,
                'nomor' => $item->nomor,
                'tanggal_terbit' => $item->tanggal_terbit?->format('Y-m-d'),
                'masa_berlaku' => $item->masa_berlaku?->format('Y-m-d'),
                'status' => $item->status,
                'status_efektif' => $item->effectiveStatus(),
            ])->values(),
            'pengakhiranKerja' => $pegawai->pengakhiranKerja ? [
                'id' => $pegawai->pengakhiranKerja->id,
                'jenis' => $pegawai->pengakhiranKerja->jenis,
                'tanggal' => $pegawai->pengakhiranKerja->tanggal?->format('Y-m-d'),
                'nomor_sk' => $pegawai->pengakhiranKerja->nomor_sk,
                'keterangan' => $pegawai->pengakhiranKerja->keterangan,
                'nama_berkas_asli' => $pegawai->pengakhiranKerja->nama_berkas_asli,
                'has_berkas' => $pegawai->pengakhiranKerja->lokasi_berkas !== null,
                'pencatat' => $pegawai->pengakhiranKerja->pencatat?->name ?? 'Sistem',
            ] : null,
            'jabatanOptions' => $jabatanOptions,
            'guruMapelList' => $guruMapelList,
            'kelasOptions' => $kelasOptions,
            'mataPelajaranOptions' => $mataPelajaranOptions,
            'guruMapelError' => $guruMapelError,
            'mdmError' => $mdmError,
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
            'abilities' => [
                'can_update' => $user->can('update', $pegawai) && $pegawai->diarsipkan_pada === null,
                'can_edit_biodata' => $user->can('updateBiodata', $pegawai) && $pegawai->diarsipkan_pada === null,
                'can_archive' => $user->can('archive', $pegawai) && $pegawai->diarsipkan_pada === null,
                'can_terminate' => $user->can('terminate', $pegawai) && $pegawai->diarsipkan_pada === null,
            ],
        ]);
    }

    /**
     * Halaman cetak biodata lengkap pegawai (format siap cetak seperti MDM + ringkasan riwayat HRIS).
     */
    public function biodata(
        Request $request,
        Pegawai $pegawai,
        EmployeeReferenceReader $referenceReader,
        EmployeeMetricsService $metricsService,
        GuruMapelGateway $guruMapelGateway
    ): Response {
        $user = $request->user();
        $this->authorize('view', $pegawai);

        $pegawai->load([
            'jenjang',
            'pengakhiranKerja',
            'kontrakSk' => fn ($query) => $query->aktif()->orderByDesc('tanggal_mulai')->orderByDesc('id'),
            'riwayatJabatan' => fn ($query) => $query->aktif()->with(['jabatanLama.jenjang', 'jabatanBaru.jenjang', 'kontrakSk'])->orderByDesc('tanggal_efektif')->orderByDesc('id'),
            'pelatihan' => fn ($query) => $query->aktif()->orderByDesc('tanggal_mulai')->orderByDesc('id'),
            'sertifikasi' => fn ($query) => $query->aktif()->orderByDesc('tanggal_terbit')->orderByDesc('id'),
        ]);

        $master = null;
        $mdmError = null;

        try {
            $master = $referenceReader->findEmployeeById($pegawai->rujukan_master_id);
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        $guruMapelList = [];
        $isGuru = $master && in_array($master->kategori, ['guru', 'guru_dan_karyawan'], true);
        if ($isGuru) {
            try {
                $guruMapelList = $guruMapelGateway
                    ->allGuruMapel()
                    ->filter(fn (GuruMapelData $gm): bool => $gm->guruId === $pegawai->rujukan_master_id && $gm->isAktif)
                    ->map(fn (GuruMapelData $gm): array => [
                        'id' => $gm->id,
                        'mapel_nama' => $gm->mataPelajaran?->namaMapel ?? "Mapel #{$gm->mataPelajaranId}",
                        'kelas_nama' => $gm->kelas?->namaKelas ?? "Kelas #{$gm->kelasId}",
                        'tahun_ajaran' => $gm->tahunAjaranNama,
                    ])
                    ->values()
                    ->all();
            } catch (MdmApiException) {
                // Abaikan bila endpoint guru-mapel MDM sementara tidak dapat diakses saat mencetak biodata.
            }
        }

        return Inertia::render('Pegawai/Biodata', [
            'pegawai' => [
                'id' => $pegawai->id,
                'rujukan_master_id' => $pegawai->rujukan_master_id,
                'status_kepegawaian' => $pegawai->status_kepegawaian,
                'tanggal_mulai_kerja' => $pegawai->tanggal_mulai_kerja?->format('Y-m-d'),
                'pendidikan_terakhir' => $pegawai->pendidikan_terakhir,
                'diarsipkan_pada' => $pegawai->diarsipkan_pada?->toDateTimeString(),
                'jenjang' => [
                    'id' => $pegawai->jenjang->id,
                    'kode' => $pegawai->jenjang->kode,
                    'nama' => $pegawai->jenjang->nama,
                ],
            ],
            'master' => $master?->toArray(),
            'metrics' => $metricsService->summarize($pegawai),
            'jabatanAktif' => $pegawai->pengakhiranKerja === null && $pegawai->diarsipkan_pada === null
                ? $pegawai->activeJabatanList()
                    ->map(fn (RiwayatJabatan $rj) => [
                        'id' => (int) $rj->jabatan_baru_id,
                        'nama' => $rj->jabatanBaru?->nama ?? '-',
                        'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                    ])
                    ->unique('id')
                    ->values()
                    ->all()
                : [],
            'guruMapelList' => $guruMapelList,
            'kontrakSkList' => $pegawai->kontrakSk->map(fn (KontrakSk $sk) => [
                'id' => $sk->id,
                'nomor_sk' => $sk->nomor_sk,
                'jenis' => $sk->jenis,
                'tanggal_mulai' => $sk->tanggal_mulai?->format('Y-m-d'),
                'tanggal_berakhir' => $sk->tanggal_berakhir?->format('Y-m-d'),
                'status' => $sk->status,
            ])->values(),
            'riwayatJabatanList' => $pegawai->riwayatJabatan->map(fn (RiwayatJabatan $rj) => [
                'id' => $rj->id,
                'jenis_perubahan' => $rj->jenis_perubahan,
                'jabatan_baru_nama' => $rj->jabatanBaru?->nama ?? $rj->unit_baru ?? '-',
                'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                'tanggal_selesai' => $rj->tanggal_selesai?->format('Y-m-d'),
            ])->values(),
            'pelatihanList' => $pegawai->pelatihan->map(fn (Pelatihan $item) => [
                'id' => $item->id,
                'nama_pelatihan' => $item->nama_pelatihan,
                'penyelenggara' => $item->penyelenggara,
                'tanggal_mulai' => $item->tanggal_mulai?->format('Y-m-d'),
                'durasi_jam' => $item->durasi_jam,
                'status' => $item->status,
            ])->values(),
            'sertifikasiList' => $pegawai->sertifikasi->map(fn (Sertifikasi $item) => [
                'id' => $item->id,
                'jenis' => $item->jenis,
                'nomor' => $item->nomor,
                'tanggal_terbit' => $item->tanggal_terbit?->format('Y-m-d'),
                'masa_berlaku' => $item->masa_berlaku?->format('Y-m-d'),
                'status_efektif' => $item->effectiveStatus(),
            ])->values(),
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
            'mdmError' => $mdmError,
            'printedAt' => now()->format('d/m/Y H:i'),
            'abilities' => [
                'can_edit_biodata' => $user->can('updateBiodata', $pegawai) && $pegawai->diarsipkan_pada === null,
            ],
        ]);
    }

    /**
     * Memperbarui biodata pegawai ke Master Data (PUT /v1/guru/{id} atau PUT /v1/karyawan/{id})
     * sekaligus menyelaraskan field operasional HRIS.
     * Berlaku untuk Ketua SDM (semua jenjang), Pimpinan Yayasan (semua jenjang), dan Kepala Sekolah (jenjangnya saja).
     */
    public function updateBiodata(
        Request $request,
        Pegawai $pegawai,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): RedirectResponse {
        $this->authorize('updateBiodata', $pegawai);

        if ($pegawai->diarsipkan_pada !== null) {
            return back()->with('error', 'Biodata pegawai yang diarsipkan tidak dapat diubah.');
        }

        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:100'],
            'nik' => ['required', 'string', 'max:32'],
            'nip' => ['nullable', 'string', 'max:30'],
            'nuptk' => ['nullable', 'string', 'max:30'],
            'jenis_kelamin' => ['required', 'string', 'in:L,P'],
            'tempat_lahir' => ['nullable', 'string', 'max:100'],
            'tanggal_lahir' => ['required', 'date'],
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'role' => ['required', 'string', 'in:guru,staf,pustakawan,musyrif,kepala_sekolah,ketua_yayasan'],
            'status_kepegawaian' => ['required', 'string', 'in:tetap,kontrak,honorer'],
            'telepon' => ['required', 'string', 'regex:/^(\+62|62|0)[0-9]{8,15}$/'],
            'email' => ['required', 'email', 'max:100'],
            'alamat' => ['nullable', 'string', 'max:500'],
            'pendidikan_terakhir' => [
                'nullable',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if ($value !== null && trim((string) $value) !== '' && ! MasterDataLinkService::isValidPendidikan((string) $value)) {
                        $fail('Pendidikan terakhir harus memuat jenjang baku (S3, S2, S1, D3, atau SMA/MA/SMK/MAK).');
                    }
                },
            ],
            'tanggal_masuk' => ['required', 'date'],
            'is_aktif' => ['nullable', 'boolean'],
            'password' => ['nullable', 'string', 'min:6', 'max:100'],
        ], [
            'nama.required' => 'Nama lengkap wajib diisi.',
            'nik.required' => 'NIK wajib diisi.',
            'jenis_kelamin.required' => 'Jenis kelamin wajib dipilih.',
            'tanggal_lahir.required' => 'Tanggal lahir wajib diisi.',
            'telepon.required' => 'Nomor telepon wajib diisi.',
            'telepon.regex' => 'Format telepon harus diawali 0, 62, atau +62 diikuti 8–15 angka.',
            'email.required' => 'Alamat surel wajib diisi.',
            'email.email' => 'Format alamat surel tidak valid.',
            'tanggal_masuk.required' => 'Tanggal mulai kerja wajib diisi.',
            'password.min' => 'Kata sandi baru MDM minimal 6 karakter.',
        ]);

        // Kepala Sekolah tidak dapat memindahkan pegawai ke jenjang lain lewat manipulasi request.
        $this->authorize('createForJenjang', [Pegawai::class, (int) $validated['jenjang_id']]);

        try {
            $currentMaster = $referenceReader->findEmployeeById($pegawai->rujukan_master_id);
        } catch (MdmApiException $exception) {
            return back()
                ->withInput($request->except('password'))
                ->withErrors(['mdm' => 'Gagal membaca data saat ini dari Master Data: '.$exception->getMessage()]);
        }

        if (! $currentMaster) {
            return back()
                ->withInput($request->except('password'))
                ->withErrors(['mdm' => "Data rujukan Master Data #{$pegawai->rujukan_master_id} tidak ditemukan."]);
        }

        $jenjang = Jenjang::query()->findOrFail((int) $validated['jenjang_id']);
        $unitId = $jenjang->mdm_unit_id ?? $jenjang->id;

        $existingRoles = $currentMaster->roles;
        $selectedRole = $validated['role'];
        $roles = $currentMaster->kategori === 'guru_dan_karyawan'
            ? array_values(array_unique([$selectedRole, ...$existingRoles]))
            : [$selectedRole];

        $kategori = $currentMaster->kategori;

        try {
            $updatedMaster = $masterWriter->updateEmployee($pegawai->rujukan_master_id, [
                'kategori' => $kategori,
                'nik' => $validated['nik'],
                'nama' => $validated['nama'],
                'jenis_kelamin' => $validated['jenis_kelamin'],
                'tempat_lahir' => $validated['tempat_lahir'] ?? null,
                'tanggal_lahir' => $validated['tanggal_lahir'],
                'unit_id' => $unitId,
                'role' => $selectedRole,
                'roles' => $roles,
                'status_kepegawaian' => $validated['status_kepegawaian'],
                'telepon' => $validated['telepon'],
                'email' => $validated['email'],
                'alamat' => $validated['alamat'] ?? null,
                'pendidikan_terakhir' => $validated['pendidikan_terakhir'] ?? null,
                'tanggal_masuk' => $validated['tanggal_masuk'],
                'is_aktif' => array_key_exists('is_aktif', $validated) ? (bool) $validated['is_aktif'] : $currentMaster->isAktif,
                'nip' => $validated['nip'] ?? null,
                'nuptk' => $validated['nuptk'] ?? null,
                'password' => $validated['password'] ?? null,
            ]);
        } catch (MdmApiException $exception) {
            return back()
                ->withInput($request->except('password'))
                ->withErrors(['mdm' => 'Gagal memperbarui biodata ke Master Data (MDM): '.$exception->getMessage()]);
        }

        // Selaraskan 4 kolom operasional HRIS tanpa menyalin identitas MDM ke tabel pegawai.
        $pegawai->update([
            'jenjang_id' => $jenjang->id,
            'status_kepegawaian' => $validated['status_kepegawaian'],
            'tanggal_mulai_kerja' => $validated['tanggal_masuk'],
            'pendidikan_terakhir' => $validated['pendidikan_terakhir'] ?? null,
        ]);

        AuditLogService::record(
            $request->user(),
            'pegawai.biodata_diperbarui_ke_mdm',
            "Pegawai #{$pegawai->id} · {$updatedMaster->nama} (MDM #{$updatedMaster->id})",
            "Jenjang: {$jenjang->kode}, Status: {$validated['status_kepegawaian']}, Peran: {$selectedRole}"
        );

        return back()->with('success', "Biodata {$updatedMaster->nama} berhasil diperbarui ke Master Data (MDM) dan HRIS.");
    }

    public function edit(Request $request, Pegawai $pegawai): Response
    {
        $user = $request->user();
        $this->authorize('update', $pegawai);

        return Inertia::render('Pegawai/Form', [
            'mode' => 'edit',
            'pegawai' => [
                'id' => $pegawai->id,
                'rujukan_master_id' => $pegawai->rujukan_master_id,
                'jenjang_id' => $pegawai->jenjang_id,
                'status_kepegawaian' => $pegawai->status_kepegawaian,
                'tanggal_mulai_kerja' => $pegawai->tanggal_mulai_kerja?->format('Y-m-d'),
                'pendidikan_terakhir' => $pegawai->pendidikan_terakhir ?? '',
            ],
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
            'availableMasterEmployees' => [],
            'mdmError' => null,
        ]);
    }

    public function update(Request $request, Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('update', $pegawai);

        if ($pegawai->diarsipkan_pada !== null) {
            return back()->with('error', 'Data pegawai yang diarsipkan tidak dapat diubah.');
        }

        $validated = $request->validate([
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'status_kepegawaian' => ['required', 'string', 'in:tetap,kontrak,honorer'],
            'tanggal_mulai_kerja' => ['required', 'date'],
            'pendidikan_terakhir' => [
                'nullable',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if ($value !== null && trim((string) $value) !== '' && ! MasterDataLinkService::isValidPendidikan((string) $value)) {
                        $fail('Pendidikan terakhir harus memuat jenjang baku (S3, S2, S1, D3, atau SMA/MA/SMK/MAK).');
                    }
                },
            ],
        ]);

        // Kepala Sekolah tidak dapat memindahkan pegawai ke jenjang lain lewat manipulasi request.
        $this->authorize('createForJenjang', [Pegawai::class, (int) $validated['jenjang_id']]);

        $pegawai->update($validated);

        AuditLogService::record(
            $request->user(),
            'pegawai.diubah',
            "Pegawai #{$pegawai->id} (MDM #{$pegawai->rujukan_master_id})",
            "Status: {$pegawai->status_kepegawaian}, Pendidikan: ".($pegawai->pendidikan_terakhir ?? '-')
        );

        return redirect()
            ->route('pegawai.show', $pegawai)
            ->with('success', 'Data operasional pegawai berhasil diperbarui.');
    }

    public function archive(Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('archive', $pegawai);

        if ($pegawai->diarsipkan_pada === null) {
            $pegawai->update(['diarsipkan_pada' => now()]);
            AuditLogService::record(
                request()->user(),
                'pegawai.diarsipkan',
                "Pegawai #{$pegawai->id} (MDM #{$pegawai->rujukan_master_id})"
            );
        }

        return redirect()
            ->route('pegawai.index')
            ->with('success', "Data pegawai (rujukan Master Data #{$pegawai->rujukan_master_id}) telah diarsipkan.");
    }

    /**
     * FR-18: Menyusun linimasa kronologis gabungan seluruh peristiwa kepegawaian pegawai.
     *
     * @return list<array{id: string, tanggal: string, kategori: string, judul: string, keterangan: string}>
     */
    private function buildTimeline(Pegawai $pegawai): array
    {
        $events = [];

        if ($pegawai->tanggal_mulai_kerja) {
            $events[] = [
                'id' => "mulai-{$pegawai->id}",
                'tanggal' => $pegawai->tanggal_mulai_kerja->format('Y-m-d'),
                'kategori' => 'kepegawaian',
                'judul' => 'Mulai Bekerja di Yayasan',
                'keterangan' => "Jenjang {$pegawai->jenjang->kode} · Status {$pegawai->status_kepegawaian}",
            ];
        }

        foreach ($pegawai->kontrakSk as $sk) {
            $events[] = [
                'id' => "sk-{$sk->id}",
                'tanggal' => $sk->tanggal_mulai->format('Y-m-d'),
                'kategori' => 'kontrak_sk',
                'judul' => "{$sk->jenis} ({$sk->nomor_sk})",
                'keterangan' => 'Status: '.ucfirst($sk->status).($sk->tanggal_berakhir ? " · s.d. {$sk->tanggal_berakhir->format('Y-m-d')}" : ''),
            ];
        }

        foreach ($pegawai->riwayatJabatan as $rj) {
            $jabBaru = $rj->jabatanBaru?->nama ?? $rj->unit_baru ?? 'Jabatan';
            $events[] = [
                'id' => "jabatan-{$rj->id}",
                'tanggal' => $rj->tanggal_efektif->format('Y-m-d'),
                'kategori' => 'jabatan',
                'judul' => ucfirst($rj->jenis_perubahan).": {$jabBaru}",
                'keterangan' => (string) ($rj->keterangan ?? ($rj->kontrakSk ? "SK {$rj->kontrakSk->nomor_sk}" : 'Perubahan posisi/jabatan')),
            ];
        }

        foreach ($pegawai->pelatihan as $p) {
            $events[] = [
                'id' => "pelatihan-{$p->id}",
                'tanggal' => $p->tanggal_mulai->format('Y-m-d'),
                'kategori' => 'pelatihan',
                'judul' => "Pelatihan: {$p->nama}",
                'keterangan' => "{$p->penyelenggara} · {$p->jam} jam · ".str_replace('_', ' ', $p->status),
            ];
        }

        foreach ($pegawai->targetPeningkatan as $t) {
            $events[] = [
                'id' => "target-{$t->id}",
                'tanggal' => $t->target_selesai->format('Y-m-d'),
                'kategori' => 'target',
                'judul' => "Target Peningkatan: {$t->target}",
                'keterangan' => "Progres {$t->progres}% · Status {$t->status}",
            ];
        }

        foreach ($pegawai->sertifikasi as $s) {
            $events[] = [
                'id' => "sertifikasi-{$s->id}",
                'tanggal' => $s->tanggal_terbit->format('Y-m-d'),
                'kategori' => 'sertifikasi',
                'judul' => "Sertifikasi: {$s->jenis}",
                'keterangan' => "No. {$s->nomor} · Status efektif: {$s->effectiveStatus()}",
            ];
        }

        foreach ($pegawai->riwayatPelanggaran as $v) {
            $events[] = [
                'id' => "pelanggaran-{$v->id}",
                'tanggal' => $v->tanggal->format('Y-m-d'),
                'kategori' => 'pelanggaran',
                'judul' => "Pelanggaran ({$v->tingkat}): {$v->jenis}",
                'keterangan' => "Sanksi: {$v->sanksi}",
            ];
        }

        if ($pegawai->pengakhiranKerja) {
            $pk = $pegawai->pengakhiranKerja;
            $events[] = [
                'id' => "pengakhiran-{$pk->id}",
                'tanggal' => $pk->tanggal->format('Y-m-d'),
                'kategori' => 'pengakhiran',
                'judul' => 'Pengakhiran Hubungan Kerja ('.str_replace('_', ' ', $pk->jenis).')',
                'keterangan' => (string) ($pk->keterangan ?? 'Pegawai dinonaktifkan dari daftar kandidat.'),
            ];
        }

        usort($events, fn (array $a, array $b): int => strcmp($b['tanggal'], $a['tanggal']));

        return $events;
    }
}
