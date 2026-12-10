<?php

namespace Tests\Feature;

use App\Enums\UserRole;
use App\Models\AuditLog;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Firebase\JWT\JWT;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class SsoAuthenticationTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
        Cache::flush();

        config()->set('services.sso', [
            'base_url' => 'https://sso.putraharapan.my.id',
            'internal_url' => 'https://sso.putraharapan.my.id',
            'client_id' => 'hris-client-test',
            'client_secret' => 'hris-secret-test',
            'redirect_uri' => 'https://hris.putraharapan.my.id/auth/callback',
            'scope' => 'openid profile email mdm',
            'timeout' => 10,
        ]);
    }

    /**
     * Membuat pasangan kunci RSA-2048 lokal + format JWKS untuk pengujian RS256 tanpa menyentuh server SSO asli.
     *
     * @return array{private_key: string, jwks: array<string, mixed>}
     */
    private function generateTestRsaKeypair(): array
    {
        $configArgs = [
            'private_key_bits' => 2048,
            'private_key_type' => OPENSSL_KEYTYPE_RSA,
        ];

        foreach ([
            dirname(PHP_BINARY).'/extras/ssl/openssl.cnf',
            'C:/xampp/php/extras/ssl/openssl.cnf',
            'C:/xampp/apache/conf/openssl.cnf',
        ] as $candidate) {
            if (is_file($candidate)) {
                $configArgs['config'] = $candidate;
                break;
            }
        }

        $resource = openssl_pkey_new($configArgs);
        $this->assertNotFalse($resource);

        openssl_pkey_export($resource, $privateKeyPem, null, $configArgs);
        $details = openssl_pkey_get_details($resource);
        $this->assertIsArray($details);

        $n = rtrim(strtr(base64_encode($details['rsa']['n']), '+/', '-_'), '=');
        $e = rtrim(strtr(base64_encode($details['rsa']['e']), '+/', '-_'), '=');

        return [
            'private_key' => $privateKeyPem,
            'jwks' => [
                'keys' => [
                    [
                        'kty' => 'RSA',
                        'alg' => 'RS256',
                        'use' => 'sig',
                        'kid' => 'test-key-1',
                        'n' => $n,
                        'e' => $e,
                    ],
                ],
            ],
        ];
    }

    public function test_sso_redirect_builds_valid_oidc_authorize_url(): void
    {
        $response = $this->get('/auth/redirect');

        $response->assertRedirect();
        $location = (string) $response->headers->get('Location');

        $this->assertStringStartsWith('https://sso.putraharapan.my.id/oauth/authorize?', $location);
        $this->assertStringContainsString('response_type=code', $location);
        $this->assertStringContainsString('client_id=hris-client-test', $location);
        $this->assertStringContainsString(urlencode('https://hris.putraharapan.my.id/auth/callback'), $location);
        $this->assertStringContainsString('scope=openid+profile+email+mdm', $location);
        $this->assertNotEmpty(session('sso_state'));
        $this->assertNotEmpty(session('sso_nonce'));
    }

    public function test_sso_callback_maps_superadmin_administrator_yayasan_to_hris_admin_even_without_kid_header(): void
    {
        $keys = $this->generateTestRsaKeypair();
        $state = 'state-valid-123';
        $nonce = 'nonce-valid-456';

        // Sengaja tanpa header kid — mengacu pada catatan JWKS di dokumentasi SSO Putra Harapan
        $idToken = JWT::encode([
            'iss' => 'https://sso.putraharapan.my.id',
            'sub' => '1',
            'aud' => 'hris-client-test',
            'iat' => time(),
            'exp' => time() + 600,
            'nonce' => $nonce,
            'name' => 'Administrator Yayasan',
            'email' => 'superadmin@putraharapan.my.id',
            'role' => 'superadmin',
            'is_aktif' => true,
        ], $keys['private_key'], 'RS256');

        Http::fake([
            'https://sso.putraharapan.my.id/oauth/token' => Http::response([
                'token_type' => 'Bearer',
                'expires_in' => 900,
                'access_token' => 'fake-access-token',
                'id_token' => $idToken,
            ], 200),
            'https://sso.putraharapan.my.id/.well-known/jwks.json' => Http::response($keys['jwks'], 200),
        ]);

        $response = $this->withSession([
            'sso_state' => $state,
            'sso_nonce' => $nonce,
        ])->get("/auth/callback?code=auth-code-xyz&state={$state}");

        $response->assertRedirect('/dashboard');
        $this->assertAuthenticated();

        $user = User::query()->where('sso_sub', '1')->firstOrFail();
        $this->assertSame('Administrator Yayasan', $user->name);
        $this->assertSame('superadmin@putraharapan.my.id', $user->email);
        $this->assertSame(UserRole::ADMIN, $user->peran);
        $this->assertNull($user->jenjang_id);
        $this->assertNull($user->password);
        $this->assertTrue(AuditLog::query()->where('aksi', 'sso.login')->where('pengguna_id', $user->id)->exists());

        // Pastikan langsung bisa mengakses Pengguna & Audit Log (otoritas penuh Admin)
        $this->get('/pengguna-audit')->assertOk();

        // Logout dari sesi SSO mengarahkan ke /oauth/logout portal SSO
        $logout = $this->post('/logout');
        $logout->assertRedirect('https://sso.putraharapan.my.id/oauth/logout?client_id=hris-client-test');
        $this->assertGuest();
    }

    public function test_sso_callback_rejects_state_mismatch_and_unauthorized_non_hris_role(): void
    {
        // 1. State tidak cocok ditolak
        $this->withSession(['sso_state' => 'state-asli'])
            ->get('/auth/callback?code=abc&state=state-palsu')
            ->assertRedirect('/login')
            ->assertSessionHasErrors('sso');
        $this->assertGuest();

        // 2. Akun SSO guru biasa (tanpa peran HRIS) ditolak masuk
        $keys = $this->generateTestRsaKeypair();
        $state = 'state-guru-123';
        $nonce = 'nonce-guru-456';

        $idToken = JWT::encode([
            'iss' => 'https://sso.putraharapan.my.id',
            'sub' => '99',
            'aud' => 'hris-client-test',
            'iat' => time(),
            'exp' => time() + 600,
            'nonce' => $nonce,
            'name' => 'Guru Biasa',
            'email' => 'guru.biasa@putraharapan.my.id',
            'role' => 'guru',
            'is_aktif' => true,
        ], $keys['private_key'], 'RS256');

        Http::fake([
            'https://sso.putraharapan.my.id/oauth/token' => Http::response([
                'access_token' => 'fake-access-token',
                'id_token' => $idToken,
            ], 200),
            'https://sso.putraharapan.my.id/.well-known/jwks.json' => Http::response($keys['jwks'], 200),
        ]);

        $this->withSession([
            'sso_state' => $state,
            'sso_nonce' => $nonce,
        ])->get("/auth/callback?code=code-guru&state={$state}")
            ->assertRedirect('/login')
            ->assertSessionHasErrors('sso');
        $this->assertGuest();
    }
}
