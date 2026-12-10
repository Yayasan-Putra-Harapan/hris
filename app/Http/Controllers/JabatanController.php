<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Jenjang;
use App\Models\Pegawai;
use App\Models\RiwayatJabatan;
use App\Services\AuditLogService;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Pengelolaan daftar jabatan struktural sekolah (Wakil Kepala Sekolah, Kurikulum,
 * Kesiswaan, Kepala Sekolah, Koordinator, dll.) pada database HRIS.
 */
class JabatanController extends Controller
{
    public function index(Request $request, EmployeeReferenceReader $referenceReader): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Pegawai::class);

        $search = trim((string) $request->string('q'));
        $jenjangFilter = $request->integer('jenjang_id') ?: null;

        $jabatanQuery = Jabatan::query()
            ->with('jenjang')
            ->orderBy('jenjang_id')
            ->orderByDesc('is_kepala_sekolah')
            ->orderBy('nama');

        if (! $user->hasAllJenjangAccess()) {
            $jabatanQuery->where('jenjang_id', $user->jenjang_id);
        } elseif ($jenjangFilter) {
            $jabatanQuery->where('jenjang_id', $jenjangFilter);
        }

        if ($search !== '') {
            $jabatanQuery->where('nama', 'like', "%{$search}%");
        }

        $jabatanRecords = $jabatanQuery->get();

        // Cari pemegang aktif untuk setiap jabatan struktural dari riwayat_jabatan
        $today = now()->startOfDay();
        $activeRiwayat = RiwayatJabatan::query()
            ->aktif()
            ->whereNotNull('jabatan_baru_id')
            ->whereDate('tanggal_efektif', '<=', $today)
            ->where(function ($q) use ($today): void {
                $q->whereNull('tanggal_selesai')
                    ->orWhereDate('tanggal_selesai', '>=', $today);
            })
            ->whereHas('pegawai', fn ($q) => $q->forUser($user)->aktif()->whereDoesntHave('pengakhiranKerja'))
            ->with(['pegawai.jenjang'])
            ->orderByDesc('tanggal_efektif')
            ->orderByDesc('id')
            ->get();

        $masterNameMap = [];
        $mdmError = null;
        if ($activeRiwayat->isNotEmpty()) {
            try {
                $employees = $user->hasAllJenjangAccess()
                    ? $referenceReader->allEmployees()
                    : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());
                foreach ($employees as $emp) {
                    $masterNameMap[$emp->id] = $emp->nama;
                }
            } catch (MdmApiException $exception) {
                $mdmError = $exception->getMessage();
            }
        }

        /** @var array<int, list<array{pegawai_id: int, nama: string, tanggal_efektif: string|null}>> $holdersByJabatan */
        $holdersByJabatan = [];
        foreach ($activeRiwayat as $rj) {
            $jid = (int) $rj->jabatan_baru_id;
            $p = $rj->pegawai;
            $holdersByJabatan[$jid] ??= [];

            // Hindari duplikasi pegawai yang sama di satu jabatan
            $alreadyListed = collect($holdersByJabatan[$jid])->contains('pegawai_id', $p->id);
            if (! $alreadyListed) {
                $holdersByJabatan[$jid][] = [
                    'pegawai_id' => $p->id,
                    'nama' => $masterNameMap[$p->rujukan_master_id] ?? "Pegawai Rujukan #{$p->rujukan_master_id}",
                    'tanggal_efektif' => $rj->tanggal_efektif?->format('Y-m-d'),
                ];
            }
        }

        $items = $jabatanRecords->map(fn (Jabatan $j) => [
            'id' => $j->id,
            'jenjang_id' => $j->jenjang_id,
            'jenjang_kode' => $j->jenjang->kode,
            'jenjang_nama' => $j->jenjang->nama,
            'nama' => $j->nama,
            'is_kepala_sekolah' => $j->is_kepala_sekolah,
            'aktif' => $j->aktif,
            'pemegang_aktif' => $holdersByJabatan[$j->id] ?? [],
        ])->values()->all();

        $canManage = $user->aktif && $user->hasAllJenjangAccess();

        return Inertia::render('Jabatan/Index', [
            'items' => $items,
            'jenjangList' => $user->hasAllJenjangAccess()
                ? Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama'])
                : Jenjang::query()->where('id', $user->jenjang_id)->get(['id', 'kode', 'nama']),
            'filters' => [
                'q' => $search,
                'jenjang_id' => $jenjangFilter,
            ],
            'mdmError' => $mdmError,
            'abilities' => [
                'can_manage' => $canManage,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user->aktif || ! $user->hasAllJenjangAccess()) {
            abort(403, 'Hanya Ketua SDM atau Pimpinan Yayasan yang dapat mengelola daftar jabatan struktural.');
        }

        $validated = $request->validate([
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'nama' => [
                'required',
                'string',
                'max:120',
                Rule::unique('jabatan', 'nama')->where('jenjang_id', $request->integer('jenjang_id')),
            ],
            'is_kepala_sekolah' => ['nullable', 'boolean'],
            'aktif' => ['nullable', 'boolean'],
        ], [
            'jenjang_id.required' => 'Jenjang wajib dipilih.',
            'nama.required' => 'Nama jabatan struktural wajib diisi.',
            'nama.unique' => 'Jabatan dengan nama tersebut sudah ada pada jenjang ini.',
        ]);

        $jabatan = Jabatan::create([
            'jenjang_id' => (int) $validated['jenjang_id'],
            'nama' => trim($validated['nama']),
            'is_kepala_sekolah' => (bool) ($validated['is_kepala_sekolah'] ?? false),
            'aktif' => array_key_exists('aktif', $validated) ? (bool) $validated['aktif'] : true,
        ]);

        $jabatan->load('jenjang');

        AuditLogService::record(
            $user,
            'jabatan.dibuat',
            "[{$jabatan->jenjang->kode}] {$jabatan->nama}",
            $jabatan->is_kepala_sekolah ? 'Kategori: Kepala Sekolah' : 'Kategori: Struktural'
        );

        return back()->with('success', "Jabatan \"{$jabatan->nama}\" ({$jabatan->jenjang->kode}) berhasil ditambahkan.");
    }

    public function update(Request $request, Jabatan $jabatan): RedirectResponse
    {
        $user = $request->user();
        if (! $user->aktif || ! $user->hasAllJenjangAccess()) {
            abort(403, 'Hanya Ketua SDM atau Pimpinan Yayasan yang dapat mengelola daftar jabatan struktural.');
        }

        $validated = $request->validate([
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'nama' => [
                'required',
                'string',
                'max:120',
                Rule::unique('jabatan', 'nama')
                    ->where('jenjang_id', $request->integer('jenjang_id'))
                    ->ignore($jabatan->id),
            ],
            'is_kepala_sekolah' => ['nullable', 'boolean'],
            'aktif' => ['nullable', 'boolean'],
        ], [
            'nama.required' => 'Nama jabatan struktural wajib diisi.',
            'nama.unique' => 'Jabatan dengan nama tersebut sudah ada pada jenjang ini.',
        ]);

        $jabatan->update([
            'jenjang_id' => (int) $validated['jenjang_id'],
            'nama' => trim($validated['nama']),
            'is_kepala_sekolah' => (bool) ($validated['is_kepala_sekolah'] ?? false),
            'aktif' => array_key_exists('aktif', $validated) ? (bool) $validated['aktif'] : $jabatan->aktif,
        ]);

        $jabatan->load('jenjang');

        AuditLogService::record(
            $user,
            'jabatan.diubah',
            "[{$jabatan->jenjang->kode}] {$jabatan->nama}",
            'Status: '.($jabatan->aktif ? 'Aktif' : 'Nonaktif')
        );

        return back()->with('success', "Jabatan \"{$jabatan->nama}\" berhasil diperbarui.");
    }
}
