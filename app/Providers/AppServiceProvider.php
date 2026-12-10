<?php

namespace App\Providers;

use App\Models\Pegawai;
use App\Models\Pendaftaran;
use App\Models\Perhitungan;
use App\Models\SkemaJabatan;
use App\Policies\PegawaiPolicy;
use App\Policies\PendaftaranPolicy;
use App\Policies\PerhitunganPolicy;
use App\Policies\SkemaJabatanPolicy;
use App\Services\MasterData\Contracts\EmployeeMasterWriter;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Contracts\GuruMapelGateway;
use App\Services\MasterData\MdmApiEmployeeMasterWriter;
use App\Services\MasterData\MdmApiEmployeeReferenceReader;
use App\Services\MasterData\MdmApiGuruMapelGateway;
use App\Services\MasterData\MockEmployeeMasterWriter;
use App\Services\MasterData\MockEmployeeReferenceReader;
use App\Services\MasterData\MockGuruMapelGateway;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\ServiceProvider;
use InvalidArgumentException;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(EmployeeReferenceReader::class, function () {
            $driver = (string) config('mdm.driver', 'mock');

            return match ($driver) {
                'mock' => new MockEmployeeReferenceReader,
                'api' => new MdmApiEmployeeReferenceReader(
                    baseUrl: (string) config('mdm.base_url'),
                    token: (string) config('mdm.token'),
                    timeout: (int) config('mdm.timeout', 10),
                    retryTimes: (int) config('mdm.retry_times', 2),
                    retrySleepMs: (int) config('mdm.retry_sleep_ms', 200),
                ),
                default => throw new InvalidArgumentException("Driver MDM tidak dikenal: {$driver}. Gunakan 'mock' atau 'api'."),
            };
        });

        $this->app->bind(GuruMapelGateway::class, function () {
            $driver = (string) config('mdm.driver', 'mock');

            return match ($driver) {
                'mock' => new MockGuruMapelGateway(new MockEmployeeReferenceReader),
                'api' => new MdmApiGuruMapelGateway(
                    baseUrl: (string) config('mdm.base_url'),
                    token: (string) config('mdm.token'),
                    timeout: max(15, (int) config('mdm.timeout', 10)),
                    retryTimes: (int) config('mdm.retry_times', 2),
                    retrySleepMs: (int) config('mdm.retry_sleep_ms', 200),
                ),
                default => throw new InvalidArgumentException("Driver MDM tidak dikenal: {$driver}. Gunakan 'mock' atau 'api'."),
            };
        });

        $this->app->bind(EmployeeMasterWriter::class, function () {
            $driver = (string) config('mdm.driver', 'mock');

            return match ($driver) {
                'mock' => new MockEmployeeMasterWriter(new MockEmployeeReferenceReader),
                'api' => new MdmApiEmployeeMasterWriter(
                    baseUrl: (string) config('mdm.base_url'),
                    token: (string) config('mdm.token'),
                    timeout: max(15, (int) config('mdm.timeout', 10)),
                ),
                default => throw new InvalidArgumentException("Driver MDM tidak dikenal: {$driver}. Gunakan 'mock' atau 'api'."),
            };
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        if ($this->app->isProduction() && str_starts_with((string) config('app.url'), 'https://')) {
            URL::forceScheme('https');
        }

        Gate::policy(Pendaftaran::class, PendaftaranPolicy::class);
        Gate::policy(Pegawai::class, PegawaiPolicy::class);
        Gate::policy(SkemaJabatan::class, SkemaJabatanPolicy::class);
        Gate::policy(Perhitungan::class, PerhitunganPolicy::class);
    }
}
