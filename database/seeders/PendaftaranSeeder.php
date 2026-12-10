<?php

namespace Database\Seeders;

use App\Enums\StatusPendaftaran;
use App\Models\Jenjang;
use App\Models\Pendaftaran;
use App\Models\RiwayatStatusPendaftaran;
use App\Models\User;
use Illuminate\Database\Seeder;

class PendaftaranSeeder extends Seeder
{
    public function run(): void
    {
        $jenjangMap = Jenjang::query()->get()->keyBy('kode');
        $ketuaSdm = User::query()->where('email', 'sdm@putraharapan.id')->first();

        $samples = [
            [
                'nama_pelamar' => 'Aulia Rahman, S.Pd.',
                'telepon' => '081311220001',
                'email' => 'aulia.rahman@dummy.id',
                'kontak' => '081311220001 / aulia.rahman@dummy.id',
                'pendidikan_terakhir' => 'S1',
                'jenjang_kode' => 'SD',
                'posisi' => 'Guru Kelas SD',
                'status' => StatusPendaftaran::TERDAFTAR,
                'tanggal_daftar' => '2026-10-01',
            ],
            [
                'nama_pelamar' => 'Nadia Kusuma, M.Pd.',
                'telepon' => '081311220002',
                'email' => 'nadia.kusuma@dummy.id',
                'kontak' => '081311220002 / nadia.kusuma@dummy.id',
                'pendidikan_terakhir' => 'S2',
                'jenjang_kode' => 'SMP',
                'posisi' => 'Guru Matematika SMP',
                'status' => StatusPendaftaran::WAWANCARA,
                'tanggal_daftar' => '2026-10-03',
            ],
            [
                'nama_pelamar' => 'Bagus Saputra, S.Pd.',
                'telepon' => '081311220003',
                'email' => 'bagus.saputra@dummy.id',
                'kontak' => '081311220003 / bagus.saputra@dummy.id',
                'pendidikan_terakhir' => 'S1',
                'jenjang_kode' => 'SD',
                'posisi' => 'Guru Bahasa Inggris SD',
                'status' => StatusPendaftaran::DITERIMA,
                'tanggal_daftar' => '2026-09-25',
            ],
        ];

        foreach ($samples as $sample) {
            $jenjang = $jenjangMap->get($sample['jenjang_kode']);
            if (! $jenjang) {
                continue;
            }

            $pendaftaran = Pendaftaran::firstOrCreate(
                [
                    'nama_pelamar' => $sample['nama_pelamar'],
                    'jenjang_id' => $jenjang->id,
                    'posisi' => $sample['posisi'],
                ],
                [
                    'telepon' => $sample['telepon'],
                    'email' => $sample['email'],
                    'kontak' => $sample['kontak'],
                    'pendidikan_terakhir' => $sample['pendidikan_terakhir'],
                    'status' => $sample['status'],
                    'tanggal_daftar' => $sample['tanggal_daftar'],
                ]
            );

            if ($pendaftaran->riwayatStatus()->count() === 0) {
                RiwayatStatusPendaftaran::create([
                    'pendaftaran_id' => $pendaftaran->id,
                    'status_lama' => null,
                    'status_baru' => StatusPendaftaran::TERDAFTAR->value,
                    'catatan' => 'Pendaftaran diterima melalui formulir pelamar.',
                    'diubah_oleh' => null,
                    'diubah_pada' => $pendaftaran->tanggal_daftar->startOfDay(),
                ]);

                if ($sample['status'] !== StatusPendaftaran::TERDAFTAR) {
                    RiwayatStatusPendaftaran::create([
                        'pendaftaran_id' => $pendaftaran->id,
                        'status_lama' => StatusPendaftaran::TERDAFTAR->value,
                        'status_baru' => $sample['status']->value,
                        'catatan' => 'Pembaruan status seleksi contoh.',
                        'diubah_oleh' => $ketuaSdm?->id,
                        'diubah_pada' => now(),
                    ]);
                }
            }
        }
    }
}
