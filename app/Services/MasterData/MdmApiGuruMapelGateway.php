<?php

namespace App\Services\MasterData;

use App\Services\MasterData\Contracts\GuruMapelGateway;
use App\Services\MasterData\DTO\GuruMapelData;
use App\Services\MasterData\DTO\KelasReferenceData;
use App\Services\MasterData\DTO\MataPelajaranData;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

/**
 * Implementasi REST API MDM untuk plotting Guru Pengampu Mata Pelajaran
 * mengacu pada OpenAPI 3.1.0 terbaru:
 * - GET    /v1/guru-mapel
 * - POST   /v1/guru-mapel
 * - DELETE /v1/guru-mapel/{guruMapel}
 * - GET    /v1/mata-pelajaran
 * - GET    /v1/kelas
 */
class MdmApiGuruMapelGateway implements GuruMapelGateway
{
    private const CACHE_KEY_GURU_MAPEL = 'mdm:api:guru_mapel';

    private const CACHE_KEY_MAPEL = 'mdm:api:mata_pelajaran';

    private const CACHE_KEY_KELAS = 'mdm:api:kelas';

    public function __construct(
        private readonly string $baseUrl,
        private readonly string $token,
        private readonly int $timeout = 15,
        private readonly int $retryTimes = 2,
        private readonly int $retrySleepMs = 200,
    ) {}

    public function driverName(): string
    {
        return 'api';
    }

    public function allGuruMapel(): Collection
    {
        /** @var list<array<string, mixed>> $raw */
        $raw = Cache::remember(self::CACHE_KEY_GURU_MAPEL, 60, fn (): array => $this->fetchAllPages('/v1/guru-mapel'));

        return collect($raw)
            ->map(fn (array $item): GuruMapelData => GuruMapelData::fromApiArray($item))
            ->values();
    }

    public function allMataPelajaran(): Collection
    {
        /** @var list<array<string, mixed>> $raw */
        $raw = Cache::remember(self::CACHE_KEY_MAPEL, 300, fn (): array => $this->fetchAllPages('/v1/mata-pelajaran'));

        return collect($raw)
            ->map(fn (array $item): MataPelajaranData => MataPelajaranData::fromApiArray($item))
            ->sortBy([
                ['unitId', 'asc'],
                ['namaMapel', 'asc'],
            ])
            ->values();
    }

    public function allKelas(): Collection
    {
        /** @var list<array<string, mixed>> $raw */
        $raw = Cache::remember(self::CACHE_KEY_KELAS, 300, fn (): array => $this->fetchAllPages('/v1/kelas'));

        return collect($raw)
            ->map(fn (array $item): KelasReferenceData => KelasReferenceData::fromApiArray($item))
            ->sortBy([
                ['tahunAjaranAktif', 'desc'],
                ['unitId', 'asc'],
                ['tingkat', 'asc'],
                ['namaKelas', 'asc'],
            ])
            ->values();
    }

    public function createGuruMapel(
        int $kelasId,
        int $mataPelajaranId,
        int $guruId,
        bool $isAktif = true,
        ?string $keterangan = null
    ): GuruMapelData {
        $payload = [
            'kelas_id' => $kelasId,
            'mata_pelajaran_id' => $mataPelajaranId,
            'guru_id' => $guruId,
            'is_aktif' => $isAktif,
            'keterangan' => $keterangan !== null && trim($keterangan) !== '' ? trim($keterangan) : null,
        ];

        try {
            $response = $this->client(allowRetry: false)->post('/v1/guru-mapel', $payload);
        } catch (ConnectionException $exception) {
            throw new MdmApiException(
                "Gagal terhubung ke layanan Master Data (POST /v1/guru-mapel): {$exception->getMessage()}",
                null,
                $exception
            );
        }

        $this->ensureSuccessful($response, 'POST /v1/guru-mapel');
        Cache::forget(self::CACHE_KEY_GURU_MAPEL);

        $data = $response->json('data');
        if (! is_array($data)) {
            throw new MdmApiException('Format response MDM tidak valid pada POST /v1/guru-mapel.', $response->status());
        }

        return GuruMapelData::fromApiArray($data);
    }

    public function deleteGuruMapel(int $guruMapelId): void
    {
        try {
            $response = $this->client(allowRetry: false)->delete("/v1/guru-mapel/{$guruMapelId}");
        } catch (ConnectionException $exception) {
            throw new MdmApiException(
                "Gagal terhubung ke layanan Master Data (DELETE /v1/guru-mapel/{$guruMapelId}): {$exception->getMessage()}",
                null,
                $exception
            );
        }

        $this->ensureSuccessful($response, "DELETE /v1/guru-mapel/{$guruMapelId}");
        Cache::forget(self::CACHE_KEY_GURU_MAPEL);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function fetchAllPages(string $path): array
    {
        $items = [];
        $page = 1;
        $lastPage = 1;

        do {
            $query = $page > 1 ? ['page' => $page] : [];
            try {
                $response = $this->client()->get($path, $query);
            } catch (ConnectionException $exception) {
                throw new MdmApiException(
                    "Gagal terhubung ke layanan Master Data ({$path}): {$exception->getMessage()}",
                    null,
                    $exception
                );
            }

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

        return $items;
    }

    private function client(bool $allowRetry = true): PendingRequest
    {
        if (trim($this->token) === '') {
            throw new MdmApiException('MDM_API_TOKEN belum dikonfigurasi pada environment.', 401);
        }

        $request = Http::baseUrl($this->baseUrl)
            ->withToken($this->token)
            ->acceptJson()
            ->asJson()
            ->timeout($this->timeout);

        if ($allowRetry && $this->retryTimes > 0) {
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
        $errors = $response->json('errors');
        if (is_array($errors) && $errors !== []) {
            $firstError = collect($errors)->flatten()->first();
            if (is_string($firstError) && $firstError !== '' && $firstError !== $message) {
                $message .= ' '.$firstError;
            }
        }

        throw new MdmApiException($message, $response->status());
    }
}
