<?php

namespace App\Http\Controllers\Auth;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Jenjang;
use App\Models\User;
use App\Services\AuditLogService;
use Firebase\JWT\JWK;
use Firebase\JWT\JWT;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use Throwable;

/**
 * Integrasi Single Sign-On (SSO) OpenID Connect 1.0 Yayasan Pendidikan Putra Harapan.
 *
 * Mengacu pada dokumentasi resmi https://sso.putraharapan.my.id/docs:
 * - Authorization Code Flow: GET /oauth/authorize -> GET /auth/callback -> POST /oauth/token
 * - Verifikasi tanda tangan RS256 ID Token melalui /.well-known/jwks.json (mendukung header tanpa kid)
 * - Pemetaan klaim role/roles & unit_id MDM ke 4 peran internal HRIS.
 */
class SsoController extends Controller
{
    public function redirect(Request $request): RedirectResponse
    {
        $clientId = trim((string) config('services.sso.client_id'));
        $clientSecret = trim((string) config('services.sso.client_secret'));
        $baseUrl = rtrim((string) config('services.sso.base_url'), '/');

        if ($clientId === '' || $clientSecret === '' || $baseUrl === '') {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Integrasi SSO belum dikonfigurasi (SSO_CLIENT_ID / SSO_CLIENT_SECRET masih kosong di .env).']);
        }

        $state = Str::random(40);
        $nonce = Str::random(40);
        $request->session()->put([
            'sso_state' => $state,
            'sso_nonce' => $nonce,
        ]);

        $query = http_build_query([
            'response_type' => 'code',
            'client_id' => $clientId,
            'redirect_uri' => $this->resolveRedirectUri(),
            'scope' => (string) config('services.sso.scope', 'openid profile email mdm'),
            'state' => $state,
            'nonce' => $nonce,
        ]);

        return redirect()->away("{$baseUrl}/oauth/authorize?{$query}");
    }

    public function callback(Request $request): RedirectResponse
    {
        if ($request->filled('error')) {
            $desc = (string) ($request->input('error_description') ?: $request->input('error'));

            return redirect()
                ->route('login')
                ->withErrors(['sso' => "Login SSO dibatalkan atau ditolak: {$desc}"]);
        }

        $expectedState = (string) $request->session()->pull('sso_state', '');
        $incomingState = (string) $request->input('state', '');
        if ($expectedState === '' || ! hash_equals($expectedState, $incomingState)) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Sesi autentikasi SSO tidak cocok (state mismatch). Silakan coba masuk kembali.']);
        }

        $code = trim((string) $request->input('code', ''));
        if ($code === '') {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Kode otorisasi SSO tidak ditemukan pada callback.']);
        }

        $expectedNonce = (string) $request->session()->pull('sso_nonce', '');
        $internalUrl = rtrim((string) config('services.sso.internal_url'), '/');
        $clientId = trim((string) config('services.sso.client_id'));
        $clientSecret = trim((string) config('services.sso.client_secret'));
        $timeout = (int) config('services.sso.timeout', 15);

