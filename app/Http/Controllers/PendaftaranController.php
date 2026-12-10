<?php

namespace App\Http\Controllers;

use App\Enums\StatusPendaftaran;
use App\Models\BerkasPendaftaran;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\Pendaftaran;
use App\Models\RiwayatStatusPendaftaran;
use App\Services\AuditLogService;
use App\Services\MasterData\Contracts\EmployeeMasterWriter;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use App\Services\MasterData\MasterDataLinkService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class PendaftaranController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pendaftaran::class);

        $search = trim((string) $request->string('q'));
        $statusFilter = trim((string) $request->string('status'));
        $jenjangFilter = $request->integer('jenjang_id') ?: null;
        $tampilkanArsip = $user->canArchive() && $request->boolean('arsip');

        $query = Pendaftaran::query()
            ->with(['jenjang', 'pegawai'])
            ->withCount('berkas')
            ->forUser($user);

        if ($tampilkanArsip) {
            $query->arsip();
        } else {
            $query->aktif();
        }

        if ($user->hasAllJenjangAccess() && $jenjangFilter) {
            $query->where('jenjang_id', $jenjangFilter);
        }

        if ($statusFilter !== '' && StatusPendaftaran::tryFrom($statusFilter) !== null) {
            $query->where('status', $statusFilter);
        }

        if ($search !== '') {
            $query->where(function ($sub) use ($search) {
                $sub->where('nama_pelamar', 'like', "%{$search}%")
                    ->orWhere('posisi', 'like', "%{$search}%")
                    ->orWhere('kontak', 'like', "%{$search}%")
                    ->orWhere('telepon', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        $pendaftaranList = $query
            ->orderByDesc('tanggal_daftar')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Pendaftaran $item) => [
                'id' => $item->id,
                'nama_pelamar' => $item->nama_pelamar,
                'kontak' => $item->kontak,
                'telepon' => $item->telepon,
                'email' => $item->email,
                'pendidikan_terakhir' => $item->pendidikan_terakhir,
                'posisi' => $item->posisi,
                'status' => $item->status->value,
                'status_label' => $item->status->label(),
                'tanggal_daftar' => $item->tanggal_daftar?->format('Y-m-d'),
                'jenjang' => [
                    'id' => $item->jenjang->id,
                    'kode' => $item->jenjang->kode,
                    'nama' => $item->jenjang->nama,
                ],
                'pegawai_id' => $item->pegawai_id,
                'berkas_count' => $item->berkas_count,
                'diarsipkan_pada' => $item->diarsipkan_pada?->toDateTimeString(),
            ]);

        return Inertia::render('Pelamar/Index', [
            'pendaftaranList' => $pendaftaranList,
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'statusOptions' => StatusPendaftaran::options(),
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
            'filters' => [
                'q' => $search,
                'status' => $statusFilter,
                'jenjang_id' => $jenjangFilter,
                'arsip' => $tampilkanArsip,
            ],
            'abilities' => [
                'can_create' => $user->can('create', Pendaftaran::class),
                'can_archive' => $user->canArchive(),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        $this->authorize('create', Pendaftaran::class);

        $validated = $request->validate([
            'nama_pelamar' => ['required', 'string', 'max:120'],
            'telepon' => ['required', 'string', 'regex:/^(\+62|62|0)[0-9]{8,15}$/'],
            'email' => ['required', 'email', 'max:120'],
            'pendidikan_terakhir' => [
                'required',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! MasterDataLinkService::isValidPendidikan((string) $value)) {
                        $fail('Pendidikan terakhir harus memuat jenjang baku (S3, S2, S1, D3, atau SMA/MA/SMK/MAK).');
                    }
                },
            ],
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'posisi' => ['required', 'string', 'max:120'],
        ], [
            'telepon.required' => 'Nomor telepon wajib diisi.',
            'telepon.regex' => 'Format telepon harus diawali 0, 62, atau +62 diikuti 8–15 angka.',
            'email.required' => 'Alamat surel (email) wajib diisi.',
            'email.email' => 'Format alamat surel (email) tidak valid.',
        ]);

        $telepon = trim($validated['telepon']);
        $email = trim($validated['email']);

        $pendaftaran = DB::transaction(function () use ($validated, $user, $telepon, $email): Pendaftaran {
            $pendaftaran = Pendaftaran::create([
                'nama_pelamar' => $validated['nama_pelamar'],
                'telepon' => $telepon,
                'email' => $email,
                'kontak' => "{$telepon} / {$email}",
                'pendidikan_terakhir' => $validated['pendidikan_terakhir'],
                'jenjang_id' => $validated['jenjang_id'],
                'posisi' => $validated['posisi'],
                'status' => StatusPendaftaran::TERDAFTAR,
                'tanggal_daftar' => now()->toDateString(),
            ]);

            RiwayatStatusPendaftaran::create([
                'pendaftaran_id' => $pendaftaran->id,
                'status_lama' => null,
                'status_baru' => StatusPendaftaran::TERDAFTAR->value,
                'catatan' => 'Data pelamar ditambahkan oleh pengguna berwenang.',
                'diubah_oleh' => $user->id,
                'diubah_pada' => now(),
            ]);

            return $pendaftaran;
        });

        return redirect()
            ->route('pelamar.show', $pendaftaran)
            ->with('success', "Data pelamar {$pendaftaran->nama_pelamar} berhasil ditambahkan.");
    }

    public function show(
        Request $request,
        Pendaftaran $pendaftaran,
        EmployeeReferenceReader $referenceReader
    ): Response {
        $user = $request->user();
        $this->authorize('view', $pendaftaran);

        $pendaftaran->load(['jenjang', 'berkas', 'riwayatStatus.pelaku', 'pegawai']);

        $availableMasterEmployees = [];
        $mdmError = null;

        if ($pendaftaran->status === StatusPendaftaran::DITERIMA && $pendaftaran->pegawai_id === null) {
            try {
                $linkedIds = Pegawai::query()->pluck('rujukan_master_id')->map(fn ($id) => (int) $id)->all();
                $linkedMap = array_flip($linkedIds);

                $employees = $user->hasAllJenjangAccess()
                    ? $referenceReader->allEmployees()
                    : $referenceReader->employeesByJenjang($pendaftaran->jenjang->kode);

                $availableMasterEmployees = $employees
                    ->filter(fn (EmployeeReferenceData $emp) => ! isset($linkedMap[$emp->id]))
                    ->map(fn (EmployeeReferenceData $emp) => [
                        'id' => $emp->id,
                        'nip' => $emp->nip,
                        'nama' => $emp->nama,
                        'jenjang' => $emp->unit?->jenjang,
                        'unit_nama' => $emp->unit?->namaUnit,
                        'status_kepegawaian' => $emp->statusKepegawaian,
                    ])
                    ->values()
                    ->all();
            } catch (MdmApiException $exception) {
                $mdmError = $exception->getMessage();
            }
        }

        return Inertia::render('Pelamar/Show', [
            'pendaftaran' => [
                'id' => $pendaftaran->id,
                'nama_pelamar' => $pendaftaran->nama_pelamar,
                'kontak' => $pendaftaran->kontak,
                'telepon' => $pendaftaran->telepon,
                'email' => $pendaftaran->email,
                'pendidikan_terakhir' => $pendaftaran->pendidikan_terakhir,
                'posisi' => $pendaftaran->posisi,
                'status' => $pendaftaran->status->value,
                'status_label' => $pendaftaran->status->label(),
                'is_final' => $pendaftaran->status->isFinal(),
                'tanggal_daftar' => $pendaftaran->tanggal_daftar?->format('Y-m-d'),
                'pegawai_id' => $pendaftaran->pegawai_id,
                'diarsipkan_pada' => $pendaftaran->diarsipkan_pada?->toDateTimeString(),
                'jenjang' => [
                    'id' => $pendaftaran->jenjang->id,
                    'kode' => $pendaftaran->jenjang->kode,
                    'nama' => $pendaftaran->jenjang->nama,
                ],
                'berkas' => $pendaftaran->berkas->map(fn (BerkasPendaftaran $file) => [
                    'id' => $file->id,
                    'jenis' => $file->jenis,
                    'nama_asli' => $file->nama_asli,
                    'ukuran_byte' => $file->ukuran_byte,
                ])->values(),
                'riwayat_status' => $pendaftaran->riwayatStatus->map(fn (RiwayatStatusPendaftaran $log) => [
                    'id' => $log->id,
                    'status_lama' => $log->status_lama ? StatusPendaftaran::tryFrom($log->status_lama)?->label() ?? $log->status_lama : null,
                    'status_baru' => StatusPendaftaran::tryFrom($log->status_baru)?->label() ?? $log->status_baru,
                    'catatan' => $log->catatan,
                    'pelaku' => $log->pelaku?->name ?? 'Pelamar (Formulir Publik)',
                    'diubah_pada' => $log->diubah_pada?->format('Y-m-d H:i:s'),
                ])->values(),
            ],
            'statusOptions' => StatusPendaftaran::options(),
            'nextStatusOptions' => $pendaftaran->status->nextOptions(),
            'availableMasterEmployees' => $availableMasterEmployees,
            'mdmError' => $mdmError,
            'abilities' => [
                'can_update' => $user->can('update', $pendaftaran) && $pendaftaran->diarsipkan_pada === null,
                'can_archive' => $user->can('archive', $pendaftaran) && $pendaftaran->diarsipkan_pada === null,
            ],
        ]);
    }

    public function downloadBerkas(Pendaftaran $pendaftaran, BerkasPendaftaran $berkas): StreamedResponse
    {
        $this->authorize('downloadFile', $pendaftaran);

        if ($berkas->pendaftaran_id !== $pendaftaran->id || ! Storage::disk('local')->exists($berkas->lokasi_berkas)) {
            abort(404, 'Berkas persyaratan tidak ditemukan.');
        }

        return Storage::disk('local')->download($berkas->lokasi_berkas, $berkas->nama_asli);
    }

    public function updateStatus(Request $request, Pendaftaran $pendaftaran): RedirectResponse
    {
        $user = $request->user();
        $this->authorize('update', $pendaftaran);

        if ($pendaftaran->diarsipkan_pada !== null) {
            return back()->with('error', 'Data pelamar yang sudah diarsipkan tidak dapat diubah.');
        }

        $validated = $request->validate([
            'status' => ['required', Rule::enum(StatusPendaftaran::class)],
            'catatan' => ['nullable', 'string', 'max:500'],
        ], [
            'status.required' => 'Status pendaftaran wajib dipilih.',
        ]);

        $newStatus = StatusPendaftaran::from($validated['status']);
        $oldStatus = $pendaftaran->status;

        if ($oldStatus->isFinal()) {
            return back()->withErrors([
                'status' => "Status pelamar sudah final ({$oldStatus->label()}) dan tidak dapat diubah lagi.",
            ]);
        }

        if (! $oldStatus->canTransitionTo($newStatus)) {
            $allowedLabels = implode(' atau ', array_map(fn (StatusPendaftaran $s) => $s->label(), $oldStatus->allowedNextStatuses()));

            return back()->withErrors([
                'status' => "Transisi status tidak valid: dari {$oldStatus->label()} hanya dapat maju ke {$allowedLabels}.",
            ]);
        }

        DB::transaction(function () use ($pendaftaran, $oldStatus, $newStatus, $validated, $user): void {
            $pendaftaran->update(['status' => $newStatus]);

            RiwayatStatusPendaftaran::create([
                'pendaftaran_id' => $pendaftaran->id,
                'status_lama' => $oldStatus->value,
                'status_baru' => $newStatus->value,
                'catatan' => $validated['catatan'] ?? null,
                'diubah_oleh' => $user->id,
                'diubah_pada' => now(),
            ]);

            AuditLogService::record(
                $user,
                'pelamar.status_diubah',
                "Pendaftaran #{$pendaftaran->id} ({$pendaftaran->nama_pelamar})",
                "{$oldStatus->label()} → {$newStatus->label()}"
            );
        });

        return back()->with('success', "Status pendaftaran berhasil diperbarui menjadi {$newStatus->label()}.");
    }

    public function convertToPegawai(
        Request $request,
        Pendaftaran $pendaftaran,
        EmployeeMasterWriter $masterWriter
    ): RedirectResponse {
        $user = $request->user();
        $this->authorize('update', $pendaftaran);

        if ($pendaftaran->diarsipkan_pada !== null) {
            return back()->with('error', 'Data pelamar yang diarsipkan tidak dapat dijadikan pegawai.');
        }

        if ($pendaftaran->status !== StatusPendaftaran::DITERIMA) {
            return back()->withErrors([
                'status' => 'Hanya pelamar berstatus Diterima yang dapat dijadikan pegawai.',
            ]);
        }

        if ($pendaftaran->pegawai_id !== null) {
            return back()->withErrors([
                'pegawai_id' => 'Pelamar ini sudah dijadikan pegawai sebelumnya.',
            ]);
        }

        $mode = (string) $request->input('mode', 'tautkan');
        $createdMasterLabel = null;

        if ($mode === 'buat_mdm') {
            $validated = $request->validate([
                'kategori' => ['required', 'string', 'in:guru,karyawan'],
                'role' => ['nullable', 'string', 'in:guru,staf,pustakawan,musyrif,kepala_sekolah,ketua_yayasan'],
                'nik' => ['required', 'string', 'max:32'],
                'nama' => ['required', 'string', 'max:100'],
                'jenis_kelamin' => ['required', 'string', 'in:L,P'],
                'tempat_lahir' => ['nullable', 'string', 'max:100'],
                'tanggal_lahir' => ['required', 'date'],
                'status_kepegawaian' => ['required', 'string', 'in:tetap,kontrak,honorer'],
                'telepon' => ['required', 'string', 'regex:/^(\+62|62|0)[0-9]{8,15}$/'],
                'email' => ['required', 'email', 'max:100'],
                'alamat' => ['nullable', 'string', 'max:500'],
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
                'tanggal_mulai_kerja.required' => 'Tanggal mulai kerja wajib diisi.',
                'password.required' => 'Kata sandi awal akun MDM wajib diisi.',
                'password.min' => 'Kata sandi awal MDM minimal 6 karakter.',
            ]);

            $pendaftaran->loadMissing('jenjang');
            $unitId = $pendaftaran->jenjang->mdm_unit_id ?? $pendaftaran->jenjang_id;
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
                    'pendidikan_terakhir' => $pendaftaran->pendidikan_terakhir,
                    'tanggal_masuk' => $validated['tanggal_mulai_kerja'],
                    'nip' => $validated['nip'] ?? null,
                    'nuptk' => $validated['nuptk'] ?? null,
                    'password' => $validated['password'],
                ]);
            } catch (MdmApiException $exception) {
                return back()
                    ->withInput($request->except('password'))
                    ->withErrors(['mdm' => 'Gagal mengirim data pegawai baru ke Master Data (MDM): '.$exception->getMessage()]);
            }

            $rujukanMasterId = $createdMaster->id;
            $createdMasterLabel = $kategori === 'guru' ? 'Guru (/v1/guru)' : 'Karyawan (/v1/karyawan)';
        } else {
            $validated = $request->validate([
                'rujukan_master_id' => ['required', 'integer', 'min:1', 'unique:pegawai,rujukan_master_id'],
                'status_kepegawaian' => ['required', 'string', 'in:tetap,kontrak,honorer'],
                'tanggal_mulai_kerja' => ['required', 'date'],
            ], [
                'rujukan_master_id.required' => 'ID referensi Master Data pegawai wajib diisi.',
                'rujukan_master_id.unique' => 'ID referensi Master Data tersebut sudah terhubung ke pegawai lain.',
                'status_kepegawaian.required' => 'Status kepegawaian wajib dipilih.',
                'tanggal_mulai_kerja.required' => 'Tanggal mulai kerja wajib diisi.',
            ]);

            $rujukanMasterId = (int) $validated['rujukan_master_id'];
        }

        $pegawai = DB::transaction(function () use ($pendaftaran, $validated, $user, $rujukanMasterId, $createdMasterLabel): Pegawai {
            // FR-10: Pendidikan terakhir dan jenjang terbawa dari data pendaftaran.
            $pegawai = Pegawai::create([
                'rujukan_master_id' => $rujukanMasterId,
                'jenjang_id' => $pendaftaran->jenjang_id,
                'status_kepegawaian' => $validated['status_kepegawaian'],
                'tanggal_mulai_kerja' => $validated['tanggal_mulai_kerja'],
                'pendidikan_terakhir' => $pendaftaran->pendidikan_terakhir,
            ]);

            $pendaftaran->update(['pegawai_id' => $pegawai->id]);

            $catatan = $createdMasterLabel
                ? "Pelamar didaftarkan ke Master Data ({$createdMasterLabel}, MDM #{$pegawai->rujukan_master_id}) dan dijadikan pegawai operasional HRIS (#{$pegawai->id})."
                : "Pelamar dijadikan pegawai operasional HRIS (#{$pegawai->id}, rujukan Master Data #{$pegawai->rujukan_master_id}).";

            RiwayatStatusPendaftaran::create([
                'pendaftaran_id' => $pendaftaran->id,
                'status_lama' => $pendaftaran->status->value,
                'status_baru' => $pendaftaran->status->value,
                'catatan' => $catatan,
                'diubah_oleh' => $user->id,
                'diubah_pada' => now(),
            ]);

            AuditLogService::record(
                $user,
                'pelamar.konversi_pegawai',
                "Pendaftaran #{$pendaftaran->id} → Pegawai #{$pegawai->id}",
                "Rujukan Master Data #{$pegawai->rujukan_master_id}".($createdMasterLabel ? " ({$createdMasterLabel})" : '').", Pendidikan: {$pegawai->pendidikan_terakhir}"
            );

            return $pegawai;
        });

        $successMessage = $createdMasterLabel
            ? "Pelamar {$pendaftaran->nama_pelamar} berhasil didaftarkan ke Master Data ({$createdMasterLabel}, ID #{$pegawai->rujukan_master_id}) dan dijadikan pegawai HRIS pada jenjang {$pendaftaran->jenjang->kode}."
            : "Pelamar {$pendaftaran->nama_pelamar} berhasil dijadikan pegawai pada jenjang {$pendaftaran->jenjang->kode} dengan pendidikan terakhir {$pegawai->pendidikan_terakhir}.";

        return redirect()
            ->route('pegawai.show', $pegawai)
            ->with('success', $successMessage);
    }

    public function archive(Pendaftaran $pendaftaran): RedirectResponse
    {
        $this->authorize('archive', $pendaftaran);

        if ($pendaftaran->diarsipkan_pada === null) {
            $pendaftaran->update(['diarsipkan_pada' => now()]);
            AuditLogService::record(
                request()->user(),
                'pelamar.diarsipkan',
                "Pendaftaran #{$pendaftaran->id} ({$pendaftaran->nama_pelamar})"
            );
        }

        return redirect()
            ->route('pelamar.index')
            ->with('success', "Data pelamar {$pendaftaran->nama_pelamar} telah diarsipkan (tidak dihapus permanen).");
    }
}
