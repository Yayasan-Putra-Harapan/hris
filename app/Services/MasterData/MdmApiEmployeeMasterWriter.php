<?php

namespace App\Services\MasterData;

use App\Services\MasterData\Contracts\EmployeeMasterWriter;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * Implementasi REST API MDM untuk membuat data Guru (POST /v1/guru)
 * atau Karyawan (POST /v1/karyawan) mengacu pada OpenAPI 3.1.0 KaryawanRequest.
 */
class MdmApiEmployeeMasterWriter implements EmployeeMasterWriter
{
    public function __construct(
        private readonly string $baseUrl,
        private readonly string $token,
        private readonly int $timeout = 15,
    ) {}

    public function driverName(): string
    {
        return 'api';
    }

    public function createEmployee(array $payload): EmployeeReferenceData
    {
        if (trim($this->token) === '') {
            throw new MdmApiException('MDM_API_TOKEN belum dikonfigurasi pada environment.', 401);
        }

        $isGuru = $payload['kategori'] === 'guru';
        $endpoint = $isGuru ? '/v1/guru' : '/v1/karyawan';
        $role = $isGuru ? 'guru' : (string) $payload['role'];

        $body = [
            'nip' => isset($payload['nip']) && trim((string) $payload['nip']) !== '' ? trim((string) $payload['nip']) : null,
            'nuptk' => isset($payload['nuptk']) && trim((string) $payload['nuptk']) !== '' ? trim((string) $payload['nuptk']) : null,
            'nik' => trim((string) $payload['nik']),
            'nama' => trim((string) $payload['nama']),
            'jenis_kelamin' => (string) $payload['jenis_kelamin'],
            'tempat_lahir' => isset($payload['tempat_lahir']) && trim((string) $payload['tempat_lahir']) !== '' ? trim((string) $payload['tempat_lahir']) : null,
            'tanggal_lahir' => (string) $payload['tanggal_lahir'],
            'unit_id' => (int) $payload['unit_id'],
            'role' => $role,
            'roles' => [$role],
            'status_kepegawaian' => (string) $payload['status_kepegawaian'],
            'telepon' => trim((string) $payload['telepon']),
            'email' => trim((string) $payload['email']),
            'alamat' => isset($payload['alamat']) && trim((string) $payload['alamat']) !== '' ? trim((string) $payload['alamat']) : null,
            'pendidikan_terakhir' => isset($payload['pendidikan_terakhir']) && trim((string) $payload['pendidikan_terakhir']) !== '' ? trim((string) $payload['pendidikan_terakhir']) : null,
            'tanggal_masuk' => (string) $payload['tanggal_masuk'],
            'is_aktif' => true,
            'password' => (string) $payload['password'],
        ];

        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withToken($this->token)
                ->acceptJson()
                ->asJson()
                ->timeout($this->timeout)
                ->post($endpoint, $body);
        } catch (ConnectionException $exception) {
            throw new MdmApiException(
                "Gagal terhubung ke layanan Master Data (POST {$endpoint}): {$exception->getMessage()}",
                null,
                $exception
            );
        }

        $this->ensureSuccessful($response, "POST {$endpoint}");
        MdmApiEmployeeReferenceReader::clearCache();

        $data = $response->json('data');
        if (! is_array($data) || ! isset($data['id'])) {
            throw new MdmApiException("Format response MDM tidak valid pada POST {$endpoint}.", $response->status());
        }

        return EmployeeReferenceData::fromApiArray($data, $isGuru ? 'guru' : 'karyawan');
    }

    public function updateEmployee(int $masterId, array $payload): EmployeeReferenceData
    {
        if (trim($this->token) === '') {
            throw new MdmApiException('MDM_API_TOKEN belum dikonfigurasi pada environment.', 401);
        }

        $kategori = (string) ($payload['kategori'] ?? 'karyawan');
        $isGuruEndpoint = $kategori === 'guru';
        $endpoint = $isGuruEndpoint ? "/v1/guru/{$masterId}" : "/v1/karyawan/{$masterId}";
        $role = $isGuruEndpoint ? 'guru' : (string) $payload['role'];
        $roles = isset($payload['roles']) && is_array($payload['roles']) && $payload['roles'] !== []
            ? array_values(array_unique(array_map('strval', $payload['roles'])))
            : [$role];

        if (! in_array($role, $roles, true)) {
            array_unshift($roles, $role);
        }

        $body = [
            'nip' => isset($payload['nip']) && trim((string) $payload['nip']) !== '' ? trim((string) $payload['nip']) : null,
            'nuptk' => isset($payload['nuptk']) && trim((string) $payload['nuptk']) !== '' ? trim((string) $payload['nuptk']) : null,
            'nik' => trim((string) $payload['nik']),
            'nama' => trim((string) $payload['nama']),
            'jenis_kelamin' => (string) $payload['jenis_kelamin'],
            'tempat_lahir' => isset($payload['tempat_lahir']) && trim((string) $payload['tempat_lahir']) !== '' ? trim((string) $payload['tempat_lahir']) : null,
            'tanggal_lahir' => (string) $payload['tanggal_lahir'],
            'unit_id' => (int) $payload['unit_id'],
            'role' => $role,
            'roles' => $roles,
            'status_kepegawaian' => (string) $payload['status_kepegawaian'],
            'telepon' => trim((string) $payload['telepon']),
            'email' => trim((string) $payload['email']),
            'alamat' => isset($payload['alamat']) && trim((string) $payload['alamat']) !== '' ? trim((string) $payload['alamat']) : null,
            'pendidikan_terakhir' => isset($payload['pendidikan_terakhir']) && trim((string) $payload['pendidikan_terakhir']) !== '' ? trim((string) $payload['pendidikan_terakhir']) : null,
            'tanggal_masuk' => (string) $payload['tanggal_masuk'],
            'is_aktif' => array_key_exists('is_aktif', $payload) ? (bool) $payload['is_aktif'] : true,
        ];

        if (isset($payload['password']) && trim((string) $payload['password']) !== '') {
            $body['password'] = (string) $payload['password'];
        }

        try {
            $response = Http::baseUrl($this->baseUrl)
                ->withToken($this->token)
                ->acceptJson()
                ->asJson()
                ->timeout($this->timeout)
                ->put($endpoint, $body);
        } catch (ConnectionException $exception) {
            throw new MdmApiException(
                "Gagal terhubung ke layanan Master Data (PUT {$endpoint}): {$exception->getMessage()}",
                null,
                $exception
            );
        }

        $this->ensureSuccessful($response, "PUT {$endpoint}");
        MdmApiEmployeeReferenceReader::clearCache();

        $data = $response->json('data');
        if (! is_array($data) || ! isset($data['id'])) {
            throw new MdmApiException("Format response MDM tidak valid pada PUT {$endpoint}.", $response->status());
        }

        return EmployeeReferenceData::fromApiArray($data, $isGuruEndpoint ? 'guru' : 'karyawan');
    }

    private function ensureSuccessful(Response $response, string $path): void
    {
        if ($response->successful()) {
            return;
        }

        $message = (string) ($response->json('message') ?? "Permintaan MDM {$path} gagal.");
        $errors = $response->json('errors');
        if (is_array($errors) && $errors !== []) {
            $details = collect($errors)->flatten()->filter(fn ($v) => is_string($v) && $v !== '')->implode(' ');
            if ($details !== '' && $details !== $message) {
                $message .= ' '.$details;
            }
        }

        throw new MdmApiException($message, $response->status());
    }
}