        try {
            $tokenResponse = Http::asForm()
                ->acceptJson()
                ->timeout($timeout)
                ->post("{$internalUrl}/oauth/token", [
                    'grant_type' => 'authorization_code',
                    'client_id' => $clientId,
                    'client_secret' => $clientSecret,
                    'redirect_uri' => $this->resolveRedirectUri(),
                    'code' => $code,
                ]);
        } catch (Throwable $exception) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Gagal menghubungi server SSO: '.$exception->getMessage()]);
        }

        if (! $tokenResponse->successful()) {
            $msg = (string) ($tokenResponse->json('error_description') ?? $tokenResponse->json('message') ?? 'Penukaran token SSO gagal.');

            return redirect()
                ->route('login')
                ->withErrors(['sso' => "Otorisasi SSO gagal ({$tokenResponse->status()}): {$msg}"]);
        }

        $idToken = (string) ($tokenResponse->json('id_token') ?? '');
        $accessToken = (string) ($tokenResponse->json('access_token') ?? '');

        if ($idToken === '') {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Respons SSO tidak menyertakan id_token yang valid.']);
        }

        try {
            $claims = $this->verifyIdToken($idToken, $expectedNonce);
        } catch (Throwable $exception) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Verifikasi token SSO gagal: '.$exception->getMessage()]);
        }

        // Lengkapi klaim dari /oauth/userinfo bila role/email belum muncul di id_token
        if ($accessToken !== '' && (! isset($claims['role']) || ! isset($claims['email']))) {
            try {
                $userInfoResponse = Http::withToken($accessToken)
                    ->acceptJson()
                    ->timeout($timeout)
                    ->get("{$internalUrl}/oauth/userinfo");

                if ($userInfoResponse->successful() && is_array($userInfoResponse->json())) {
                    $claims = array_merge($userInfoResponse->json(), $claims);
                }
            } catch (Throwable) {
                // Tetap lanjut memakai klaim terverifikasi dari id_token.
            }
        }

        if (array_key_exists('is_aktif', $claims) && $claims['is_aktif'] === false) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Akun SSO Anda berstatus nonaktif di Master Data sehingga tidak dapat masuk.']);
        }

        $sub = trim((string) ($claims['sub'] ?? ''));
        if ($sub === '') {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Klaim sub tidak ditemukan pada identitas SSO.']);
        }

        $email = isset($claims['email']) && trim((string) $claims['email']) !== ''
            ? strtolower(trim((string) $claims['email']))
            : "{$sub}@sso.putraharapan.local";
        $name = trim((string) ($claims['name'] ?? $claims['nickname'] ?? 'Pengguna SSO'));

        $existingUser = User::query()
            ->where('sso_sub', $sub)
            ->orWhere('email', $email)
            ->first();

        if ($existingUser !== null && ! $existingUser->aktif) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Akun HRIS Anda berstatus nonaktif. Hubungi Admin HRIS.']);
        }

        [$resolvedRole, $resolvedJenjangId] = $this->resolveHrisRoleAndJenjang($claims, $existingUser);

        if ($resolvedRole === null) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Akun SSO Anda belum memiliki peran internal HRIS (Admin / Pimpinan Yayasan / SDM Yayasan / SDM per Jenjang). Hubungi Admin HRIS untuk penetapan akses.']);
        }

        if ($resolvedRole === UserRole::KEPALA_SEKOLAH && $resolvedJenjangId === null) {
            return redirect()
                ->route('login')
                ->withErrors(['sso' => 'Akun SDM / Kepsek per Jenjang Anda belum terhubung dengan unit/jenjang yang valid di HRIS. Hubungi Admin HRIS.']);
        }

        if ($existingUser !== null) {
            $existingUser->update([
                'sso_sub' => $sub,
                'name' => $name,
                'email' => $email,
                'peran' => $resolvedRole,
                'jenjang_id' => $resolvedRole === UserRole::KEPALA_SEKOLAH ? $resolvedJenjangId : null,
            ]);
            $user = $existingUser->fresh();
        } else {
            $user = User::create([
                'sso_sub' => $sub,
                'name' => $name,
                'email' => $email,
                'password' => null,
                'peran' => $resolvedRole,
                'jenjang_id' => $resolvedRole === UserRole::KEPALA_SEKOLAH ? $resolvedJenjangId : null,
                'aktif' => true,
            ]);
        }

        Auth::login($user, true);
        $request->session()->regenerate();
        $request->session()->put('auth_via_sso', true);

        AuditLogService::record(
            $user,
            'sso.login',
            "Pengguna #{$user->id} ({$user->email})",
            "Login via SSO Putra Harapan (sub: {$sub}, peran: {$resolvedRole->label()})"
        );

        return redirect()->intended(route('dashboard'));
    }

    /**
     * Memverifikasi tanda tangan RS256 ID Token menggunakan JWKS portal SSO serta klaim iss, aud, exp, dan nonce.
     *
     * @return array<string, mixed>
     */
    private function verifyIdToken(string $idToken, string $expectedNonce): array
    {
        $parts = explode('.', $idToken);
        if (count($parts) !== 3) {
            throw new \RuntimeException('Format JWT id_token tidak valid.');
        }

        $headerJson = base64_decode(strtr($parts[0], '-_', '+/'), true);
        $header = is_string($headerJson) ? json_decode($headerJson, true) : null;
        if (! is_array($header)) {
            throw new \RuntimeException('Header JWT id_token tidak valid.');
        }

        if (($header['alg'] ?? '') !== 'RS256') {
            throw new \RuntimeException('Algoritma tanda tangan id_token harus RS256.');
        }

        $decoded = null;
        try {
            $decoded = $this->decodeWithJwks($idToken, $header, forceRefresh: false);
        } catch (Throwable) {
            // Muat ulang JWKS sekali jika kunci publik portal baru saja dirotasi.
            $decoded = $this->decodeWithJwks($idToken, $header, forceRefresh: true);
        }

        $claims = json_decode(json_encode($decoded, JSON_THROW_ON_ERROR), true, 512, JSON_THROW_ON_ERROR);

        $expectedIssuer = rtrim((string) config('services.sso.base_url'), '/');
        $actualIssuer = rtrim((string) ($claims['iss'] ?? ''), '/');
        if ($actualIssuer !== $expectedIssuer) {
            throw new \RuntimeException("Issuer id_token tidak cocok ({$actualIssuer}).");
        }

        $clientId = trim((string) config('services.sso.client_id'));
        $aud = $claims['aud'] ?? null;
        $audValid = is_string($aud)
            ? $aud === $clientId
            : (is_array($aud) && in_array($clientId, $aud, true));
        if (! $audValid) {
            throw new \RuntimeException('Audience (aud) id_token tidak sesuai dengan Client ID HRIS.');
        }

        if ($expectedNonce !== '' && (! isset($claims['nonce']) || ! hash_equals($expectedNonce, (string) $claims['nonce']))) {
            throw new \RuntimeException('Nonce id_token tidak cocok.');
        }

        return $claims;
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private function decodeWithJwks(string $idToken, array $header, bool $forceRefresh): object
    {
        $internalUrl = rtrim((string) config('services.sso.internal_url'), '/');
        $cacheKey = 'sso:jwks:'.md5($internalUrl);

        if ($forceRefresh) {
            Cache::forget($cacheKey);
        }

        /** @var array<string, mixed> $jwks */
        $jwks = Cache::remember($cacheKey, 3600, function () use ($internalUrl): array {
            $response = Http::acceptJson()
                ->timeout((int) config('services.sso.timeout', 15))
                ->get("{$internalUrl}/.well-known/jwks.json");

            if (! $response->successful() || ! is_array($response->json('keys'))) {
                throw new \RuntimeException('Gagal mengambil kunci publik JWKS dari portal SSO.');
            }

            return $response->json();
        });

        $keys = JWK::parseKeySet($jwks, 'RS256');
        if ($keys === []) {
            throw new \RuntimeException('Daftar kunci publik JWKS kosong.');
        }

        // Sesuai dokumentasi SSO Putra Harapan: id_token saat ini dapat tidak menyertakan header kid,
        // sehingga jika kid kosong gunakan kunci pertama pada JWKS.
        $kid = isset($header['kid']) && is_string($header['kid']) && $header['kid'] !== '' ? $header['kid'] : null;
        $key = ($kid !== null && isset($keys[$kid])) ? $keys[$kid] : reset($keys);

        return JWT::decode($idToken, $key);
    }

    /**
     * Memetakan klaim role/roles dan unit_id dari SSO/MDM ke peran internal HRIS.
     *
     * @param  array<string, mixed>  $claims
     * @return array{0: UserRole|null, 1: int|null}
     */
    private function resolveHrisRoleAndJenjang(array $claims, ?User $existingUser): array
    {
        $rawRoles = [];
        if (isset($claims['role']) && is_string($claims['role']) && trim($claims['role']) !== '') {
            $rawRoles[] = strtolower(trim($claims['role']));
        }
        if (isset($claims['roles']) && is_array($claims['roles'])) {
            foreach ($claims['roles'] as $r) {
                if (is_string($r) && trim($r) !== '') {
                    $rawRoles[] = strtolower(trim($r));
                }
            }
        }
        $rawRoles = array_values(array_unique($rawRoles));

        // Prioritas tertinggi: superadmin / admin SSO (Administrator Yayasan) -> Admin HRIS (otoritas penuh)
        if (array_intersect($rawRoles, ['superadmin', 'admin']) !== []) {
            return [UserRole::ADMIN, null];
        }

        // Jika akun sudah ditetapkan peran internalnya secara eksplisit oleh Admin di HRIS, pertahankan perannya
        if ($existingUser !== null && $existingUser->peran !== null) {
            return [$existingUser->peran, $existingUser->jenjang_id];
        }

        if (array_intersect($rawRoles, ['ketua_yayasan', 'pimpinan_yayasan']) !== []) {
            return [UserRole::PIMPINAN_YAYASAN, null];
        }

        if (array_intersect($rawRoles, ['ketua_sdm', 'sdm_yayasan', 'sdm', 'hrd']) !== []) {
            return [UserRole::KETUA_SDM, null];
        }

        if (in_array('kepala_sekolah', $rawRoles, true)) {
            $unitId = isset($claims['unit_id']) && is_numeric($claims['unit_id']) ? (int) $claims['unit_id'] : null;
            $jenjangId = $unitId !== null
                ? Jenjang::query()->where('mdm_unit_id', $unitId)->value('id')
                : null;

            return [UserRole::KEPALA_SEKOLAH, $jenjangId ? (int) $jenjangId : null];
        }

        return [null, null];
    }

    private function resolveRedirectUri(): string
    {
        $configured = trim((string) config('services.sso.redirect_uri'));

        return $configured !== '' ? $configured : route('sso.callback');
    }
}
