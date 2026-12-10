<?php

namespace App\Http\Middleware;

use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * @var string
     */
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user()?->loadMissing('jenjang');

        return [
            ...parent::share($request),
            'app' => [
                'name' => config('app.name'),
                'cycle' => 'Siklus 4 — Penyempurnaan',
            ],
            'mdm' => [
                'driver' => config('mdm.driver'),
            ],
            'auth' => [
                'user' => $user ? [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'peran' => $user->peran?->value,
                    'peran_label' => $user->peran?->label(),
                    'jenjang_id' => $user->jenjang_id,
                    'jenjang_kode' => $user->jenjang?->kode,
                    'jenjang_nama' => $user->jenjang?->nama,
                    'can_archive' => $user->canArchive(),
                    'has_all_jenjang_access' => $user->hasAllJenjangAccess(),
                    'can_run_saw' => $user->canRunSaw(),
                    'can_approve_saw' => $user->canApproveSaw(),
                    'can_manage_users' => $user->canManageUsersAndAudit(),
                ] : null,
            ],
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
            ],
        ];
    }
}
