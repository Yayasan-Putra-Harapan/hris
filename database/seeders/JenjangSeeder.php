<?php

namespace Database\Seeders;

use App\Models\Jenjang;
use Illuminate\Database\Seeder;

class JenjangSeeder extends Seeder
{
    /**
     * Referensi jenjang sesuai data aktual unit pada REST API MDM
     * Yayasan Pendidikan Putra Harapan Purwokerto (GET /v1/units).
     */
    public function run(): void
    {
        $items = [
            ['kode' => 'PG', 'nama' => 'Playgroup Putra Harapan', 'mdm_unit_id' => 1],
            ['kode' => 'TK', 'nama' => 'TK Putra Harapan', 'mdm_unit_id' => 2],
            ['kode' => 'SD', 'nama' => 'SD Putra Harapan', 'mdm_unit_id' => 3],
            ['kode' => 'SMP', 'nama' => 'SMP Putra Harapan', 'mdm_unit_id' => 4],
            ['kode' => 'SMA', 'nama' => 'SMA Putra Harapan', 'mdm_unit_id' => 5],
            ['kode' => 'BOARDING', 'nama' => 'Boarding School Putra Harapan', 'mdm_unit_id' => 6],
            ['kode' => 'TPA', 'nama' => 'Taman Penitipan Anak', 'mdm_unit_id' => 7],
        ];

        foreach ($items as $item) {
            Jenjang::updateOrCreate(
                ['kode' => $item['kode']],
                [
                    'nama' => $item['nama'],
                    'mdm_unit_id' => $item['mdm_unit_id'],
                    'aktif' => true,
                ]
            );
        }
    }
}
