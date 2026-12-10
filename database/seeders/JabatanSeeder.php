<?php

namespace Database\Seeders;

use App\Models\Jabatan;
use App\Models\Jenjang;
use Illuminate\Database\Seeder;

class JabatanSeeder extends Seeder
{
    /**
     * Contoh referensi jabatan struktural per jenjang (FR-06).
     * Daftar final akan disesuaikan dengan konfirmasi struktur resmi yayasan.
     */
    public function run(): void
    {
        $jabatanPerJenjang = [
            'TPA' => [
                ['nama' => 'Kepala Unit TPA', 'is_kepala_sekolah' => true],
                ['nama' => 'Koordinator Pengasuhan', 'is_kepala_sekolah' => false],
            ],
            'PG' => [
                ['nama' => 'Kepala Unit PG', 'is_kepala_sekolah' => true],
                ['nama' => 'Koordinator Pembelajaran PG', 'is_kepala_sekolah' => false],
            ],
            'TK' => [
                ['nama' => 'Kepala Sekolah TK', 'is_kepala_sekolah' => true],
                ['nama' => 'Wakil Kepala Sekolah TK', 'is_kepala_sekolah' => false],
                ['nama' => 'Koordinator Kurikulum TK', 'is_kepala_sekolah' => false],
            ],
            'SD' => [
                ['nama' => 'Kepala Sekolah SD', 'is_kepala_sekolah' => true],
                ['nama' => 'Wakil Kepala Sekolah Bidang Kurikulum', 'is_kepala_sekolah' => false],
                ['nama' => 'Wakil Kepala Sekolah Bidang Kesiswaan', 'is_kepala_sekolah' => false],
                ['nama' => 'Koordinator Sarana dan Prasarana', 'is_kepala_sekolah' => false],
            ],
            'SMP' => [
                ['nama' => 'Kepala Sekolah SMP', 'is_kepala_sekolah' => true],
                ['nama' => 'Wakil Kepala Sekolah Bidang Kurikulum', 'is_kepala_sekolah' => false],
                ['nama' => 'Wakil Kepala Sekolah Bidang Kesiswaan', 'is_kepala_sekolah' => false],
                ['nama' => 'Wakil Kepala Sekolah Bidang Humas', 'is_kepala_sekolah' => false],
            ],
            'SMA' => [
                ['nama' => 'Kepala Sekolah SMA', 'is_kepala_sekolah' => true],
                ['nama' => 'Wakil Kepala Sekolah Bidang Kurikulum', 'is_kepala_sekolah' => false],
                ['nama' => 'Wakil Kepala Sekolah Bidang Kesiswaan', 'is_kepala_sekolah' => false],
                ['nama' => 'Wakil Kepala Sekolah Bidang Sarpras', 'is_kepala_sekolah' => false],
            ],
            'BOARDING' => [
                ['nama' => 'Kepala Boarding School', 'is_kepala_sekolah' => true],
                ['nama' => 'Koordinator Pembinaan Asrama', 'is_kepala_sekolah' => false],
            ],
        ];

        $jenjangMap = Jenjang::query()->get()->keyBy('kode');

        foreach ($jabatanPerJenjang as $kodeJenjang => $daftarJabatan) {
            $jenjang = $jenjangMap->get($kodeJenjang);
            if (! $jenjang) {
                continue;
            }

            foreach ($daftarJabatan as $item) {
                Jabatan::updateOrCreate(
                    [
                        'jenjang_id' => $jenjang->id,
                        'nama' => $item['nama'],
                    ],
                    [
                        'is_kepala_sekolah' => $item['is_kepala_sekolah'],
                        'aktif' => true,
                    ]
                );
            }
        }
    }
}
