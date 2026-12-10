<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\Jenjang;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class AuthController extends Controller
{
    public function home(): Response
    {
        $ssoConfigured = trim((string) config('services.sso.client_id')) !== ''
            && trim((string) config('services.sso.client_secret')) !== '';

        return Inertia::render('Landing', [
            'ssoEnabled' => $ssoConfigured,
            'ssoBaseUrl' => (string) config('services.sso.base_url'),
            'jenjangList' => Jenjang::query()
                ->where('aktif', true)
                ->orderBy('id')
                ->get(['id', 'kode', 'nama']),
        ]);
    }

    public function showLogin(): Response
    {
        $ssoConfigured = trim((string) config('services.sso.client_id')) !== ''
            && trim((string) config('services.sso.client_secret')) !== '';

        return Inertia::render('Auth/Login', [
            'ssoEnabled' => $ssoConfigured,
            'ssoBaseUrl' => (string) config('services.sso.base_url'),
        ]);
    }

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ], [
            'email.required' => 'Alamat surel wajib diisi.',
            'email.email' => 'Format alamat surel tidak valid.',
            'password.required' => 'Kata sandi wajib diisi.',
        ]);

        $user = User::query()->where('email', $credentials['email'])->first();

        if (! $user || ! $user->password || ! Hash::check($credentials['password'], $user->password)) {
            return back()
                ->withErrors(['email' => 'Surel atau kata sandi tidak sesuai.'])
                ->onlyInput('email');
        }

        if (! $user->aktif) {
            return back()
                ->withErrors(['email' => 'Akun Anda berstatus nonaktif dan tidak dapat masuk.'])
                ->onlyInput('email');
        }

        Auth::login($user, $request->boolean('remember'));
        $request->session()->regenerate();
        $request->session()->forget('auth_via_sso');

        return redirect()->intended(route('dashboard'));
    }

    public function logout(Request $request): HttpResponse
    {
        $viaSso = (bool) $request->session()->get('auth_via_sso', false);

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        $ssoBaseUrl = rtrim((string) config('services.sso.base_url'), '/');
        $clientId = trim((string) config('services.sso.client_id'));

        if ($viaSso && $ssoBaseUrl !== '' && $clientId !== '') {
            $logoutQuery = http_build_query(['client_id' => $clientId]);

            return Inertia::location("{$ssoBaseUrl}/oauth/logout?{$logoutQuery}");
        }

        return redirect()->route('login')->with('success', 'Anda telah keluar dari sistem.');
    }
}
