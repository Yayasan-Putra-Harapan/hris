<?php

namespace App\Console\Commands;

use App\Services\MasterData\Exceptions\MdmApiException;
use App\Services\MasterData\MasterDataLinkService;
use Illuminate\Console\Command;

class LinkMasterDataCommand extends Command
{
    protected $signature = 'mdm:tautkan
        {--arsipkan-mock : Arsipkan data operasional dummy mock yang tidak ada pada Master Data API aktif}';

    protected $description = 'Menautkan referensi unit, guru, dan karyawan dari Master Data ke tabel operasional HRIS (baca-saja terhadap MDM)';

    public function handle(MasterDataLinkService $linkService): int
    {
        $archiveMock = (bool) $this->option('arsipkan-mock');

        try {
            $result = $linkService->syncLinks(actor: null, archiveOrphanMock: $archiveMock);

            $this->info("Sinkronisasi tautan Master Data selesai (driver: {$result['driver']}).");
            $this->table(
                ['Metrik', 'Jumlah'],
                [
                    ['Unit/Jenjang diselaraskan', $result['units_synced']],
                    ['Guru terbaca (/v1/guru)', $result['guru_count']],
                    ['Karyawan terbaca (/v1/karyawan)', $result['karyawan_count']],
                    ['Total pegawai unik gabungan', $result['unique_employees']],
                    ['Tautan operasional HRIS baru dibuat', $result['linked_created']],
                    ['Sudah tertaut sebelumnya', $result['already_linked']],
                    ['Dilewati (unit tidak cocok)', $result['skipped_no_unit']],
                    ['Data dummy mock diarsipkan', $result['archived_mock']],
                ]
            );

            $this->line('Catatan: Identitas dasar tetap berada di Master Data; HRIS hanya menyimpan rujukan_master_id dan atribut operasional.');

            return self::SUCCESS;
        } catch (MdmApiException $exception) {
            $this->error('Gagal menautkan Master Data: '.$exception->getMessage());

            return self::FAILURE;
        }
    }
}
