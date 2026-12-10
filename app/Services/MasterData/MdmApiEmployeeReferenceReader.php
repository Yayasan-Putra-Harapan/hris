<?php

namespace App\Services\MasterData;

use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\DTO\UnitReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Implementasi pembaca referensi Master Data melalui REST API MDM.
 *
 * Endpoint resmi mengacu pada OpenAPI 3.1.0 terbaru Yayasan Pendidikan Putra Harapan:
 * - GET /v1/guru
 * - GET /v1/guru/{guru}
 * - GET /v1/karyawan
 * - GET /v1/karyawan/{karyawan}
 * - GET /v1/units
 * - GET /v1/units/{unit}
 *
 * Hanya melakukan operasi baca (GET) dengan Sanctum Bearer Token dari environment.
 * Pegawai dengan peran ganda (mis. ["guru", "staf"]) yang tampil di kedua endpoint
 * otomatis digabungkan (deduplikasi berdasarkan ID Master Data).
 */
class MdmApiEmployeeReferenceReader implements EmployeeReferenceReader
{
    public const CACHE_KEY_GURU = 'mdm:api:guru';

    public const CACHE_KEY_KARYAWAN = 'mdm:api:karyawan';

    public const CACHE_KEY_UNITS = 'mdm:api:units';

    private const CACHE_TTL_SECONDS = 300;

    /** @var Collection<int, EmployeeReferenceData>|null */
    private ?Collection $cachedGuru = null;

    /** @var Collection<int, EmployeeReferenceData>|null */
    private ?Collection $cachedKaryawan = null;

    /** @var Collection<int, UnitReferenceData>|null */
    private ?Collection $cachedUnits = null;

    public function __construct(
        private readonly string $baseUrl,
        private readonly string $token,
        private readonly int $timeout = 10,
        private readonly int $retryTimes = 2,
        private readonly int $retrySleepMs = 200,
    ) {}

    public function driverName(): string
    {
        return 'api';
    }

    public static function clearCache(): void
    {
        Cache::forget(self::CACHE_KEY_GURU);
        Cache::forget(self::CACHE_KEY_KARYAWAN);
        Cache::forget(self::CACHE_KEY_UNITS);
    }

    public function flushCache(): void
    {
        self::clearCache();
        $this->cachedGuru = null;
        $this->cachedKaryawan = null;
        $this->cachedUnits = null;
    }

    public function allGuru(): Collection
    {
        if ($this->cachedGuru === null) {
            /** @var list<array<string, mixed>> $raw */
            $raw = Cache::remember(
                self::CACHE_KEY_GURU,
                self::CACHE_TTL_SECONDS,
                fn (): array => $this->fetchAllPages('/v1/guru')->all()
            );

            $this->cachedGuru = collect($raw)
                ->map(fn (array $item): EmployeeReferenceData => EmployeeReferenceData::fromApiArray($item, 'guru'))
                ->values();
        }

        return $this->cachedGuru;
    }

    public function allKaryawan(): Collection
    {
        if ($this->cachedKaryawan === null) {
            /** @var list<array<string, mixed>> $raw */
            $raw = Cache::remember(
                self::CACHE_KEY_KARYAWAN,
                self::CACHE_TTL_SECONDS,
                fn (): array => $this->fetchAllPages('/v1/karyawan')->all()
            );

            $this->cachedKaryawan = collect($raw)
                ->map(fn (array $item): EmployeeReferenceData => EmployeeReferenceData::fromApiArray($item, 'karyawan'))
                ->values();
        }

        return $this->cachedKaryawan;
    }

    public function allEmployees(): Collection
    {
        /** @var array<int, EmployeeReferenceData> $merged */
        $merged = [];

        foreach ($this->allGuru() as $guru) {
            $merged[$guru->id] = $guru;
        }

        foreach ($this->allKaryawan() as $karyawan) {
            if (isset($merged[$karyawan->id])) {
                $merged[$karyawan->id] = $merged[$karyawan->id]->withMergedSource($karyawan);
            } else {
                $merged[$karyawan->id] = $karyawan;
            }
        }

        ksort($merged);

        return collect(array_values($merged));
    }

