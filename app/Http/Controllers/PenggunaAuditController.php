<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\Jenjang;
use App\Models\User;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Modul Pengguna dan Audit Log (FR-04, FR-05 & PRD 10.1).
 *
 * Akses Matriks 4.2: Hanya Ketua SDM dan Pimpinan Yayasan (Kepala Sekolah ditolak 403).
 * Hanya mengelola 3 peran internal; guru dan pegawai aktif bukan pengguna sistem.
 */
class PenggunaAuditController extends Controller
{
    public function index(Request $request): Response
    {
        $searchLog = trim((string) $request->string('q_log'));
        $aksiFilter = trim((string) $request->string('aksi'));

        $users = User::query()
            ->with('jenjang')
            ->orderBy('peran')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'peran' => $u->peran?->value,
                'peran_label' => $u->peran?->label(),
                'jenjang_id' => $u->jenjang_id,
                'jenjang_kode' => $u->jenjang?->kode,
                'jenjang_nama' => $u->jenjang?->nama,
                'aktif' => $u->aktif,
            ])
            ->values();

        $logQuery = AuditLog::query()
            ->with('pengguna')
            ->orderByDesc('waktu')
            ->orderByDesc('id');

        if ($aksiFilter !== '') {
            $logQuery->where('aksi', $aksiFilter);
        }

        if ($searchLog !== '') {
            $logQuery->where(function ($sub) use ($searchLog) {
                $sub->where('aksi', 'like', "%{$searchLog}%")
                    ->orWhere('objek', 'like', "%{$searchLog}%")
                    ->orWhere('detail', 'like', "%{$searchLog}%");
            });
        }

        $auditLogs = $logQuery->limit(150)->get()->map(fn (AuditLog $log) => [
            'id' => $log->id,
            'pelaku' => $log->pengguna?->name ?? 'Sistem / Publik',
            'pelaku_peran' => $log->pengguna?->peran?->label() ?? '—',
            'aksi' => $log->aksi,
            'objek' => $log->objek,
            'detail' => $log->detail,
            'waktu' => $log->waktu?->format('Y-m-d H:i:s'),
        ])->values();

        $aksiOptions = AuditLog::query()
            ->select('aksi')
            ->distinct()
            ->orderBy('aksi')
            ->pluck('aksi')
            ->values();

        return Inertia::render('PenggunaAudit/Index', [
            'users' => $users,
            'auditLogs' => $auditLogs,
            'aksiOptions' => $aksiOptions,
            'jenjangList' => Jenjang::query()->where('aktif', true)->orderBy('id')->get(['id', 'kode', 'nama']),
            'roleOptions' => array_map(
                fn (UserRole $r) => ['value' => $r->value, 'label' => $r->label()],
                UserRole::cases()
            ),
            'filters' => [
                'q_log' => $searchLog,
                'aksi' => $aksiFilter,
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'peran' => ['required', Rule::enum(UserRole::class)],
            'jenjang_id' => [
                'nullable',
                'integer',
                'exists:jenjang,id',
                Rule::requiredIf(fn () => $request->input('peran') === UserRole::KEPALA_SEKOLAH->value),
            ],
            'aktif' => ['nullable', 'boolean'],
        ], [
            'name.required' => 'Nama pengguna wajib diisi.',
            'email.unique' => 'Alamat surel tersebut sudah terdaftar.',
            'password.min' => 'Kata sandi minimal 8 karakter.',
            'jenjang_id.required' => 'SDM / Kepsek per Jenjang wajib ditetapkan pada satu jenjang.',
        ]);

        $peran = UserRole::from($validated['peran']);
        $jenjangId = $peran === UserRole::KEPALA_SEKOLAH ? (int) $validated['jenjang_id'] : null;

        $newUser = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'peran' => $peran,
            'jenjang_id' => $jenjangId,
            'aktif' => (bool) ($validated['aktif'] ?? true),
        ]);

        AuditLogService::record(
            $request->user(),
            'akun.dibuat',
            "Pengguna #{$newUser->id} ({$newUser->email})",
            "Peran: {$peran->label()}"
        );

        return back()->with('success', "Akun {$newUser->name} ({$peran->label()}) berhasil dibuat.");
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:150', Rule::unique('users', 'email')->ignore($user->id)],
            'password' => ['nullable', 'string', 'min:8'],
            'peran' => ['required', Rule::enum(UserRole::class)],
            'jenjang_id' => [
                'nullable',
                'integer',
                'exists:jenjang,id',
                Rule::requiredIf(fn () => $request->input('peran') === UserRole::KEPALA_SEKOLAH->value),
            ],
            'aktif' => ['required', 'boolean'],
        ], [
            'jenjang_id.required' => 'SDM / Kepsek per Jenjang wajib ditetapkan pada satu jenjang.',
        ]);

        if ($user->id === $request->user()->id && ! $validated['aktif']) {
            return back()->withErrors([
                'aktif' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
            ]);
        }

        $peran = UserRole::from($validated['peran']);
        $jenjangId = $peran === UserRole::KEPALA_SEKOLAH ? (int) $validated['jenjang_id'] : null;

        $updateData = [
            'name' => $validated['name'],
            'email' => $validated['email'],
            'peran' => $peran,
            'jenjang_id' => $jenjangId,
            'aktif' => (bool) $validated['aktif'],
        ];

        if (! empty($validated['password'])) {
            $updateData['password'] = Hash::make($validated['password']);
        }

        $user->update($updateData);

        AuditLogService::record(
            $request->user(),
            'akun.diubah',
            "Pengguna #{$user->id} ({$user->email})",
            "Peran: {$peran->label()}, Aktif: ".($user->aktif ? 'Ya' : 'Tidak')
        );

        return back()->with('success', "Data akun {$user->name} berhasil diperbarui.");
    }

    public function toggleStatus(Request $request, User $user): RedirectResponse
    {
        if ($user->id === $request->user()->id && $user->aktif) {
            return back()->withErrors([
                'aktif' => 'Anda tidak dapat menonaktifkan akun Anda sendiri.',
            ]);
        }

        $user->update(['aktif' => ! $user->aktif]);

        AuditLogService::record(
            $request->user(),
            'akun.status_diubah',
            "Pengguna #{$user->id} ({$user->email})",
            'Status akun diubah menjadi '.($user->aktif ? 'Aktif' : 'Nonaktif')
        );

        return back()->with('success', "Status akun {$user->name} diubah menjadi ".($user->aktif ? 'Aktif' : 'Nonaktif').'.');
    }
}
