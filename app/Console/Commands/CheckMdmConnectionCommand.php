<?php

namespace App\Console\Commands;

use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Exceptions\MdmApiException;
use Illuminate\Console\Command;

class CheckMdmConnectionCommand extends Command
{
    protected $signature = 'mdm:check';

    protected $description = 'Memeriksa koneksi baca-saja ke sumber Master Data (unit, guru, dan karyawan)';

    public function handle(EmployeeReferenceReader $reader): int
    {
        $this->info('Driver MDM aktif: '.$reader->driverName());
        if ($reader->driverName() === 'api') {
            $this->line('Base URL MDM: '.(string) config('mdm.base_url'));
        }

        try {
            $units = $reader->allUnits();
            $guru = $reader->allGuru();
            $karyawan = $reader->allKaryawan();
            $employees = $reader->allEmployees();
            $dualRoleCount = $employees->where('kategori', 'guru_dan_karyawan')->count();

            $this->newLine();
            $this->info('Unit terbaca (/v1/units): '.$units->count());
            foreach ($units as $unit) {
                $this->line("  - #{$unit->id} [{$unit->jenjang}] {$unit->kodeUnit} — {$unit->namaUnit}");
            }

            $this->newLine();
            $this->info("Guru terbaca (/v1/guru): {$guru->count()}");
            $this->info("Karyawan terbaca (/v1/karyawan): {$karyawan->count()}");
            $this->info("Total pegawai unik gabungan (deduplikasi): {$employees->count()} (peran ganda guru & karyawan: {$dualRoleCount})");

            $this->newLine();
            $this->line('Contoh 8 data referensi gabungan:');
            foreach ($employees->take(8) as $employee) {
                $jenjang = $employee->unit?->jenjang ?? '-';
                $roles = implode(', ', $employee->roles);
                $this->line("  - #{$employee->id} {$employee->nama} [{$jenjang}] | kategori: {$employee->kategori} | roles: [{$roles}] | status: {$employee->statusKepegawaian}");
            }

            return self::SUCCESS;
        } catch (MdmApiException $exception) {
            $this->error('Gagal membaca MDM: '.$exception->getMessage());

            return self::FAILURE;
        }
    }
}