    public function findEmployeeById(int $masterId): ?EmployeeReferenceData
    {
        // Bila daftar pegawai sudah hangat di cache sementara, ambil langsung tanpa request jaringan ulang.
        if (Cache::has(self::CACHE_KEY_GURU) && Cache::has(self::CACHE_KEY_KARYAWAN)) {
            $fromCache = $this->allEmployees()->firstWhere('id', $masterId);
            if ($fromCache !== null) {
                return $fromCache;
            }
        }

        // Cari terlebih dahulu di /v1/karyawan/{id}, bila 404 lanjutkan ke /v1/guru/{id}.
        $karyawanResponse = $this->sendGet("/v1/karyawan/{$masterId}");

        if ($karyawanResponse->successful()) {
            $data = $karyawanResponse->json('data');
            if (! is_array($data)) {
                throw new MdmApiException('Format response MDM tidak valid pada /v1/karyawan/{karyawan}.', $karyawanResponse->status());
            }

            return EmployeeReferenceData::fromApiArray($data, 'karyawan');
        }

        if ($karyawanResponse->status() !== 404) {
            $this->ensureSuccessful($karyawanResponse, "/v1/karyawan/{$masterId}");
        }

        $guruResponse = $this->sendGet("/v1/guru/{$masterId}");

        if ($guruResponse->status() === 404) {
            return null;
        }

        $this->ensureSuccessful($guruResponse, "/v1/guru/{$masterId}");

        $data = $guruResponse->json('data');
        if (! is_array($data)) {
            throw new MdmApiException('Format response MDM tidak valid pada /v1/guru/{guru}.', $guruResponse->status());
        }

        return EmployeeReferenceData::fromApiArray($data, 'guru');
    }

    public function employeesByJenjang(string $jenjangKode): Collection
    {
        $normalized = strtoupper(trim($jenjangKode));

        // OpenAPI /v1/guru dan /v1/karyawan tidak mendefinisikan query filter jenjang,
        // sehingga penyaringan dilakukan pada koleksi gabungan agar tidak mengarang parameter API.
        return $this->allEmployees()
            ->filter(fn (EmployeeReferenceData $employee): bool => strtoupper((string) ($employee->unit?->jenjang ?? '')) === $normalized)
            ->values();
    }

    public function allUnits(): Collection
    {
        if ($this->cachedUnits === null) {
            /** @var list<array<string, mixed>> $raw */
            $raw = Cache::remember(
                self::CACHE_KEY_UNITS,
                self::CACHE_TTL_SECONDS,
                fn (): array => $this->fetchAllPages('/v1/units')->all()
            );

            $this->cachedUnits = collect($raw)
                ->map(fn (array $item): UnitReferenceData => UnitReferenceData::fromApiArray($item))
                ->values();
        }

        return $this->cachedUnits;
    }

    public function findUnitById(int $unitId): ?UnitReferenceData
    {
        if (Cache::has(self::CACHE_KEY_UNITS)) {
            $fromCache = $this->allUnits()->firstWhere('id', $unitId);
            if ($fromCache !== null) {
                return $fromCache;
            }
        }

        $response = $this->sendGet("/v1/units/{$unitId}");

        if ($response->status() === 404) {
            return null;
        }

        $this->ensureSuccessful($response, "/v1/units/{$unitId}");

        $data = $response->json('data');
        if (! is_array($data)) {
            throw new MdmApiException('Format response MDM tidak valid pada /v1/units/{unit}.', $response->status());
        }

        return UnitReferenceData::fromApiArray($data);
    }

    /**
     * @return Collection<int, array<string, mixed>>
     */
    private function fetchAllPages(string $path): Collection
    {
        $items = [];
        $page = 1;
        $lastPage = 1;

        do {
            $query = $page > 1 ? ['page' => $page] : [];
            $response = $this->sendGet($path, $query);
            $this->ensureSuccessful($response, $path);

            $pageData = $response->json('data');
            if (! is_array($pageData)) {
                throw new MdmApiException("Format response paginated MDM tidak valid pada {$path}.", $response->status());
            }

            foreach ($pageData as $row) {
                if (is_array($row)) {
                    $items[] = $row;
                }
            }

            $metaLastPage = $response->json('meta.last_page');
            $lastPage = is_numeric($metaLastPage) ? max(1, (int) $metaLastPage) : 1;
            $page++;
        } while ($page <= $lastPage);

        return collect($items);
    }

    /**
     * @param  array<string, mixed>  $query
     */
    private function sendGet(string $path, array $query = []): Response
    {
        try {
            return $this->client()->get($path, $query);
        } catch (ConnectionException $exception) {
            throw new MdmApiException(
                "Gagal terhubung ke layanan Master Data ({$path}): {$exception->getMessage()}",
                null,
                $exception
            );
        }
    }

    private function client(): PendingRequest
    {
        if (trim($this->token) === '') {
            throw new MdmApiException('MDM_API_TOKEN belum dikonfigurasi pada environment.', 401);
        }

        $request = Http::baseUrl($this->baseUrl)
            ->withToken($this->token)
            ->acceptJson()
            ->timeout($this->timeout);

        if ($this->retryTimes > 0) {
            $request = $request->retry(
                $this->retryTimes,
                $this->retrySleepMs,
                fn (\Exception $exception): bool => $exception instanceof ConnectionException,
                throw: false
            );
        }

        return $request;
    }

    private function ensureSuccessful(Response $response, string $path): void
    {
        if ($response->successful()) {
            return;
        }

        $message = (string) ($response->json('message') ?? "Permintaan MDM {$path} gagal.");

        throw new MdmApiException($message, $response->status());
    }
}
